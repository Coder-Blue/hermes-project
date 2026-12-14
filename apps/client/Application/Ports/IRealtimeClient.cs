using client.Application.Contracts;

namespace client.Application.Ports;

public interface IRealtimeClient : IAsyncDisposable
{
    event EventHandler<RealtimeDomainEvent>? DomainEventReceived;

    event EventHandler<RealtimeSignalFrame>? SignalReceived;

    event EventHandler<RealtimeCallChatFrame>? CallChatReceived;

    event EventHandler<RealtimeTypingFrame>? TypingReceived;

    event EventHandler<RealtimeErrorFrame>? ErrorReceived;

    event EventHandler<bool>? ConnectionChanged;

    bool IsConnected { get; }

    Task ConnectAsync(CancellationToken cancellationToken);

    Task DisconnectAsync(CancellationToken cancellationToken);

    Task SendPingAsync(CancellationToken cancellationToken);

    Task SendOfferAsync(
        string targetType,
        string targetId,
        string toUserId,
        string sdp,
        CancellationToken cancellationToken);

    Task SendAnswerAsync(
        string targetType,
        string targetId,
        string toUserId,
        string sdp,
        CancellationToken cancellationToken);

    Task SendIceCandidateAsync(
        string targetType,
        string targetId,
        string toUserId,
        string candidate,
        string? sdpMid,
        int? sdpMLineIndex,
        CancellationToken cancellationToken);

    Task SendCallChatAsync(
        string targetType,
        string targetId,
        string? toUserId,
        string body,
        CancellationToken cancellationToken);

    Task SendTypingAsync(string conversationId, CancellationToken cancellationToken);
}
