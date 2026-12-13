using System.ComponentModel;
using client.Application.Session;
using client.Auth.Login;
using client.Components.Buttons;
using client.Components.Dialogs;
using client.Components.Layouts;
using client.Core;
using client.Core.Theme;
using client.Core.Validation;
using client.Infrastructure.Http;

namespace client.Auth.Register;

public partial class RegisterForm : HermesForm
{
    private const int MinimumAge = 18;
    private const int MinimumBirthYearOffset = 100;

    private static readonly string[] VietnameseMonthNames =
    [
        "Tháng một",
        "Tháng hai",
        "Tháng ba",
        "Tháng tư",
        "Tháng năm",
        "Tháng sáu",
        "Tháng bảy",
        "Tháng tám",
        "Tháng chín",
        "Tháng mười",
        "Tháng mười một",
        "Tháng mười hai",
    ];

    private readonly LoginForm? loginForm;
    private readonly ISessionService? sessionService;

    private Bitmap? mailIcon;
    private Bitmap? phoneIcon;
    private Bitmap? userIcon;
    private Bitmap? lockIcon;
    private Bitmap? eyeIcon;
    private Bitmap? eyeOffIcon;
    private Bitmap? calendarIcon;
    private Bitmap? userPlusIcon;

    private bool isPasswordVisible;
    private bool resourcesDisposed;

    public RegisterForm()
        : this(null, null)
    {
    }

    public RegisterForm(LoginForm? parentLoginForm)
        : this(parentLoginForm, null)
    {
    }

    public RegisterForm(LoginForm? parentLoginForm, ISessionService? sessionService)
    {
        loginForm = parentLoginForm;
        this.sessionService = sessionService;

        InitializeComponent();
        ApplyMaterialTheme(isDateMode: false);
        ApplyCustomLayoutStyles();
        LoadSvgIcons();
        PopulateDropdowns();
        ConfigureTermsLinks();
        authPreviewPane.SetPreviewImage(null);
        CenterRegisterCard();
    }

    internal bool IsReturningToLogin { get; private set; }

    internal bool IsOpeningMainForm { get; private set; }

    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    internal Action<string, string>? ShowDialogOverride { get; set; }

    public void SetAppPreviewImage(Image? image)
    {
        authPreviewPane.SetPreviewImage(image);
    }

    public void TogglePasswordVisibility()
    {
        isPasswordVisible = !isPasswordVisible;
        txtPassword.UseSystemPasswordChar = !isPasswordVisible;
        txtPassword.TrailingIcon = isPasswordVisible ? eyeOffIcon : eyeIcon;
        txtPassword.AccessibleDescription = isPasswordVisible
            ? "Mật khẩu đang hiển thị. Nhấn biểu tượng con mắt để ẩn."
            : "Mật khẩu đang ẩn. Nhấn biểu tượng con mắt để hiện.";
    }

    public void ReturnToLoginForm()
    {
        IsReturningToLogin = true;

        if (loginForm is not null && !loginForm.IsDisposed)
        {
            loginForm.RestoreWindowFrom(this);
            loginForm.Show();
        }

        Close();
    }

    protected override void OnShown(EventArgs e)
    {
        base.OnShown(e);
        CenterRegisterCard();
    }

    private void ApplyCustomLayoutStyles()
    {
        // Re-apply explicit surface colors and typography after MaterialSkinManager themes the form.
        authPreviewPane.ApplyPalette();
        BackColor = AppPalette.Workspace;
        tblMain.BackColor = AppPalette.Workspace;

        pnlRightSide.BackColor = AppPalette.Workspace;
        pnlRightSide.AutoScroll = false;
        CardSurface.Apply(pnlRegisterCard);
        CardSurface.AttachShadow(pnlRightSide, pnlRegisterCard);
        ButtonSurface.ApplyPrimary(btnCreateAccount, Fonts.Button);
        flpDobHeader.BackColor = AppPalette.Surface;
        picDobIcon.BackColor = AppPalette.Surface;
        tblDob.BackColor = AppPalette.Surface;
        flpSignIn.BackColor = AppPalette.Surface;

        lblTitle.BackColor = AppPalette.Surface;
        lblSubtitle.BackColor = AppPalette.Surface;
        lblDateOfBirth.BackColor = AppPalette.Surface;
        lnkTermsNotice.BackColor = AppPalette.Surface;
        lblError.BackColor = AppPalette.Surface;
        lblHaveAccount.BackColor = AppPalette.Surface;
        lnkSignIn.BackColor = AppPalette.Surface;

        lblTitle.Font = Fonts.Title;
        lblTitle.ForeColor = AppPalette.TextPrimary;

        lblSubtitle.Font = Fonts.Subtitle;
        lblSubtitle.ForeColor = AppPalette.TextMuted;

        lblDateOfBirth.Font = Fonts.BodyStrong;
        lblDateOfBirth.ForeColor = AppPalette.TextBody;

        lnkTermsNotice.Font = Fonts.Footnote;
        lnkTermsNotice.ForeColor = AppPalette.TextMuted;
        lnkTermsNotice.LinkColor = AppPalette.Primary;
        lnkTermsNotice.ActiveLinkColor = AppPalette.PrimaryDark;

        lblHaveAccount.Font = Fonts.Body;
        lblHaveAccount.ForeColor = AppPalette.TextMuted;
        lnkSignIn.Font = Fonts.LinkStrong;
        lnkSignIn.LinkColor = AppPalette.Primary;
        lnkSignIn.ActiveLinkColor = AppPalette.PrimaryDark;

        lblError.Font = Fonts.Caption;
        lblError.ForeColor = AppPalette.Danger;

    }

