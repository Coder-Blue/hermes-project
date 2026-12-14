using client.Application.Session;
using client.Components.Buttons;
using client.Components.Inputs;
using client.Components.Layouts;
using client.Core.Theme;
using client.Core.Validation;
using client.Infrastructure.Http;

namespace client.Auth.AgeVerification;

public sealed class AgeVerificationForm : HermesForm
{
    private const int MinimumAge = 18;

    private readonly ISessionService sessionService;
    private readonly AppTextBox txtDisplayName;
    private readonly RoundedSelect cmbDay;
    private readonly RoundedSelect cmbMonth;
    private readonly RoundedSelect cmbYear;
    private readonly Label lblError;
    private readonly AppButton btnVerify;

    public AgeVerificationForm(ISessionService sessionService)
    {
        this.sessionService = sessionService;

        Text = "Xác minh độ tuổi";
        StartPosition = FormStartPosition.CenterParent;
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = false;
        MinimizeBox = false;
        ShowInTaskbar = false;
        ClientSize = new Size(520, 470);
        ApplyMaterialTheme(isDateMode: false);

        var card = new TableLayoutPanel
        {
            BackColor = AppPalette.Surface,
            ColumnCount = 1,
            Dock = DockStyle.Fill,
            Padding = new Padding(32),
            RowCount = 9,
        };
        card.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
        for (int index = 0; index < 9; index++)
        {
            card.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        }

        var title = new Label
        {
            AutoSize = true,
            BackColor = AppPalette.Surface,
            Font = Fonts.Title,
            ForeColor = AppPalette.TextPrimary,
            Text = "Hoàn tất xác minh độ tuổi",
        };
        card.Controls.Add(title, 0, 0);

        var subtitle = new Label
        {
            AutoSize = true,
            BackColor = AppPalette.Surface,
            Font = Fonts.Body,
            ForeColor = AppPalette.TextMuted,
            MaximumSize = new Size(440, 0),
            Text = "Hermes chỉ dành cho người từ 18 tuổi. Ngày sinh được lưu riêng tư và không hiển thị với người khác.",
        };
        card.Controls.Add(subtitle, 0, 1);

        txtDisplayName = new AppTextBox
        {
            AccessibleName = "Tên hiển thị",
            Dock = DockStyle.Top,
            Hint = "Tên hiển thị",
            Margin = new Padding(0, 20, 0, 8),
        };
        card.Controls.Add(txtDisplayName, 0, 2);

        var dateLabel = new Label
        {
            AutoSize = true,
            BackColor = AppPalette.Surface,
            Font = Fonts.BodyStrong,
            ForeColor = AppPalette.TextBody,
            Margin = new Padding(0, 12, 0, 6),
            Text = "Ngày sinh",
        };
        card.Controls.Add(dateLabel, 0, 3);

        var dateRow = new TableLayoutPanel
        {
            BackColor = AppPalette.Surface,
            ColumnCount = 3,
            Dock = DockStyle.Top,
            Height = 46,
            Margin = new Padding(0),
            RowCount = 1,
        };
        dateRow.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 30F));
        dateRow.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 42F));
        dateRow.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 28F));

        cmbDay = CreateSelect("Ngày sinh", "Ngày");
        cmbMonth = CreateSelect("Tháng sinh", "Tháng");
        cmbYear = CreateSelect("Năm sinh", "Năm");
        cmbDay.SetItems(Enumerable.Range(1, 31).Select(day => day.ToString()));
        cmbMonth.SetItems(
            Enumerable.Range(1, 12).Select(month => $"Tháng {month}"));
        cmbYear.SetItems(
            Enumerable.Range(DateTime.Today.Year - 100, 101)
                .Reverse()
                .Select(year => year.ToString()));

        dateRow.Controls.Add(cmbDay, 0, 0);
        dateRow.Controls.Add(cmbMonth, 1, 0);
        dateRow.Controls.Add(cmbYear, 2, 0);
        card.Controls.Add(dateRow, 0, 4);

        lblError = new Label
        {
            AutoSize = true,
            BackColor = AppPalette.Surface,
            Font = Fonts.Caption,
            ForeColor = AppPalette.Danger,
            Margin = new Padding(0, 8, 0, 0),
            Visible = false,
        };
        card.Controls.Add(lblError, 0, 5);

        btnVerify = new AppButton
        {
            AccessibleName = "Xác minh độ tuổi",
            Margin = new Padding(0, 20, 0, 0),
            Size = new Size(180, 46),
            Text = "Xác minh",
        };
        ButtonSurface.ApplyPrimary(btnVerify, Fonts.Button);
        btnVerify.Click += BtnVerifyClick;
        card.Controls.Add(btnVerify, 0, 6);

        var cancel = new Button
        {
            AccessibleName = "Hủy",
            BackColor = AppPalette.Surface,
            DialogResult = DialogResult.Cancel,
            FlatStyle = FlatStyle.Flat,
            Font = Fonts.Body,
            ForeColor = AppPalette.TextMuted,
            Margin = new Padding(0, 8, 0, 0),
            Size = new Size(120, 40),
            Text = "Hủy",
        };
        cancel.FlatAppearance.BorderSize = 0;
        card.Controls.Add(cancel, 0, 7);
        CancelButton = cancel;

        Controls.Add(card);
        CardSurface.Apply(card);

        // MaterialSkin resets child fonts and label surfaces when a control tree is attached.
        title.BackColor = AppPalette.Surface;
        title.ForeColor = AppPalette.TextPrimary;
        title.Font = Fonts.Title;
        subtitle.BackColor = AppPalette.Surface;
        subtitle.ForeColor = AppPalette.TextMuted;
        subtitle.Font = Fonts.Body;
        dateLabel.BackColor = AppPalette.Surface;
        dateLabel.ForeColor = AppPalette.TextBody;
        dateLabel.Font = Fonts.BodyStrong;
        lblError.BackColor = AppPalette.Surface;
        lblError.ForeColor = AppPalette.Danger;
        lblError.Font = Fonts.Caption;
        btnVerify.Font = Fonts.Button;
        cancel.BackColor = AppPalette.Surface;
        cancel.ForeColor = AppPalette.TextMuted;
        cancel.FlatAppearance.MouseOverBackColor = AppPalette.PrimarySoft;
        cancel.Font = Fonts.Body;
        ReapplyBrandFonts();

        EnableDpiScaling();
    }

    public HermesSession? Session { get; private set; }

    private static RoundedSelect CreateSelect(string accessibleName, string placeholder) =>
        new()
        {
            AccessibleName = accessibleName,
            Dock = DockStyle.Fill,
            Margin = new Padding(0, 0, 8, 0),
            Placeholder = placeholder,
        };

    private async void BtnVerifyClick(object? sender, EventArgs e)
    {
        lblError.Visible = false;

        if (!TryReadDateOfBirth(out DateOnly birthDate))
        {
            ShowError("Vui lòng chọn đầy đủ ngày, tháng, năm sinh.");
            return;
        }

        if (!AgeGate.IsAtLeastYears(
                birthDate,
                DateOnly.FromDateTime(DateTime.Today),
                MinimumAge))
        {
            ShowError("Bạn phải đủ 18 tuổi để sử dụng Hermes.");
            return;
        }

        string displayName = txtDisplayName.Text.Trim();

        if (displayName.Length < 2)
        {
            ShowError("Vui lòng nhập tên hiển thị có ít nhất 2 ký tự.");
            return;
        }

        btnVerify.Enabled = false;

        try
        {
            AuthResult result = await sessionService.CompleteAgeVerificationAsync(
                birthDate.ToString("yyyy-MM-dd"),
                displayName,
                CancellationToken.None);

            if (result.Session is null)
            {
                ShowError("Không thể hoàn tất xác minh độ tuổi.");
                return;
            }

            Session = result.Session;
            DialogResult = DialogResult.OK;
            Close();
        }
        catch (HermesApiException error)
        {
            ShowError(error.Message);
        }
        catch (HttpRequestException)
        {
            ShowError("Không thể kết nối máy chủ Hermes. Vui lòng thử lại.");
        }
        finally
        {
            btnVerify.Enabled = true;
        }
    }

    private bool TryReadDateOfBirth(out DateOnly birthDate)
    {
        birthDate = default;

        if (!int.TryParse(cmbDay.SelectedItem, out int day) ||
            !int.TryParse(cmbYear.SelectedItem, out int year) ||
            cmbMonth.SelectedIndex < 0)
        {
            return false;
        }

        int month = cmbMonth.SelectedIndex + 1;

        if (day < 1 || day > DateTime.DaysInMonth(year, month))
        {
            return false;
        }

        birthDate = new DateOnly(year, month, day);

        return true;
    }

    private void ShowError(string message)
    {
        lblError.Text = message;
        lblError.Visible = true;
    }
}
