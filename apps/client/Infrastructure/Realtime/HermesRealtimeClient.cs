using System.Net.WebSockets;
using System.Text;
using client.Application.Contracts;
using client.Application.Ports;
using client.Infrastructure.Configuration;
using client.Infrastructure.Http;

namespace client.Infrastructure.Realtime;

public sealed partial class HermesRealtimeClient(
    HermesClientOptions options,
    ISessionTokenSource tokens) : IRealtimeClient, IDisposable
{
    private static readonly byte[] PingFrame =
        Encoding.UTF8.GetBytes("""{"v":1,"type":"ping"}""");

    private readonly SemaphoreSlim connectLock = new(1, 1);
    private readonly SemaphoreSlim sendLock = new(1, 1);
    private int disposed;
    private ClientWebSocket? socket;
    private CancellationTokenSource? lifetime;
    private Task? receiveTask;
    private Task? heartbeatTask;

    public event EventHandler<RealtimeDomainEvent>? DomainEventReceived;

    public event EventHandler<RealtimeSignalFrame>? SignalReceived;

    public event EventHandler<RealtimeCallChatFrame>? CallChatReceived;

    public event EventHandler<RealtimeTypingFrame>? TypingReceived;

    public event EventHandler<RealtimeErrorFrame>? ErrorReceived;

    public event EventHandler<bool>? ConnectionChanged;

    public bool IsConnected => socket?.State == WebSocketState.Open;

    public async Task ConnectAsync(CancellationToken cancellationToken)
    {
        await connectLock.WaitAsync(cancellationToken);

        try
        {
            if (IsConnected)
            {
                return;
            }

            if (socket is not null || lifetime is not null)
            {
                await StopAsync();
            }

            string idToken = await tokens.GetIdTokenAsync(forceRefresh: false, cancellationToken);
            var nextSocket = new ClientWebSocket();
            nextSocket.Options.SetRequestHeader("Authorization", $"Bearer {idToken}");

            try
            {
                await nextSocket.ConnectAsync(
                    BuildWebSocketUri(options.ApiBaseUrl),
                    cancellationToken);
            }
            catch
            {
                nextSocket.Dispose();
                throw;
            }

            socket = nextSocket;
            lifetime = new CancellationTokenSource();
            receiveTask = ReceiveLoopAsync(nextSocket, lifetime.Token);
            heartbeatTask = HeartbeatLoopAsync(lifetime.Token);
            ConnectionChanged?.Invoke(this, true);
        }
        finally
        {
            connectLock.Release();
        }
    }

    public async Task DisconnectAsync(CancellationToken cancellationToken)
    {
        await connectLock.WaitAsync(cancellationToken);

        try
        {
            await StopAsync();
        }
        finally
        {
            connectLock.Release();
        }
    }

    public async Task SendPingAsync(CancellationToken cancellationToken) =>
        _ = await TrySendAsync(PingFrame, cancellationToken);

    public Task SendOfferAsync(
        string targetType,
        string targetId,
        string toUserId,
        string sdp,
        CancellationToken cancellationToken) =>
        SendSignalAsync(
            new RealtimeOutboundSignal(1, "webrtc.offer", targetType, targetId, toUserId, sdp, null, null, null),
            cancellationToken);

    public Task SendAnswerAsync(
        string targetType,
        string targetId,
        string toUserId,
        string sdp,
        CancellationToken cancellationToken) =>
        SendSignalAsync(
            new RealtimeOutboundSignal(1, "webrtc.answer", targetType, targetId, toUserId, sdp, null, null, null),
            cancellationToken);

    public Task SendIceCandidateAsync(
        string targetType,
        string targetId,
        string toUserId,
        string candidate,
        string? sdpMid,
        int? sdpMLineIndex,
        CancellationToken cancellationToken) =>
        SendSignalAsync(
            new RealtimeOutboundSignal(
                1,
                "webrtc.ice",
                targetType,
                targetId,
                toUserId,
                null,
                candidate,
                sdpMid,
                sdpMLineIndex),
            cancellationToken);

    public Task SendCallChatAsync(
        string targetType,
        string targetId,
        string? toUserId,
        string body,
        CancellationToken cancellationToken) =>
        SendPayloadAsync(
            SerializeChat(new RealtimeOutboundChat(1, "call.chat", targetType, targetId, toUserId, body)),
            cancellationToken);

    public Task SendTypingAsync(string conversationId, CancellationToken cancellationToken) =>
        SendPayloadAsync(
            SerializeTyping(new RealtimeOutboundTyping(1, "chat.typing", conversationId)),
            cancellationToken);

    private Task SendSignalAsync(
        RealtimeOutboundSignal signal,
        CancellationToken cancellationToken) =>
        SendPayloadAsync(SerializeSignal(signal), cancellationToken);

    private async Task SendPayloadAsync(string payload, CancellationToken cancellationToken)
    {
        byte[] bytes = Encoding.UTF8.GetBytes(payload);

        if (!await TrySendAsync(bytes, cancellationToken))
        {
            throw new HermesApiException(
                "REALTIME_DISCONNECTED",
                "Kết nối thời gian thực chưa sẵn sàng. Vui lòng thử lại.",
                503,
                null);
        }
    }

    private async Task<bool> TrySendAsync(byte[] payload, CancellationToken cancellationToken)
    {
        await sendLock.WaitAsync(cancellationToken);

        try
        {
            ClientWebSocket? current = socket;

            if (current is null || current.State != WebSocketState.Open)
            {
                return false;
            }

            try
            {
                await current.SendAsync(
                    payload,
                    WebSocketMessageType.Text,
                    endOfMessage: true,
                    cancellationToken);

                return true;
            }
            catch (ObjectDisposedException)
            {
                return false;
            }
            catch (InvalidOperationException)
            {
                return false;
            }
            catch (WebSocketException)
            {
                return false;
            }
        }
        finally
        {
            sendLock.Release();
        }
    }

    public async ValueTask DisposeAsync()
    {
        if (Interlocked.Exchange(ref disposed, 1) != 0)
        {
            return;
        }

        await connectLock.WaitAsync();

        try
        {
            await StopAsync();
        }
        finally
        {
            connectLock.Release();
            connectLock.Dispose();
        }
    }

    public void Dispose()
    {
        if (Interlocked.Exchange(ref disposed, 1) != 0)
        {
            return;
        }

        lifetime?.Cancel();
        lifetime?.Dispose();
        socket?.Dispose();
        connectLock.Dispose();
        ConnectionChanged?.Invoke(this, false);
    }

    internal static Uri BuildWebSocketUri(Uri apiBaseAddress)
    {
        Uri httpUri = new(apiBaseAddress, "api/v1/realtime/ws");
        var builder = new UriBuilder(httpUri)
        {
            Scheme = httpUri.Scheme == Uri.UriSchemeHttps ? "wss" : "ws",
            Query = string.Empty,
        };

        return builder.Uri;
    }

    private async Task ReceiveLoopAsync(ClientWebSocket current, CancellationToken cancellationToken)
    {
        var buffer = new byte[32 * 1024];
        using var message = new MemoryStream();

        try
        {
            while (!cancellationToken.IsCancellationRequested &&
                current.State == WebSocketState.Open)
            {
                WebSocketReceiveResult result = await current.ReceiveAsync(
                    buffer,
                    cancellationToken);

                if (result.MessageType == WebSocketMessageType.Close)
                {
                    break;
                }

                message.Write(buffer, 0, result.Count);

                if (!result.EndOfMessage)
                {
                    continue;
                }

                string payload = Encoding.UTF8.GetString(message.GetBuffer(), 0, (int)message.Length);
                message.SetLength(0);
                RealtimeDomainEvent? domainEvent = ParseDomainEvent(payload);

                if (domainEvent is not null)
                {
                    DomainEventReceived?.Invoke(this, domainEvent);
                }

                RealtimeSignalFrame? signal = ParseSignalFrame(payload);

                if (signal is not null)
                {
                    SignalReceived?.Invoke(this, signal);
                }

                RealtimeCallChatFrame? chat = ParseCallChatFrame(payload);

                if (chat is not null)
                {
                    CallChatReceived?.Invoke(this, chat);
                }

                RealtimeTypingFrame? typing = ParseTypingFrame(payload);

                if (typing is not null)
                {
                    TypingReceived?.Invoke(this, typing);
                }

                RealtimeErrorFrame? error = ParseErrorFrame(payload);

                if (error is not null)
                {
                    ErrorReceived?.Invoke(this, error);
                }
            }
        }
        catch (OperationCanceledException)
        {
            // Normal shutdown.
        }
        catch (WebSocketException)
        {
            // The server or network closed the socket; the UI can reconnect.
        }
        catch (ObjectDisposedException)
        {
            // The client is shutting down.
        }
        finally
        {
            ConnectionChanged?.Invoke(this, false);
        }
    }

    private async Task HeartbeatLoopAsync(CancellationToken cancellationToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(20));

        try
        {
            while (await timer.WaitForNextTickAsync(cancellationToken))
            {
                await SendPingAsync(cancellationToken);
            }
        }
        catch (OperationCanceledException)
        {
            // Normal shutdown.
        }
        catch (WebSocketException)
        {
            ConnectionChanged?.Invoke(this, false);
        }
        catch (ObjectDisposedException)
        {
            // The client is shutting down.
        }
        catch (InvalidOperationException)
        {
            ConnectionChanged?.Invoke(this, false);
        }
    }

    private async Task StopAsync()
    {
        CancellationTokenSource? shutdown = lifetime;
        ClientWebSocket? current = socket;
        Task? receive = receiveTask;
        Task? heartbeat = heartbeatTask;

        lifetime = null;
        socket = null;
        receiveTask = null;
        heartbeatTask = null;

        shutdown?.Cancel();

        if (current is not null)
        {
            try
            {
                if (current.State == WebSocketState.Open)
                {
                    await current.CloseAsync(
                        WebSocketCloseStatus.NormalClosure,
                        "client closed",
                        CancellationToken.None);
                }
            }
            catch (WebSocketException)
            {
                // Already closed.
            }

            current.Dispose();
        }

        await AwaitQuietlyAsync(receive);
        await AwaitQuietlyAsync(heartbeat);
        shutdown?.Dispose();
        ConnectionChanged?.Invoke(this, false);
    }

    private static async Task AwaitQuietlyAsync(Task? task)
    {
        if (task is null)
        {
            return;
        }

        try
        {
            await task;
        }
        catch
        {
            // The loop already reported the failure through ConnectionChanged.
        }
    }
}
