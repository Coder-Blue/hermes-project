using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using client.Application.Contracts;
using client.Application.Ports;
using client.Infrastructure.Configuration;
using client.Infrastructure.Http;

namespace client.Infrastructure.Realtime;

public sealed class HermesRealtimeClient(
    HermesClientOptions options,
    ISessionTokenSource tokens) : IRealtimeClient, IDisposable
{
    private static readonly byte[] PingFrame =
        Encoding.UTF8.GetBytes("""{"v":1,"type":"ping"}""");

    private readonly SemaphoreSlim connectLock = new(1, 1);
    private int disposed;
    private ClientWebSocket? socket;
    private CancellationTokenSource? lifetime;
    private Task? receiveTask;
    private Task? heartbeatTask;

    public event EventHandler<RealtimeDomainEvent>? DomainEventReceived;

    public event EventHandler<RealtimeSignalFrame>? SignalReceived;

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

    public async Task SendPingAsync(CancellationToken cancellationToken)
    {
        ClientWebSocket? current = socket;

        if (current is null || current.State != WebSocketState.Open)
        {
            return;
        }

        await current.SendAsync(
            PingFrame,
            WebSocketMessageType.Text,
            endOfMessage: true,
            cancellationToken);
    }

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

    private async Task SendSignalAsync(
        RealtimeOutboundSignal signal,
        CancellationToken cancellationToken)
    {
        ClientWebSocket? current = socket;

        if (current is null || current.State != WebSocketState.Open)
        {
            throw new HermesApiException(
                "REALTIME_DISCONNECTED",
                "Kết nối thời gian thực chưa sẵn sàng. Vui lòng thử lại.",
                503,
                null);
        }

        string payload = SerializeSignal(signal);
        byte[] bytes = Encoding.UTF8.GetBytes(payload);

        await current.SendAsync(
            bytes,
            WebSocketMessageType.Text,
            endOfMessage: true,
            cancellationToken);
    }

    internal static string SerializeSignal(RealtimeOutboundSignal signal) =>
        JsonSerializer.Serialize(
            signal,
            RealtimeSignalJsonContext.Default.RealtimeOutboundSignal);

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

    internal static RealtimeDomainEvent? ParseDomainEvent(string payload)
    {
        try
        {
            using JsonDocument document = JsonDocument.Parse(payload);
            JsonElement root = document.RootElement;

            if (ReadString(root, "type") != "domain.event" ||
                !root.TryGetProperty("event", out JsonElement domainEvent) ||
                ReadString(domainEvent, "type") is not string eventType)
            {
                return null;
            }

            string? conversationId = ReadString(domainEvent, "conversationId");
            string? senderId = null;
            string? callId = null;
            string? callerId = null;
            string? calleeId = null;

            if (domainEvent.TryGetProperty("message", out JsonElement message) &&
                message.ValueKind == JsonValueKind.Object)
            {
                senderId = ReadString(message, "senderId");
            }

            if (domainEvent.TryGetProperty("call", out JsonElement call) &&
                call.ValueKind == JsonValueKind.Object)
            {
                callId = ReadString(call, "id");
                callerId = ReadString(call, "callerId");
                calleeId = ReadString(call, "calleeId");
            }

            List<string> userIds = [];

            if (domainEvent.TryGetProperty("userIds", out JsonElement users) &&
                users.ValueKind == JsonValueKind.Array)
            {
                foreach (JsonElement user in users.EnumerateArray())
                {
                    string? userId = user.GetString();

                    if (!string.IsNullOrWhiteSpace(userId))
                    {
                        userIds.Add(userId);
                    }
                }
            }

            return new RealtimeDomainEvent(
                eventType,
                conversationId,
                senderId,
                userIds,
                ReadString(domainEvent, "removedBy"),
                ReadString(domainEvent, "reason"),
                callId,
                callerId,
                calleeId);
        }
        catch (JsonException)
        {
            return null;
        }
    }

    internal static RealtimeSignalFrame? ParseSignalFrame(string payload)
    {
        try
        {
            using JsonDocument document = JsonDocument.Parse(payload);
            JsonElement root = document.RootElement;
            string? type = ReadString(root, "type");

            if (type is not ("webrtc.offer" or "webrtc.answer" or "webrtc.ice") ||
                ReadString(root, "fromUserId") is not string fromUserId ||
                ReadString(root, "targetType") is not string targetType ||
                ReadString(root, "targetId") is not string targetId)
            {
                return null;
            }

            int? sdpMLineIndex = null;

            if (root.TryGetProperty("sdpMLineIndex", out JsonElement index) &&
                index.ValueKind == JsonValueKind.Number &&
                index.TryGetInt32(out int parsedIndex))
            {
                sdpMLineIndex = parsedIndex;
            }

            return new RealtimeSignalFrame(
                type,
                fromUserId,
                targetType,
                targetId,
                ReadString(root, "sdp"),
                ReadString(root, "candidate"),
                ReadString(root, "sdpMid"),
                sdpMLineIndex);
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private static string? ReadString(JsonElement element, string propertyName)
    {
        return element.TryGetProperty(propertyName, out JsonElement value) &&
            value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;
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
