using client.Application.Contracts;
using client.Infrastructure.Http;

namespace client.Main.Views.Rooms;

internal sealed partial class SparkSessionDialog
{
    internal async Task<bool> RequestFriendAsync()
    {
        if (session is null ||
            isBusy ||
            stage is SparkStage.DecisionSent or SparkStage.Finished)
        {
            return false;
        }

        isBusy = true;
        btnPrimary.Enabled = false;
        btnSecondary.Enabled = false;

        try
        {
            if (session.State is "matched" or "active")
            {
                ShowPendingStatus("Đang kết thúc cuộc gọi...");
                SparkSessionResponse ended = await api.EndSparkAsync(
                    session.Id,
                    CancellationToken.None);
                session = ended.Session;
                SessionEnded?.Invoke(this, EventArgs.Empty);
            }

            ShowPendingStatus("Đang gửi lời mời kết bạn...");
            await api.SubmitDecisionAsync(
                session.Id,
                new DecisionRequest("accept"),
                CancellationToken.None);
            stage = SparkStage.DecisionSent;
            lblTitle.Text = "Đã gửi lời mời kết bạn";
            lblStatus.Text =
                "Quyết định của bạn được giữ riêng tư. Nếu đối phương cũng đồng ý, hai bạn sẽ trở thành bạn bè.";
            btnPrimary.Text = "Đã gửi";
            btnPrimary.Enabled = false;
            btnSecondary.Text = "Đóng";
            btnSecondary.Enabled = true;
            btnSecondary.Visible = true;
            btnClose.Visible = true;
            RelationshipMayHaveChanged?.Invoke(this, EventArgs.Empty);

            return true;
        }
        catch (HermesApiException error)
        {
            ShowStatus(error.Message);
            btnPrimary.Enabled = true;
            btnSecondary.Enabled = true;

            return false;
        }
        catch (HttpRequestException)
        {
            ShowStatus("Không thể kết nối máy chủ Hermes. Vui lòng thử lại.");
            btnPrimary.Enabled = true;
            btnSecondary.Enabled = true;

            return false;
        }
        finally
        {
            isBusy = false;
        }
    }

    private void ShowPendingStatus(string message)
    {
        lblStatus.Text = message;
        btnSecondary.Enabled = false;
    }
}
