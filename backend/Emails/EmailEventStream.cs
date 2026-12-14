using System.Collections.Concurrent;
using System.Text.Json;
using System.Threading.Channels;
using StackExchange.Redis;

namespace api.Emails;

public sealed record EmailStatusEvent(
    string JobId,
    string To,
    string Subject,
    string Status,
    string? Message,
    DateTime TimestampUtc);

public sealed class EmailEventBroadcaster : IDisposable
{
    private const string RedisChannelName = "curated:email-events";
    private readonly ConcurrentDictionary<Guid, Channel<EmailStatusEvent>> _subscribers = new();
    private readonly ISubscriber? _redisSubscriber;
    private readonly RedisChannel _channel = RedisChannel.Literal(RedisChannelName);

    public EmailEventBroadcaster(IConnectionMultiplexer? redis = null, bool enableRedisBackplane = false)
    {
        if (enableRedisBackplane && redis is not null)
        {
            _redisSubscriber = redis.GetSubscriber();
            _redisSubscriber.Subscribe(_channel, (_, message) =>
            {
                if (!message.HasValue)
                    return;

                try
                {
                    var evt = JsonSerializer.Deserialize<EmailStatusEvent>(message.ToString());
                    if (evt is not null)
                        BroadcastLocally(evt);
                }
                catch
                {
                    // Ignore malformed pub/sub payloads.
                }
            });
        }
    }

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
        if (_redisSubscriber is not null && _redisSubscriber.Multiplexer.IsConnected)
        {
            try
            {
                var json = JsonSerializer.Serialize(statusEvent);
                _redisSubscriber.Publish(_channel, json, CommandFlags.FireAndForget);
                return;
            }
            catch
            {
                // Fall back to local broadcast if Redis publish fails transiently.
            }
        }

        BroadcastLocally(statusEvent);
    }

    private void BroadcastLocally(EmailStatusEvent statusEvent)
    {
        foreach (var (_, channel) in _subscribers)
        {
            channel.Writer.TryWrite(statusEvent);
        }
    }

    public void Dispose()
    {
        _redisSubscriber?.Unsubscribe(_channel);
    }
}