    private void LoadSvgIcons()
    {
        mailIcon = SvgIconHelper.LoadIcon("mail.svg", 24, AppPalette.TextMuted);
        phoneIcon = SvgIconHelper.LoadIcon("phone.svg", 24, AppPalette.TextMuted);
        userIcon = SvgIconHelper.LoadIcon("user.svg", 24, AppPalette.TextMuted);
        lockIcon = SvgIconHelper.LoadIcon("lock.svg", 24, AppPalette.TextMuted);
        eyeIcon = SvgIconHelper.LoadIcon("eye.svg", 24, AppPalette.TextMuted);
        eyeOffIcon = SvgIconHelper.LoadIcon("eye-off.svg", 24, AppPalette.TextMuted);
        calendarIcon = SvgIconHelper.LoadIcon("calendar.svg", 16, AppPalette.TextMuted);
        userPlusIcon = SvgIconHelper.LoadIcon("user-plus.svg", 24, AppPalette.TextInverse);

        txtEmail.LeadingIcon = mailIcon;
        txtPhone.LeadingIcon = phoneIcon;
        txtUsername.LeadingIcon = userIcon;
        txtPassword.LeadingIcon = lockIcon;
        txtPassword.TrailingIcon = eyeIcon;
        picDobIcon.Image = calendarIcon;
        btnCreateAccount.Icon = userPlusIcon;
    }

    private void PopulateDropdowns()
    {
        cmbGender.SetItems("Nam", "Nữ", "Khác", "Không muốn tiết lộ");
        cmbGender.SelectedIndex = -1;

        cmbDay.SetItems(Enumerable.Range(1, 31).Select(day => day.ToString()));
        cmbDay.SelectedIndex = -1;

        cmbMonth.SetItems(VietnameseMonthNames);
        cmbMonth.SelectedIndex = -1;

        int earliestYear = DateTime.Today.Year - MinimumBirthYearOffset;
        cmbYear.SetItems(Enumerable.Range(earliestYear, DateTime.Today.Year - earliestYear + 1)
            .Reverse()
            .Select(year => year.ToString()));
        cmbYear.SelectedIndex = -1;
    }

    private void ConfigureTermsLinks()
    {
        const string termsText = "Điều khoản dịch vụ";
        const string privacyText = "Chính sách bảo mật";

        lnkTermsNotice.Links.Clear();

        int termsIndex = lnkTermsNotice.Text.IndexOf(termsText, StringComparison.Ordinal);
        if (termsIndex >= 0)
        {
            lnkTermsNotice.Links.Add(termsIndex, termsText.Length, termsText);
        }

        int privacyIndex = lnkTermsNotice.Text.IndexOf(privacyText, StringComparison.Ordinal);
        if (privacyIndex >= 0)
        {
            lnkTermsNotice.Links.Add(privacyIndex, privacyText.Length, privacyText);
        }
    }

    private void pnlRightSide_Resize(object? sender, EventArgs e)
    {
        CenterRegisterCard();
    }

    private void CenterRegisterCard()
    {
        ControlLayout.CenterIn(pnlRegisterCard, pnlRightSide, minTopPadding: 20);
    }

    private void txtPassword_TrailingIconClick(object? sender, EventArgs e)
    {
        TogglePasswordVisibility();
    }

    private void InputControl_Changed(object? sender, EventArgs e)
    {
        if (lblError.Visible)
        {
            lblError.Visible = false;
            lblError.Text = string.Empty;
            CenterRegisterCard();
        }
    }

    private async void btnCreateAccount_Click(object? sender, EventArgs e)
    {
        if (!TryValidateInputs(out string errorMessage, out Control? invalidControl, out DateOnly birthDate))
        {
            ShowErrorMessage(errorMessage);
            invalidControl?.Focus();
            return;
        }

        lblError.Visible = false;
        lblError.Text = string.Empty;
        CenterRegisterCard();

        if (sessionService is null || loginForm is null)
        {
            ShowInfoDialog(
                $"Tạo tài khoản thành công cho {txtUsername.Text.Trim()}! (Bản thử nghiệm)",
                "Tạo tài khoản");
            return;
        }

        btnCreateAccount.Enabled = false;

        try
        {
            AuthResult result = await sessionService.SignUpAsync(
                txtEmail.Text.Trim(),
                txtPassword.Text,
                birthDate.ToString("yyyy-MM-dd"),
                txtUsername.Text.Trim(),
                CancellationToken.None);

            if (result.Session is null)
            {
                ShowErrorMessage("Không thể hoàn tất tạo tài khoản. Vui lòng thử lại.");
                return;
            }

            IsOpeningMainForm = true;
            loginForm.OpenMainForm(result.Session);
            Close();
        }
        catch (HermesApiException error)
        {
            ShowErrorMessage(error.Message);
        }
        catch (HttpRequestException)
        {
            ShowErrorMessage("Không thể kết nối máy chủ Hermes. Vui lòng thử lại.");
        }
        catch (TaskCanceledException)
        {
            ShowErrorMessage("Máy chủ phản hồi quá lâu. Vui lòng thử lại.");
        }
        finally
        {
            btnCreateAccount.Enabled = true;
        }
    }

