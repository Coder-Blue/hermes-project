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

namespace client.Auth.PasswordRecovery;

public partial class ForgotPasswordForm : HermesForm
{
    private const int VerificationCodeLength = 6;

    private readonly LoginForm? loginForm;
    private readonly ISessionService? sessionService;

    private Bitmap? mailIcon;
    private Bitmap? sendIcon;
    private Bitmap? arrowLeftIcon;
    private Bitmap? keyRoundIcon;
    private Bitmap? lockIcon;
    private Bitmap? eyeIcon;
    private Bitmap? eyeOffIcon;
    private Bitmap? shieldCheckIcon;

    private bool isNewPasswordVisible;
    private bool isConfirmPasswordVisible;
    private bool resourcesDisposed;

    public ForgotPasswordForm()
        : this(null, null)
    {
    }

    public ForgotPasswordForm(LoginForm? parentLoginForm)
        : this(parentLoginForm, null)
    {
    }

    public ForgotPasswordForm(LoginForm? parentLoginForm, ISessionService? sessionService)
    {
        loginForm = parentLoginForm;
        this.sessionService = sessionService;

        InitializeComponent();
        ApplyMaterialTheme(isDateMode: false);
        ApplyCustomLayoutStyles();
        LoadSvgIcons();
        authPreviewPane.SetPreviewImage(null);
        CenterActiveStepPanel();
    }

    internal bool IsReturningToLogin { get; private set; }

    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    internal Action<string, string>? ShowDialogOverride { get; set; }

    public void SetAppPreviewImage(Image? image)
    {
        authPreviewPane.SetPreviewImage(image);
    }

    public void ShowEmailStep()
    {
        pnlStepReset.Visible = false;
        pnlStepEmail.Visible = true;
        lblEmailError.Visible = false;
        lblEmailError.Text = string.Empty;
        AcceptButton = btnSendCode;
        CenterActiveStepPanel();
        txtEmail.Focus();
    }

    public void ShowResetStep(string email)
    {
        lblResetSubtitle.Text = $"Nhập mã {VerificationCodeLength} chữ số đã gửi đến {email} và tạo mật khẩu mới.";
        lblResetError.Visible = false;
        lblResetError.Text = string.Empty;
        pnlStepEmail.Visible = false;
        pnlStepReset.Visible = true;
        AcceptButton = btnResetPassword;
        CenterActiveStepPanel();
        txtVerificationCode.Focus();
    }

    public void ToggleNewPasswordVisibility()
    {
        isNewPasswordVisible = !isNewPasswordVisible;
        txtNewPassword.UseSystemPasswordChar = !isNewPasswordVisible;
        txtNewPassword.TrailingIcon = isNewPasswordVisible ? eyeOffIcon : eyeIcon;
    }

    public void ToggleConfirmPasswordVisibility()
    {
        isConfirmPasswordVisible = !isConfirmPasswordVisible;
        txtConfirmPassword.UseSystemPasswordChar = !isConfirmPasswordVisible;
        txtConfirmPassword.TrailingIcon = isConfirmPasswordVisible ? eyeOffIcon : eyeIcon;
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
        CenterActiveStepPanel();
    }

