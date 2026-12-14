using client.Application.Contracts;
using client.Components.Dialogs;
using client.Infrastructure.Http;

namespace client.Main.Media;

internal sealed partial class MediaForm
{
    internal event EventHandler? FriendRequested;

    private void SurfaceFriendRequested(object? sender, EventArgs e)
    {
        if (IsDisposed || request.TargetType != "spark" || FriendRequested is null)
        {
            return;
        }

        bool confirmed = AppDialog.ShowConfirm(
            this,
            "Kết bạn sau Spark",
            "Cuộc gọi sẽ kết thúc và lời mời kết bạn sẽ được gửi riêng tư. Tiếp tục?");

        if (!confirmed)
        {
            return;
        }

        FriendRequested.Invoke(this, EventArgs.Empty);
    }

    private async void SurfaceChatSendRequested(object? sender, MediaChatEventArgs e)
    {
        if (IsDisposed)
        {
            return;
        }

        try
        {
            await realtime.SendCallChatAsync(
                request.TargetType,
                request.TargetId,
                request.TargetType == "room" ? null : request.PeerUserId,
                e.Body,
                CancellationToken.None);
        }
        catch (HermesApiException error)
        {
            if (!IsDisposed)
            {
                AppDialog.ShowInfo(this, "Không thể gửi tin nhắn", error.Message);
            }
        }
        catch (HttpRequestException)
        {
            if (!IsDisposed)
            {
                AppDialog.ShowInfo(
                    this,
                    "Không thể gửi tin nhắn",
                    "Không thể kết nối máy chủ Hermes. Vui lòng thử lại.");
            }
        }
    }

    private async void RealtimeCallChatReceived(object? sender, RealtimeCallChatFrame frame)
    {
        if (IsDisposed ||
            frame.TargetType != request.TargetType ||
            frame.TargetId != request.TargetId)
        {
            return;
        }

        try
        {
            await InvokeAsync(
                async _ =>
                {
                    if (!IsDisposed)
                    {
                        await surface.SendChatMessageAsync(
                            frame.FromUserId,
                            frame.Body,
                            frame.SentAt);
                    }
                },
                CancellationToken.None);
        }
        catch (ObjectDisposedException)
        {
            // The media form closed before the message reached the UI thread.
        }
        catch (InvalidOperationException)
        {
            // The media form closed before the message reached the UI thread.
        }
    }

    private async void SurfaceBlockRequested(object? sender, EventArgs e)
    {
        if (IsDisposed || request.PeerUserId.Length == 0)
        {
            return;
        }

        bool confirmed = AppDialog.ShowConfirm(
            this,
            "Chặn người này",
            "Cuộc gọi sẽ kết thúc ngay và hai bạn sẽ không gặp lại nhau. Bạn có chắc không?");

        if (!confirmed)
        {
            return;
        }

        try
        {
            await api.BlockUserAsync(
                new BlockUserRequest(request.PeerUserId),
                CancellationToken.None);
            Close();
        }
        catch (HermesApiException error)
        {
            AppDialog.ShowInfo(this, "Không thể chặn", error.Message);
        }
        catch (HttpRequestException)
        {
            AppDialog.ShowInfo(
                this,
                "Không thể chặn",
                "Không thể kết nối máy chủ Hermes. Vui lòng thử lại.");
        }
    }

    private async void SurfaceReportRequested(object? sender, EventArgs e)
    {
        if (IsDisposed || request.PeerUserId.Length == 0)
        {
            return;
        }

        ReportDraft? report = ReportDialog.Show(this, "Báo cáo người này");

        if (report is null)
        {
            return;
        }

        try
        {
            await api.CreateReportAsync(
                new CreateReportRequest(
                    request.PeerUserId,
                    report.Category,
                    report.Description,
                    request.TargetType == "spark" ? request.TargetId : null),
                CancellationToken.None);
            AppDialog.ShowInfo(
                this,
                "Đã gửi báo cáo",
                "Đội ngũ Hermes sẽ xem xét. Thông tin người báo cáo không được công khai.");
        }
        catch (HermesApiException error)
        {
            AppDialog.ShowInfo(this, "Không thể báo cáo", error.Message);
        }
        catch (HttpRequestException)
        {
            AppDialog.ShowInfo(
                this,
                "Không thể báo cáo",
                "Không thể kết nối máy chủ Hermes. Vui lòng thử lại.");
        }
    }
}
