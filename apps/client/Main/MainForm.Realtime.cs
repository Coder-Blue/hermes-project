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

        realtime.DomainEventReceived += RealtimeDomainEventReceived;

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