    private bool TryValidateInputs(
        out string errorMessage,
        out Control? invalidControl,
        out DateOnly birthDate)
    {
        birthDate = default;

        string email = txtEmail.Text.Trim();
        if (!InputValidation.IsValidEmail(email))
        {
            errorMessage = "Vui lòng nhập địa chỉ email hợp lệ.";
            invalidControl = txtEmail;
            return false;
        }

        if (cmbGender.SelectedIndex < 0)
        {
            errorMessage = "Vui lòng chọn giới tính.";
            invalidControl = cmbGender;
            return false;
        }

        if (!InputValidation.IsValidPhoneNumber(txtPhone.Text))
        {
            errorMessage = "Vui lòng nhập số điện thoại hợp lệ (từ 7 đến 15 chữ số).";
            invalidControl = txtPhone;
            return false;
        }

        string username = txtUsername.Text.Trim();
        if (string.IsNullOrWhiteSpace(username))
        {
            errorMessage = "Vui lòng nhập tên đăng nhập.";
            invalidControl = txtUsername;
            return false;
        }

        string password = txtPassword.Text;
        if (string.IsNullOrWhiteSpace(password) || password.Length < InputValidation.MinimumPasswordLength)
        {
            errorMessage = $"Mật khẩu phải có ít nhất {InputValidation.MinimumPasswordLength} ký tự.";
            invalidControl = txtPassword;
            return false;
        }

        if (cmbDay.SelectedIndex < 0 || cmbMonth.SelectedIndex < 0 || cmbYear.SelectedIndex < 0)
        {
            errorMessage = "Vui lòng chọn đầy đủ ngày, tháng, năm sinh.";
            invalidControl = cmbDay.SelectedIndex < 0 ? cmbDay : cmbMonth.SelectedIndex < 0 ? cmbMonth : cmbYear;
            return false;
        }

        int month = cmbMonth.SelectedIndex + 1;
        if (!int.TryParse(cmbDay.SelectedItem?.ToString(), out int day)
            || !int.TryParse(cmbYear.SelectedItem?.ToString(), out int year)
            || day > DateTime.DaysInMonth(year, month))
        {
            errorMessage = "Vui lòng chọn ngày sinh hợp lệ.";
            invalidControl = cmbDay;
            return false;
        }

        var dateOfBirth = new DateOnly(year, month, day);
        if (!AgeGate.IsAtLeastYears(dateOfBirth, DateOnly.FromDateTime(DateTime.Today), MinimumAge))
        {
            errorMessage = $"Bạn phải đủ {MinimumAge} tuổi để sử dụng Hermes.";
            invalidControl = cmbYear;
            return false;
        }

        birthDate = dateOfBirth;
        errorMessage = string.Empty;
        invalidControl = null;
        return true;
    }

    private void lnkTermsNotice_LinkClicked(object? sender, LinkLabelLinkClickedEventArgs e)
    {
        string topic = e.Link?.LinkData as string ?? "Điều khoản và bảo mật";
        ShowInfoDialog($"Nội dung {topic} của Hermes (đang cập nhật).", topic);
    }

    private void lnkSignIn_LinkClicked(object? sender, LinkLabelLinkClickedEventArgs e)
    {
        ReturnToLoginForm();
    }

    private void ShowErrorMessage(string message)
    {
        lblError.Text = message;
        lblError.Visible = true;
        CenterRegisterCard();
    }

    private void ShowInfoDialog(string message, string title)
    {
        if (ShowDialogOverride is not null)
        {
            ShowDialogOverride(message, title);
            return;
        }

        AppDialog.ShowInfo(this, title, message);
    }

    private void DisposeManagedResources()
    {
        if (resourcesDisposed)
        {
            return;
        }

        resourcesDisposed = true;

        // Detach icons from controls before disposing bitmaps because MaterialSkin.2 keeps ThemeChanged listeners.
        txtEmail.LeadingIcon = null;
        txtPhone.LeadingIcon = null;
        txtUsername.LeadingIcon = null;
        txtPassword.LeadingIcon = null;
        txtPassword.TrailingIcon = null;
        picDobIcon.Image = null;
        btnCreateAccount.Icon = null;

        mailIcon?.Dispose();
        phoneIcon?.Dispose();
        userIcon?.Dispose();
        lockIcon?.Dispose();
        eyeIcon?.Dispose();
        eyeOffIcon?.Dispose();
        calendarIcon?.Dispose();
        userPlusIcon?.Dispose();
    }
}
