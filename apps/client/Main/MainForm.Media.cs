using client.Application.Contracts;
using client.Components.Dialogs;
using client.Infrastructure.Http;
using client.Main.Media;
using client.Main.Views.Rooms;

namespace client.Main;

public partial class MainForm
{
    private MediaForm? mediaForm;
    private SparkSessionDialog? activeSparkDialog;
    private string? activeCallId;

    private void OpenSparkMedia(SparkSessionDto spark, IWin32Window owner)
    {
        if (api is null || realtime is null || session is null)
        {
            return;
        }

        string peerUserId = spark.UserA == session.UserId ? spark.UserB : spark.UserA;
        string role = spark.UserA == session.UserId ? "offerer" : "answerer";

        ShowMedia(
            new MediaSessionRequest(
                MediaSessionMode.Peer,
                "spark",
                spark.Id,
                peerUserId,
                role,
                null,
                null,
                null),
            owner);
    }

    private async Task OpenRoomMediaAsync(RoomDetailsDto room)
    {
        if (api is null || realtime is null)
        {
            return;
        }

        try
        {
            SfuGrantResponse grant = await api.IssueSfuTokenAsync(
                room.Id,
                CancellationToken.None);

            if (string.IsNullOrWhiteSpace(grant.Grant.ServerUrl))
            {
                AppDialog.ShowInfo(
                    this,
                    "Không thể vào phòng gọi",
                    "Máy chủ chưa cấu hình LiveKit cho phòng gọi.");
                return;
            }

            ShowMedia(
                new MediaSessionRequest(
                    MediaSessionMode.LiveKit,
                    "room",
                    room.Id,
                    string.Empty,
                    string.Empty,
                    grant.Grant.ServerUrl,
                    grant.Grant.Token,
                    null));
        }
        catch (HermesApiException error)
        {
            AppDialog.ShowInfo(this, "Không thể vào phòng gọi", error.Message);
        }
        catch (HttpRequestException)
        {
            AppDialog.ShowInfo(
                this,
                "Không thể vào phòng gọi",
                "Không thể kết nối máy chủ Hermes. Vui lòng thử lại.");
        }
    }

    private void ShowMedia(MediaSessionRequest request, IWin32Window? owner = null)
    {
        if (api is null || realtime is null)
        {
            AppDialog.ShowInfo(
                this,
                "Không thể gọi",
                "Máy chủ Hermes hoặc kết nối thời gian thực chưa sẵn sàng.");
            return;
        }

        mediaForm?.Close();
        activeCallId = request.CallId;
        mediaForm = new MediaForm(api, realtime, request);
        mediaForm.FriendRequested += MediaFormFriendRequested;
        mediaForm.FormClosed += (_, _) =>
        {
            mediaForm = null;
            activeCallId = null;
        };

        if (owner is null)
        {
            mediaForm.Show();
        }
        else
        {
            mediaForm.Show(owner);
        }
    }

    private async void MediaFormFriendRequested(object? sender, EventArgs e)
    {
        SparkSessionDialog? dialog = activeSparkDialog;
        if (dialog is null || dialog.IsDisposed)
        {
            return;
        }

        bool sent;

        try
        {
            sent = await dialog.RequestFriendAsync();
        }
        catch (ObjectDisposedException)
        {
            return;
        }
        catch (InvalidOperationException)
        {
            return;
        }

        if (!sent && sender is MediaForm form && !form.IsDisposed)
        {
            AppDialog.ShowInfo(
                form,
                "Chưa thể gửi lời mời",
                "Không thể gửi lời mời kết bạn lúc này. Vui lòng thử lại.");
        }
    }

    private void OpenCallMedia(string callId, string peerUserId, string role)
    {
        ShowMedia(
            new MediaSessionRequest(
                MediaSessionMode.Peer,
                "call",
                callId,
                peerUserId,
                role,
                null,
                null,
                callId));
    }

    private async Task HandleIncomingCallAsync(RealtimeDomainEvent domainEvent)
    {
        if (api is null || session is null ||
            domainEvent.CallId is not string callId ||
            domainEvent.CalleeId != session.UserId)
        {
            return;
        }

        if (mediaForm is not null)
        {
            await DeclineCallAsync(callId);
            return;
        }

        bool accepted = AppDialog.ShowConfirm(
            this,
            "Cuộc gọi đến",
            "Có cuộc gọi video đến. Bạn có muốn nhận không?");

        if (!accepted)
        {
            await DeclineCallAsync(callId);
            return;
        }

        try
        {
            CallResponse response = await api.AcceptCallAsync(callId, CancellationToken.None);

            if (response.Call is not null)
            {
                string peerUserId = response.Call.CallerId == session.UserId
                    ? response.Call.CalleeId
                    : response.Call.CallerId;
                OpenCallMedia(response.Call.Id, peerUserId, role: "answerer");
            }
        }
        catch (HermesApiException error)
        {
            AppDialog.ShowInfo(this, "Không thể nhận cuộc gọi", error.Message);
        }
        catch (HttpRequestException)
        {
            AppDialog.ShowInfo(
                this,
                "Không thể nhận cuộc gọi",
                "Không thể kết nối máy chủ Hermes. Vui lòng thử lại.");
        }
    }

    private async Task DeclineCallAsync(string callId)
    {
        if (api is null)
        {
            return;
        }

        try
        {
            await api.DeclineCallAsync(callId, CancellationToken.None);
        }
        catch (HermesApiException)
        {
            // The caller may have cancelled before the decline reached the server.
        }
        catch (HttpRequestException)
        {
            // The ring expires on the server when the decline cannot be delivered.
        }
    }

    private void CloseCallMedia(string? callId)
    {
        if (callId is null || activeCallId != callId || mediaForm is null)
        {
            return;
        }

        mediaForm.Close();
        mediaForm = null;
        activeCallId = null;
    }

    private void CloseMediaFor(string targetType)
    {
        if (mediaForm?.TargetType != targetType)
        {
            return;
        }

        mediaForm.Close();
        mediaForm = null;
        activeCallId = null;
    }

    private void CloseSparkMedia(string? sparkId)
    {
        if (mediaForm?.TargetType != "spark")
        {
            return;
        }

        if (sparkId is not null && mediaForm.TargetId != sparkId)
        {
            return;
        }

        mediaForm.Close();
        mediaForm = null;
        activeCallId = null;
    }
}
