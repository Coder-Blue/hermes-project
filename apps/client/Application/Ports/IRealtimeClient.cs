using client.Application.Contracts;

namespace client.Application.Ports;

public interface IRealtimeClient : IAsyncDisposable
{
    event EventHandler<RealtimeDomainEvent>? DomainEventReceived;

    event EventHandler<bool>? ConnectionChanged;

    bool IsConnected { get; }

    Task ConnectAsync(CancellationToken cancellationToken);

    Task DisconnectAsync(CancellationToken cancellationToken);

    Task SendPingAsync(CancellationToken cancellationToken);
}