    private void ApplyCustomLayoutStyles()
    {
        // Re-apply explicit surface colors and typography after MaterialSkinManager themes the form.
        authPreviewPane.ApplyPalette();
        BackColor = AppPalette.Workspace;
        tblMain.BackColor = AppPalette.Workspace;

        pnlRightSide.BackColor = AppPalette.Workspace;
        pnlRightSide.HorizontalScroll.Enabled = false;
        pnlRightSide.HorizontalScroll.Visible = false;

        CardSurface.Apply(pnlStepEmail);
        CardSurface.Apply(pnlStepReset);
        CardSurface.AttachShadow(pnlRightSide, pnlStepEmail);
        CardSurface.AttachShadow(pnlRightSide, pnlStepReset);
        ButtonSurface.ApplyPrimary(btnSendCode, Fonts.Button);
        ButtonSurface.ApplyPrimary(btnResetPassword, Fonts.Button);
        flpBackStep1.BackColor = AppPalette.Surface;
        picBackIcon1.BackColor = AppPalette.Surface;
        lblEmailTitle.BackColor = AppPalette.Surface;
        lblEmailSubtitle.BackColor = AppPalette.Surface;
        lblEmailError.BackColor = AppPalette.Surface;
        lnkBackToLogin.BackColor = AppPalette.Surface;

        pnlStepReset.BackColor = AppPalette.Surface;
        tblResetFooter.BackColor = AppPalette.Surface;
        flpBackStep2.BackColor = AppPalette.Surface;
        picBackIcon2.BackColor = AppPalette.Surface;
        lblResetTitle.BackColor = AppPalette.Surface;
        lblResetSubtitle.BackColor = AppPalette.Surface;
        lnkResendCode.BackColor = AppPalette.Surface;
        lblResetError.BackColor = AppPalette.Surface;
        lnkChangeEmail.BackColor = AppPalette.Surface;
        lnkBackToLoginReset.BackColor = AppPalette.Surface;

        lblEmailTitle.Font = Fonts.Title;
        lblEmailTitle.ForeColor = AppPalette.TextPrimary;
        lblEmailSubtitle.Font = Fonts.Subtitle;
        lblEmailSubtitle.ForeColor = AppPalette.TextMuted;
        lblEmailError.Font = Fonts.Caption;
        lblEmailError.ForeColor = AppPalette.Danger;

        lblResetTitle.Font = Fonts.Title;
        lblResetTitle.ForeColor = AppPalette.TextPrimary;
        lblResetSubtitle.Font = Fonts.Subtitle;
        lblResetSubtitle.ForeColor = AppPalette.TextMuted;
        lblResetError.Font = Fonts.Caption;
        lblResetError.ForeColor = AppPalette.Danger;

        lnkResendCode.Font = Fonts.Body;
        lnkChangeEmail.Font = Fonts.Body;
        lnkBackToLogin.Font = Fonts.LinkStrong;
        lnkBackToLoginReset.Font = Fonts.LinkStrong;

        foreach (LinkLabel link in new[] { lnkResendCode, lnkChangeEmail, lnkBackToLogin, lnkBackToLoginReset })
        {
            link.LinkColor = AppPalette.Primary;
            link.ActiveLinkColor = AppPalette.PrimaryDark;
        }

    }

    private void LoadSvgIcons()
    {
        mailIcon = SvgIconHelper.LoadIcon("mail.svg", 24, AppPalette.TextMuted);
        sendIcon = SvgIconHelper.LoadIcon("send.svg", 24, AppPalette.TextInverse);
        arrowLeftIcon = SvgIconHelper.LoadIcon("arrow-left.svg", 16, AppPalette.Primary);
        keyRoundIcon = SvgIconHelper.LoadIcon("key-round.svg", 24, AppPalette.TextMuted);
        lockIcon = SvgIconHelper.LoadIcon("lock.svg", 24, AppPalette.TextMuted);
        eyeIcon = SvgIconHelper.LoadIcon("eye.svg", 24, AppPalette.TextMuted);
        eyeOffIcon = SvgIconHelper.LoadIcon("eye-off.svg", 24, AppPalette.TextMuted);
        shieldCheckIcon = SvgIconHelper.LoadIcon("shield-check.svg", 24, AppPalette.TextInverse);

        txtEmail.LeadingIcon = mailIcon;
        btnSendCode.Icon = sendIcon;
        picBackIcon1.Image = arrowLeftIcon;

        txtVerificationCode.LeadingIcon = keyRoundIcon;
        txtNewPassword.LeadingIcon = lockIcon;
        txtNewPassword.TrailingIcon = eyeIcon;
        txtConfirmPassword.LeadingIcon = lockIcon;
        txtConfirmPassword.TrailingIcon = eyeIcon;
        btnResetPassword.Icon = shieldCheckIcon;
        picBackIcon2.Image = arrowLeftIcon;
    }

    private void pnlRightSide_Resize(object? sender, EventArgs e)
    {
        CenterActiveStepPanel();
    }

    private void CenterActiveStepPanel()
    {
        TableLayoutPanel activePanel = pnlStepEmail.Visible ? pnlStepEmail : pnlStepReset;
        ControlLayout.CenterIn(activePanel, pnlRightSide, minTopPadding: 20);
    }

    private async void btnSendCode_Click(object? sender, EventArgs e)
    {
        string email = txtEmail.Text.Trim();
        if (!InputValidation.IsValidEmail(email))
        {
            lblEmailError.ForeColor = AppPalette.Danger;
            lblEmailError.Text = "Vui lòng nhập địa chỉ email hợp lệ.";
            lblEmailError.Visible = true;
            CenterActiveStepPanel();
            txtEmail.Focus();
            return;
        }

        if (sessionService is null)
        {
            ShowResetStep(email);
            return;
        }

        btnSendCode.Enabled = false;

        try
        {
            await sessionService.SendPasswordResetAsync(email, CancellationToken.None);
            ShowInfoDialog(
                "Nếu email này có tài khoản Hermes, một liên kết đặt lại mật khẩu đã được gửi. Hãy kiểm tra hộp thư.",
                "Đặt lại mật khẩu");
            ReturnToLoginForm();
        }
        catch (HermesApiException error)
        {
            lblEmailError.ForeColor = AppPalette.Danger;
            lblEmailError.Text = error.Message;
            lblEmailError.Visible = true;
            CenterActiveStepPanel();
        }
        catch (HttpRequestException)
        {
            lblEmailError.ForeColor = AppPalette.Danger;
            lblEmailError.Text = "Không thể kết nối máy chủ Hermes. Vui lòng thử lại.";
            lblEmailError.Visible = true;
            CenterActiveStepPanel();
        }
        finally
        {
            btnSendCode.Enabled = true;
        }
    }

