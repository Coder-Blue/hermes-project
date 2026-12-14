using client.Application.Contracts;
using client.Application.Ports;
using client.Components.Buttons;
using client.Components.Layouts;
using client.Core.Theme;
using client.Infrastructure.Http;

namespace client.Main.Views.Rooms;

internal sealed class SparkSessionDialog : HermesForm
{
    private enum SparkStage
    {
        Searching,
        Matched,
        DecisionSent,
        Finished,
    }

    private readonly IHermesApi api;
    private readonly bool dateMode;
    private readonly Label lblTitle;
    private readonly Label lblStatus;
    private readonly AppButton btnPrimary;
    private readonly Button btnSecondary;
    private readonly Button btnClose;
    private readonly System.Windows.Forms.Timer pollTimer;

    private readonly SparkSessionDto? initialSession;
    private SparkSessionDto? session;
    private SparkStage stage = SparkStage.Searching;
    private bool isBusy;

    public SparkSessionDialog(IHermesApi api, bool dateMode, SparkSessionDto? initialSession = null)
    {
        this.api = api;
        this.dateMode = dateMode;
        this.initialSession = initialSession;

        Text = dateMode ? "Tìm người phù hợp" : "Tìm người trò chuyện";
        StartPosition = FormStartPosition.CenterParent;
        FormBorderStyle = FormBorderStyle.FixedDialog;
        ControlBox = false;
        MaximizeBox = false;
        MinimizeBox = false;
        ShowInTaskbar = false;
        ClientSize = new Size(520, 340);
        ApplyMaterialTheme(dateMode);

        var card = new TableLayoutPanel
        {
            BackColor = AppPalette.Surface,
            ColumnCount = 1,
            Dock = DockStyle.Fill,
            Padding = new Padding(32),
            RowCount = 5,
        };
        card.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
        card.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        card.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
        card.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        card.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        card.RowStyles.Add(new RowStyle(SizeType.AutoSize));

        lblTitle = new Label
        {
            AutoSize = true,
            Font = Fonts.Title,
            ForeColor = AppPalette.TextPrimary,
            Text = dateMode ? "Đang tìm người phù hợp..." : "Đang tìm người trò chuyện...",
        };
        card.Controls.Add(lblTitle, 0, 0);

        lblStatus = new Label
        {
            AutoSize = true,
            Font = Fonts.Body,
            ForeColor = AppPalette.TextMuted,
            MaximumSize = new Size(440, 0),
            Text = "Hãy giữ ứng dụng mở. Hermes sẽ ghép bạn với người tiếp theo trong hàng đợi.",
        };
        card.Controls.Add(lblStatus, 0, 1);

        btnPrimary = new AppButton
        {
            AccessibleName = "Hủy tìm",
            Margin = new Padding(0, 12, 0, 0),
            Size = new Size(180, 44),
            Text = "Hủy tìm",
        };
        ButtonSurface.ApplyPrimary(btnPrimary, Fonts.Button);
        btnPrimary.Click += BtnPrimaryClick;
        card.Controls.Add(btnPrimary, 0, 2);

        btnSecondary = new Button
        {
            AccessibleName = "Rời phiên",
            BackColor = AppPalette.Surface,
            FlatStyle = FlatStyle.Flat,
            Font = Fonts.Body,
            ForeColor = AppPalette.TextMuted,
            Margin = new Padding(0, 8, 0, 0),
            Size = new Size(180, 40),
            Text = "Đóng",
            Visible = false,
        };
        btnSecondary.FlatAppearance.BorderSize = 0;
        btnSecondary.Click += BtnSecondaryClick;
        card.Controls.Add(btnSecondary, 0, 3);

        btnClose = new Button
        {
            AccessibleName = "Đóng",
            BackColor = AppPalette.Surface,
            DialogResult = DialogResult.Cancel,
            FlatStyle = FlatStyle.Flat,
            Font = Fonts.Caption,
            ForeColor = AppPalette.TextMuted,
            Margin = new Padding(0, 4, 0, 0),
            Size = new Size(120, 32),
            Text = "Đóng cửa sổ",
            Visible = false,
        };
        btnClose.FlatAppearance.BorderSize = 0;
        btnClose.Click += (_, _) => Close();
        card.Controls.Add(btnClose, 0, 4);

        Controls.Add(card);
        CardSurface.Apply(card);

        pollTimer = new System.Windows.Forms.Timer { Interval = 3_000 };
        pollTimer.Tick += PollTimerTick;

    }

