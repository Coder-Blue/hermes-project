using client.Application.Contracts;
using client.Infrastructure.Http;

namespace client.Main;

public partial class MainForm
{
    private async Task ConnectRealtimeAsync()
    {
        if (realtime is null)
        {
            return;
        }

        EnsureRealtimeSubscriptions();

        try
        {
            await realtime.ConnectAsync(CancellationToken.None);
        }
        catch (HermesApiException)
        {
            // The HTTP flows still work while the socket is unavailable.
        }
        catch (HttpRequestException)
        {
            // The HTTP flows still work while the socket is unavailable.
        }
        catch (System.Net.WebSockets.WebSocketException)
        {
            // The HTTP flows still work while the socket is unavailable.
        }
        catch (ObjectDisposedException)
        {
            // The composition root disposed the client during shutdown.
        }

        if (!realtime.IsConnected)
        {
            realtimeReconnectTimer?.Start();
        }
    }

    private void EnsureRealtimeSubscriptions()
    {
        if (realtime is null || realtimeSubscribed)
        {
            return;
        }

        realtimeSubscribed = true;
        realtime.DomainEventReceived += RealtimeDomainEventReceived;
        realtime.TypingReceived += RealtimeTypingReceived;
        realtime.ConnectionChanged += RealtimeConnectionChanged;
        realtimeReconnectTimer = new System.Windows.Forms.Timer { Interval = 5_000 };
        realtimeReconnectTimer.Tick += RealtimeReconnectTick;
    }

    private async void RealtimeConnectionChanged(object? sender, bool connected)
    {
        if (IsDisposed || !IsHandleCreated)
        {
            return;
        }

        try
        {
            await InvokeAsync(
                _ =>
                {
                    if (connected)
                    {
                        realtimeReconnectTimer?.Stop();
                    }
                    else
                    {
                        realtimeReconnectTimer?.Start();
                    }

                    return ValueTask.CompletedTask;
                },
                CancellationToken.None);
        }
        catch (ObjectDisposedException)
        {
            // The form closed while the connection state changed.
        }
        catch (InvalidOperationException)
        {
            // The form closed while the connection state changed.
        }
    }

    private async void RealtimeReconnectTick(object? sender, EventArgs e)
    {
        if (realtime is null || IsDisposed || realtime.IsConnected)
        {
            realtimeReconnectTimer?.Stop();
            return;
        }

        try
        {
            await realtime.ConnectAsync(CancellationToken.None);
        }
        catch (HermesApiException)
        {
            // The next tick retries.
        }
        catch (HttpRequestException)
        {
            // The next tick retries.
        }
        catch (System.Net.WebSockets.WebSocketException)
        {
            // The next tick retries.
        }
        catch (ObjectDisposedException)
        {
            realtimeReconnectTimer?.Stop();
        }
    }

    private async void RealtimeDomainEventReceived(object? sender, RealtimeDomainEvent domainEvent)
    {
        if (IsDisposed || !IsHandleCreated)
        {
            return;
        }

        try
        {
            await InvokeAsync(
                async _ => await ApplyRealtimeEventAsync(domainEvent),
                CancellationToken.None);
        }
        catch (InvalidOperationException)
        {
            // The form closed while the event was in flight.
        }
        catch (HermesApiException)
        {
            // A realtime refresh is best effort; the next event or manual refresh recovers.
        }
        catch (HttpRequestException)
        {
            // The HTTP flows still work while the socket is unavailable.
        }
        catch (TaskCanceledException)
        {
            // The form or request was cancelled.
        }
    }

    private async void RealtimeTypingReceived(object? sender, RealtimeTypingFrame typing)
    {
        if (IsDisposed || !IsHandleCreated)
        {
            return;
        }

        try
        {
            await InvokeAsync(
                _ =>
                {
                    if (!IsDisposed)
                    {
                        chatsView.ShowTyping(typing.ConversationId, typing.FromUserId);
                    }

                    return ValueTask.CompletedTask;
                },
                CancellationToken.None);
        }
        catch (ObjectDisposedException)
        {
            // The form closed while the typing frame was in flight.
        }
        catch (InvalidOperationException)
        {
            // The form closed while the typing frame was in flight.
        }
    }

    private async Task ApplyRealtimeEventAsync(RealtimeDomainEvent domainEvent)
    {
        if (api is null || session is null)
        {
            return;
        }

        switch (domainEvent.Type)
        {
            case "chat.message.sent":
                await chatsView.LoadAsync(api, session.UserId, CancellationToken.None);
                break;
            case "friendship.created":
            case "friend.removed":
                await ReloadFriendsAsync();
                await chatsView.LoadAsync(api, session.UserId, CancellationToken.None);
                break;
            case "presence.updated":
                await ReloadFriendsAsync();
                break;
            case "call.invited":
                await HandleIncomingCallAsync(domainEvent);
                break;
            case "call.accepted":
                if (domainEvent.CallId is string acceptedCallId &&
                    domainEvent.CallerId == session.UserId &&
                    domainEvent.CalleeId is string calleeId)
                {
                    OpenCallMedia(acceptedCallId, calleeId, role: "offerer");
                }

                break;
            case "call.declined":
            case "call.missed":
            case "call.ended":
                CloseCallMedia(domainEvent.CallId);
                break;
            case "spark.ended":
                CloseSparkMedia(domainEvent.SparkId);
                break;
        }
    }
}