    private void btnResetPassword_Click(object? sender, EventArgs e)
    {
        string code = txtVerificationCode.Text.Trim();
        if (code.Length != VerificationCodeLength || !code.All(char.IsDigit))
        {
            ShowResetMessage($"Vui lòng nhập mã xác minh gồm {VerificationCodeLength} chữ số.", isError: true);
            txtVerificationCode.Focus();
            return;
        }

        string newPassword = txtNewPassword.Text;
        if (string.IsNullOrWhiteSpace(newPassword)
            || newPassword.Length < InputValidation.MinimumPasswordLength)
        {
            ShowResetMessage(
                $"Mật khẩu mới phải có ít nhất {InputValidation.MinimumPasswordLength} ký tự.",
                isError: true);
            txtNewPassword.Focus();
            return;
        }

        if (!string.Equals(newPassword, txtConfirmPassword.Text, StringComparison.Ordinal))
        {
            ShowResetMessage("Mật khẩu xác nhận không khớp.", isError: true);
            txtConfirmPassword.Focus();
            return;
        }

        lblResetError.Visible = false;
        lblResetError.Text = string.Empty;

        // Replace this demo dialog with the real password-reset request later.
        ShowInfoDialog("Mật khẩu của bạn đã được đặt lại thành công! (Bản thử nghiệm)", "Đặt lại mật khẩu");
        ReturnToLoginForm();
    }

    private void StepEmailInput_TextChanged(object? sender, EventArgs e)
    {
        if (lblEmailError.Visible)
        {
            lblEmailError.Visible = false;
            lblEmailError.Text = string.Empty;
            CenterActiveStepPanel();
        }
    }

    private void StepResetInput_TextChanged(object? sender, EventArgs e)
    {
        if (lblResetError.Visible)
        {
            lblResetError.Visible = false;
            lblResetError.Text = string.Empty;
            CenterActiveStepPanel();
        }
    }

    private void txtNewPassword_TrailingIconClick(object? sender, EventArgs e)
    {
        ToggleNewPasswordVisibility();
    }

    private void txtConfirmPassword_TrailingIconClick(object? sender, EventArgs e)
    {
        ToggleConfirmPasswordVisibility();
    }

    private void lnkResendCode_LinkClicked(object? sender, LinkLabelLinkClickedEventArgs e)
    {
        // Replace this demo status with the real resend request later.
        ShowResetMessage("Mã xác minh mới đã được gửi (bản thử nghiệm).", isError: false);
    }

    private void lnkChangeEmail_LinkClicked(object? sender, LinkLabelLinkClickedEventArgs e)
    {
        ShowEmailStep();
    }

    private void lnkBackToLogin_LinkClicked(object? sender, LinkLabelLinkClickedEventArgs e)
    {
        ReturnToLoginForm();
    }

    private void picBackToLogin_Click(object? sender, EventArgs e)
    {
        ReturnToLoginForm();
    }

    private void ShowResetMessage(string message, bool isError)
    {
        lblResetError.ForeColor = isError ? AppPalette.Danger : AppPalette.Success;
        lblResetError.Text = message;
        lblResetError.Visible = true;
        CenterActiveStepPanel();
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
        btnSendCode.Icon = null;
        picBackIcon1.Image = null;
        txtVerificationCode.LeadingIcon = null;
        txtNewPassword.LeadingIcon = null;
        txtNewPassword.TrailingIcon = null;
        txtConfirmPassword.LeadingIcon = null;
        txtConfirmPassword.TrailingIcon = null;
        btnResetPassword.Icon = null;
        picBackIcon2.Image = null;

        mailIcon?.Dispose();
        sendIcon?.Dispose();
        arrowLeftIcon?.Dispose();
        keyRoundIcon?.Dispose();
        lockIcon?.Dispose();
        eyeIcon?.Dispose();
        eyeOffIcon?.Dispose();
        shieldCheckIcon?.Dispose();
    }
}
