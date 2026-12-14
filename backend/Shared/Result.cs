namespace api.Shared;

public enum ResultErrorType
{
    None = 0,
    BadRequest = 400,
    Unauthorized = 401,
    Forbidden = 403,
    NotFound = 404,
    Conflict = 409,
    ServerError = 500
}

public sealed class Result<T>
{
    private Result(bool isSuccess, T? value, string? errorMessage, ResultErrorType errorType)
    {
        IsSuccess = isSuccess;
        Value = value;
        ErrorMessage = errorMessage;
        ErrorType = errorType;
    }

    public bool IsSuccess { get; }
    public T? Value { get; }
    public string? ErrorMessage { get; }
    public ResultErrorType ErrorType { get; }

    public static Result<T> Success(T value) => new(true, value, null, ResultErrorType.None);
    public static Result<T> BadRequest(string message) => new(false, default, message, ResultErrorType.BadRequest);
    public static Result<T> NotFound(string message) => new(false, default, message, ResultErrorType.NotFound);
    public static Result<T> Conflict(string message) => new(false, default, message, ResultErrorType.Conflict);
    public static Result<T> Unauthorized(string message = "Unauthorized.") => new(false, default, message, ResultErrorType.Unauthorized);
    public static Result<T> Forbidden(string message = "Forbidden.") => new(false, default, message, ResultErrorType.Forbidden);
    public static Result<T> ServerError(string message) => new(false, default, message, ResultErrorType.ServerError);
}

public static class ResultExtensions
{
    public static IResult ToHttpResult<T>(this Result<T> result) =>
        result.IsSuccess
            ? Results.Ok(result.Value)
            : ToErrorResult(result.ErrorType, result.ErrorMessage);

    public static IResult ToCreatedResult<T>(this Result<T> result, Func<T, string> location) =>
        result.IsSuccess
            ? Results.Created(location(result.Value!), result.Value)
            : ToErrorResult(result.ErrorType, result.ErrorMessage);

    public static IResult ToAcceptedResult<T>(this Result<T> result) =>
        result.IsSuccess
            ? Results.Accepted(value: result.Value)
            : ToErrorResult(result.ErrorType, result.ErrorMessage);

    public static IResult ToNoContentResult(this Result<bool> result) =>
        result.IsSuccess
            ? Results.NoContent()
            : ToErrorResult(result.ErrorType, result.ErrorMessage);

    private static IResult ToErrorResult(ResultErrorType errorType, string? message) => errorType switch
    {
        ResultErrorType.BadRequest => Results.BadRequest(new ApiResponse(400, message ?? "Bad Request.")),
        ResultErrorType.Unauthorized => Results.Json(new ApiResponse(401, message ?? "Unauthorized."), statusCode: StatusCodes.Status401Unauthorized),
        ResultErrorType.Forbidden => Results.Json(new ApiResponse(403, message ?? "Forbidden."), statusCode: StatusCodes.Status403Forbidden),
        ResultErrorType.NotFound => Results.NotFound(new ApiResponse(404, message ?? "Not Found.")),
        ResultErrorType.Conflict => Results.Conflict(new ApiResponse(409, message ?? "Conflict.")),
        ResultErrorType.ServerError => Results.Problem(message, statusCode: StatusCodes.Status500InternalServerError),
        _ => Results.BadRequest(new ApiResponse(400, message ?? "Request failed."))
    };
}
