using api.Emails;
using api.Orders;
using api.Shared;
using Hangfire;
using Microsoft.EntityFrameworkCore;
using Stripe;

namespace api.Checkout.Commands;

public static class StripeWebhook
{
    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost("/checkout/webhook", HandleAsync)
               .WithTags("Checkout")
               .Produces(StatusCodes.Status200OK)
               .Produces<ApiResponse>(StatusCodes.Status400BadRequest);
        }
    }

    public static async Task<IResult> HandleAsync(
        HttpRequest request,
        AppDbContext db,
        IConfiguration configuration,
        IBackgroundJobClient jobs,
        EmailEventBroadcaster broadcaster,
        CancellationToken ct)
    {
        var webhookSecret = configuration["StripeSettings:WebhookSecret"];
        if (string.IsNullOrWhiteSpace(webhookSecret))
            return Results.BadRequest(new ApiResponse(400, "Stripe WebhookSecret is not configured."));

        using var reader = new StreamReader(request.Body);
        var json = await reader.ReadToEndAsync(ct);

        Event stripeEvent;
        try
        {
            var signature = request.Headers["Stripe-Signature"].ToString();
            stripeEvent = EventUtility.ConstructEvent(json, signature, webhookSecret);
        }
        catch (StripeException ex)
        {
            return Results.BadRequest(new ApiResponse(400, $"Invalid Stripe webhook signature: {ex.Message}"));
        }

        if (stripeEvent.Data.Object is PaymentIntent intent)
        {
            var order = await db.Orders.FirstOrDefaultAsync(o => o.PaymentIntentId == intent.Id, ct);
            if (order is not null)
            {
                if (stripeEvent.Type == EventTypes.PaymentIntentSucceeded)
                {
                    order.Status = OrderStatus.PaymentReceived;
                    await db.SaveChangesAsync(ct);

                    EmailBackgroundJob.Enqueue(
                        jobs,
                        broadcaster,
                        order.BuyerEmail,
                        $"Payment Received - Order #{order.Id}",
                        EmailTemplates.PaymentStatusEmail(order.Id, succeeded: true));
                }
                else if (stripeEvent.Type == EventTypes.PaymentIntentPaymentFailed)
                {
                    order.Status = OrderStatus.PaymentFailed;
                    await db.SaveChangesAsync(ct);

                    EmailBackgroundJob.Enqueue(
                        jobs,
                        broadcaster,
                        order.BuyerEmail,
                        $"Payment Failed - Order #{order.Id}",
                        EmailTemplates.PaymentStatusEmail(order.Id, succeeded: false));
                }
            }
        }

        return Results.Ok();
    }
}
