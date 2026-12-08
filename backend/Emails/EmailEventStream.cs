using System.Collections.Concurrent;
using System.Threading.Channels;

namespace api.Emails;

public sealed record EmailStatusEvent(
    string JobId,
    string To,
    string Subject,
    string Status,
    string? Message,
    DateTime TimestampUtc);

public sealed class EmailEventBroadcaster
{
    private readonly ConcurrentDictionary<Guid, Channel<EmailStatusEvent>> _subscribers = new();

    public (Guid ClientId, ChannelReader<EmailStatusEvent> Reader) Subscribe()
    {
        var clientId = Guid.NewGuid();
        var channel = Channel.CreateBounded<EmailStatusEvent>(new BoundedChannelOptions(100)
        {
            FullMode = BoundedChannelFullMode.DropOldest,
            SingleReader = true,
            SingleWriter = false
        });

        _subscribers.TryAdd(clientId, channel);
        return (clientId, channel.Reader);
    }

    public void Unsubscribe(Guid clientId)
    {
        if (_subscribers.TryRemove(clientId, out var channel))
            channel.Writer.TryComplete();
    }

    public void Publish(EmailStatusEvent statusEvent)
    {
        foreach (var (_, channel) in _subscribers)
        {
            channel.Writer.TryWrite(statusEvent);
        }
    }
}