    public event EventHandler? RelationshipMayHaveChanged;

    internal event EventHandler<SparkSessionDto>? SessionMatched;

    internal event EventHandler? SessionEnded;

    protected override async void OnShown(EventArgs e)
    {
        base.OnShown(e);

        if (initialSession is not null)
        {
            ShowMatched(initialSession);
            return;
        }

        if (stage == SparkStage.Searching)
        {
            await PollAsync();
            pollTimer.Start();
        }
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            pollTimer.Stop();
            pollTimer.Dispose();
        }

        base.Dispose(disposing);
    }

    private async void PollTimerTick(object? sender, EventArgs e) => await PollAsync();

    private async Task PollAsync()
    {
        if (isBusy || stage != SparkStage.Searching)
        {
            return;
        }

        try
        {
            SparkStatusResponse status = await api.GetSparkStatusAsync(CancellationToken.None);

            if (status.ActiveSession is not null)
            {
                ShowMatched(status.ActiveSession);
                return;
            }

            if (status.QueueEntry is null)
            {
                ShowFinished(
                    "Không còn phiên chờ.",
                    "Hàng đợi đã kết thúc. Hãy đóng cửa sổ và thử lại.");
            }
        }
        catch (HermesApiException error)
        {
            ShowStatus(error.Message);
        }
        catch (HttpRequestException)
        {
            ShowStatus("Mất kết nối máy chủ. Hermes sẽ thử lại.");
        }
    }

    private void ShowMatched(SparkSessionDto matched)
    {
        session = matched;
        stage = SparkStage.Matched;
        pollTimer.Stop();
        lblTitle.Text = "Đã ghép cặp";
        lblStatus.Text =
            $"Phiên {matched.Id}\n" +
            $"Người A: {matched.UserA}\n" +
            $"Người B: {matched.UserB}\n\n" +
            "Hai bạn có thể trò chuyện qua WebSocket. Hãy chọn có muốn kết nối sau khi phiên kết thúc.";
        btnPrimary.Text = "Mời kết nối";
        btnPrimary.Enabled = true;
        btnSecondary.Text = "Bỏ qua";
        btnSecondary.Visible = true;
        btnClose.Visible = true;
        SessionMatched?.Invoke(this, matched);
    }

    protected override void OnFormClosed(FormClosedEventArgs e)
    {
        if (session is not null)
        {
            _ = EndSparkOnCloseAsync(session.Id);
        }
        else if (stage == SparkStage.Searching)
        {
            _ = LeaveQueueOnCloseAsync();
        }

        base.OnFormClosed(e);
    }

    private async Task EndSparkOnCloseAsync(string sessionId)
    {
        try
        {
            await api.EndSparkAsync(sessionId, CancellationToken.None);
        }
        catch (HermesApiException)
        {
            // The session may already have ended or been blocked.
        }
        catch (HttpRequestException)
        {
            // There is no Spark sweep; ending on close is best effort.
        }
        catch (ObjectDisposedException)
        {
            // The app is shutting down.
        }
    }

    private async Task LeaveQueueOnCloseAsync()
    {
        try
        {
            await api.LeaveQueueAsync(CancellationToken.None);
        }
        catch (HermesApiException)
        {
            // The queue entry may already be gone.
        }
        catch (HttpRequestException)
        {
            // There is no queue sweep; leaving on close is best effort.
        }
        catch (ObjectDisposedException)
        {
            // The app is shutting down.
        }
    }

    private void ShowFinished(string title, string message)
    {
        stage = SparkStage.Finished;
        pollTimer.Stop();
        lblTitle.Text = title;
        lblStatus.Text = message;
        btnPrimary.Text = "Đóng";
        btnPrimary.Enabled = true;
        btnSecondary.Visible = false;
        btnClose.Visible = true;
    }

    private void ShowStatus(string message)
    {
        lblStatus.Text = message;
    }

    private async void BtnPrimaryClick(object? sender, EventArgs e)
    {
        if (isBusy)
        {
            return;
        }

        if (stage is SparkStage.Searching)
        {
            await LeaveQueueAsync();
            return;
        }

        if (stage is SparkStage.Finished)
        {
            Close();
            return;
        }

        await SubmitAcceptDecisionAsync();
    }

    private async void BtnSecondaryClick(object? sender, EventArgs e)
    {
        if (isBusy || session is null)
        {
            Close();
            return;
        }

        if (stage is SparkStage.DecisionSent)
        {
            await EndSessionAsync();
            return;
        }

        await SkipSessionAsync();
    }

    private async Task SubmitAcceptDecisionAsync()
    {
        if (session is null)
        {
            return;
        }

        isBusy = true;
        btnPrimary.Enabled = false;

        try
        {
            await api.SubmitDecisionAsync(
                session.Id,
                new DecisionRequest("accept"),
                CancellationToken.None);
            stage = SparkStage.DecisionSent;
            lblTitle.Text = "Đã gửi lời mời kết nối";
            lblStatus.Text =
                "Quyết định của bạn là riêng tư. Nếu đối phương cũng đồng ý, hai bạn sẽ trở thành bạn bè.";
            btnPrimary.Text = "Đã gửi";
            btnSecondary.Text = "Kết thúc";
            RelationshipMayHaveChanged?.Invoke(this, EventArgs.Empty);
        }
        catch (HermesApiException error)
        {
            ShowStatus(error.Message);
            btnPrimary.Enabled = true;
        }
        catch (HttpRequestException)
        {
            ShowStatus("Không thể kết nối máy chủ Hermes. Vui lòng thử lại.");
            btnPrimary.Enabled = true;
        }
        finally
        {
            isBusy = false;
        }
    }

    private async Task SkipSessionAsync()
    {
        if (session is null)
        {
            return;
        }

        isBusy = true;

        try
        {
            await api.SkipSparkAsync(session.Id, CancellationToken.None);
            SessionEnded?.Invoke(this, EventArgs.Empty);
            session = null;
            stage = SparkStage.Searching;
            lblTitle.Text = dateMode ? "Đang tìm người phù hợp..." : "Đang tìm người trò chuyện...";
            lblStatus.Text = "Đã bỏ qua. Hermes đang đưa bạn trở lại hàng đợi.";
            btnPrimary.Text = "Hủy tìm";
            btnPrimary.Enabled = true;
            btnSecondary.Visible = false;
            btnClose.Visible = false;

            await api.JoinQueueAsync(new JoinQueueRequest(dateMode), CancellationToken.None);
            pollTimer.Start();
            await PollAsync();
        }
        catch (HermesApiException error)
        {
            ShowStatus(error.Message);
        }
        catch (HttpRequestException)
        {
            ShowStatus("Không thể kết nối máy chủ Hermes. Vui lòng thử lại.");
        }
        finally
        {
            isBusy = false;
        }
    }

    private async Task EndSessionAsync()
    {
        if (session is null)
        {
            Close();
            return;
        }

        isBusy = true;

        try
        {
            await api.EndSparkAsync(session.Id, CancellationToken.None);
            SessionEnded?.Invoke(this, EventArgs.Empty);
            ShowFinished("Phiên đã kết thúc", "Bạn có thể đóng cửa sổ này.");
        }
        catch (HermesApiException error)
        {
            ShowStatus(error.Message);
        }
        catch (HttpRequestException)
        {
            ShowStatus("Không thể kết nối máy chủ Hermes. Vui lòng thử lại.");
        }
        finally
        {
            isBusy = false;
        }
    }

    private async Task LeaveQueueAsync()
    {
        isBusy = true;

        try
        {
            await api.LeaveQueueAsync(CancellationToken.None);
        }
        catch (HermesApiException)
        {
            // The queue entry may already be gone; closing is still safe.
        }
        catch (HttpRequestException)
        {
            ShowStatus("Không thể kết nối máy chủ Hermes.");
        }
        finally
        {
            isBusy = false;
            Close();
        }
    }
}
