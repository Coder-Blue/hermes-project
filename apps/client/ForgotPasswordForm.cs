using System.ComponentModel;

using MaterialSkin;
using MaterialSkin.Controls;

namespace client;

public partial class ForgotPasswordForm : MaterialForm
{
    private const int VerificationCodeLength = 6;
    private const int MinimumPasswordLength = 6;

    private static readonly Color PreviewBackgroundColor = Color.FromArgb(241, 245, 249);
    private static readonly Color TitleTextColor = Color.FromArgb(26, 32, 44);
    private static readonly Color MutedTextColor = Color.FromArgb(100, 116, 139);
    private static readonly Color PrimaryAccentColor = Color.FromArgb(63, 81, 181);
    private static readonly Color PlaceholderIconColor = Color.FromArgb(148, 163, 184);
    private static readonly Color ErrorTextColor = Color.FromArgb(211, 47, 47);
    private static readonly Color SuccessTextColor = Color.FromArgb(46, 125, 50);

    private readonly LoginForm? loginForm;

    private Bitmap? mailIcon;
    private Bitmap? sendIcon;
    private Bitmap? arrowLeftIcon;
    private Bitmap? keyRoundIcon;
    private Bitmap? lockIcon;
    private Bitmap? eyeIcon;
    private Bitmap? eyeOffIcon;
    private Bitmap? shieldCheckIcon;
    private Bitmap? placeholderIcon;

    private Font? titleFont;
    private Font? subtitleFont;
    private Font? placeholderFont;
    private Font? linkFont;
    private Font? linkBoldFont;
    private Font? errorFont;

    private bool isNewPasswordVisible;
    private bool isConfirmPasswordVisible;
    private bool resourcesDisposed;

    public ForgotPasswordForm()
        : this(null)
    {
    }

    public ForgotPasswordForm(LoginForm? parentLoginForm)
    {
        loginForm = parentLoginForm;

        InitializeComponent();
        ConfigureMaterialTheme();
        ApplyCustomLayoutStyles();
        LoadSvgIcons();
        ConfigureAppPreviewPlaceholder();
        CenterActiveStepPanel();
    }

    internal bool IsReturningToLogin { get; private set; }

    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    internal Action<string, string>? ShowDialogOverride { get; set; }

    private void ConfigureMaterialTheme()
    {
        MaterialSkinManager skinManager = MaterialSkinManager.Instance;
        skinManager.AddFormToManage(this);
        skinManager.Theme = MaterialSkinManager.Themes.LIGHT;
        skinManager.ColorScheme = new ColorScheme(
            Primary.Indigo500,
            Primary.Indigo700,
            Primary.Indigo100,
            Accent.Indigo200,
            TextShade.WHITE);
    }

    private void ApplyCustomLayoutStyles()
    {
        // Re-apply explicit surface colors and typography after MaterialSkinManager themes the form.
        BackColor = Color.White;
        tblMain.BackColor = Color.White;

        pnlAppPreview.BackColor = PreviewBackgroundColor;
        pnlPlaceholderHost.BackColor = PreviewBackgroundColor;
        pnlPlaceholderInfo.BackColor = PreviewBackgroundColor;
        picPlaceholderIcon.BackColor = PreviewBackgroundColor;
        lblAppPreviewPlaceholder.BackColor = PreviewBackgroundColor;
        picAppPreview.BackColor = PreviewBackgroundColor;

        pnlRightSide.BackColor = Color.White;
        pnlRightSide.AutoScroll = false;
        pnlRightSide.HorizontalScroll.Enabled = false;
        pnlRightSide.HorizontalScroll.Visible = false;
        pnlRightSide.HorizontalScroll.Maximum = 0;
        pnlRightSide.AutoScroll = true;

        pnlStepEmail.BackColor = Color.White;
        flpBackStep1.BackColor = Color.White;
        picBackIcon1.BackColor = Color.White;
        lblEmailTitle.BackColor = Color.White;
        lblEmailSubtitle.BackColor = Color.White;
        lblEmailError.BackColor = Color.White;
        lnkBackToLogin.BackColor = Color.White;

        pnlStepReset.BackColor = Color.White;
        tblResetFooter.BackColor = Color.White;
        flpBackStep2.BackColor = Color.White;
        picBackIcon2.BackColor = Color.White;
        lblResetTitle.BackColor = Color.White;
        lblResetSubtitle.BackColor = Color.White;
        lnkResendCode.BackColor = Color.White;
        lblResetError.BackColor = Color.White;
        lnkChangeEmail.BackColor = Color.White;
        lnkBackToLoginReset.BackColor = Color.White;

        titleFont ??= new Font("Segoe UI Semibold", 22F, FontStyle.Bold);
        subtitleFont ??= new Font("Segoe UI", 10F, FontStyle.Regular);
        placeholderFont ??= new Font("Segoe UI", 10.5F, FontStyle.Regular);
        linkFont ??= new Font("Segoe UI", 9.5F, FontStyle.Regular);
        linkBoldFont ??= new Font("Segoe UI", 9.5F, FontStyle.Bold);
        errorFont ??= new Font("Segoe UI", 9F, FontStyle.Regular);

        lblEmailTitle.Font = titleFont;
        lblEmailTitle.ForeColor = TitleTextColor;
        lblEmailSubtitle.Font = subtitleFont;
        lblEmailSubtitle.ForeColor = MutedTextColor;
        lblEmailError.Font = errorFont;
        lblEmailError.ForeColor = ErrorTextColor;

        lblResetTitle.Font = titleFont;
        lblResetTitle.ForeColor = TitleTextColor;
        lblResetSubtitle.Font = subtitleFont;
        lblResetSubtitle.ForeColor = MutedTextColor;
        lblResetError.Font = errorFont;
        lblResetError.ForeColor = ErrorTextColor;

        lblAppPreviewPlaceholder.Font = placeholderFont;
        lblAppPreviewPlaceholder.ForeColor = MutedTextColor;

        lnkResendCode.Font = linkFont;
        lnkChangeEmail.Font = linkFont;
        lnkBackToLogin.Font = linkBoldFont;
        lnkBackToLoginReset.Font = linkBoldFont;
    }

    private void LoadSvgIcons()
    {
        mailIcon = SvgIconHelper.LoadIcon("mail.svg", 24, MutedTextColor);
        sendIcon = SvgIconHelper.LoadIcon("send.svg", 20, Color.White);
        arrowLeftIcon = SvgIconHelper.LoadIcon("arrow-left.svg", 16, PrimaryAccentColor);
        keyRoundIcon = SvgIconHelper.LoadIcon("key-round.svg", 24, MutedTextColor);
        lockIcon = SvgIconHelper.LoadIcon("lock.svg", 24, MutedTextColor);
        eyeIcon = SvgIconHelper.LoadIcon("eye.svg", 24, MutedTextColor);
        eyeOffIcon = SvgIconHelper.LoadIcon("eye-off.svg", 24, MutedTextColor);
        shieldCheckIcon = SvgIconHelper.LoadIcon("shield-check.svg", 20, Color.White);
        placeholderIcon = SvgIconHelper.LoadIcon("image.svg", 48, PlaceholderIconColor);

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

        picPlaceholderIcon.Image = placeholderIcon;
    }

    private void ConfigureAppPreviewPlaceholder()
    {
        // Developer placeholder: drop in your app screenshot or illustration here later.
        // Example:
        // SetAppPreviewImage(Image.FromFile(Path.Combine(AppContext.BaseDirectory, "Assets", "app-preview.png")));
        SetAppPreviewImage(null);
    }

    /// <summary>
    /// Sets or clears the left-column app preview image and toggles the placeholder automatically.
    /// </summary>
    public void SetAppPreviewImage(Image? image)
    {
        picAppPreview.Image = image;
        bool hasImage = image is not null;
        picAppPreview.Visible = hasImage;
        pnlPlaceholderHost.Visible = !hasImage;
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
        lblResetSubtitle.Text = $"Enter the 6-digit code sent to {email} and create a new password.";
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

    private void pnlRightSide_Resize(object? sender, EventArgs e)
    {
        CenterActiveStepPanel();
    }

    private void CenterActiveStepPanel()
    {
        const int minTopPadding = 20;
        TableLayoutPanel activePanel = pnlStepEmail.Visible ? pnlStepEmail : pnlStepReset;

        int x = Math.Max(0, (pnlRightSide.ClientSize.Width - activePanel.Width) / 2);
        int y = Math.Max(minTopPadding, (pnlRightSide.ClientSize.Height - activePanel.Height) / 2);

        activePanel.Location = new Point(
            x + pnlRightSide.AutoScrollPosition.X,
            y + pnlRightSide.AutoScrollPosition.Y);
    }

    private void btnSendCode_Click(object? sender, EventArgs e)
    {
        string email = txtEmail.Text.Trim();
        if (string.IsNullOrWhiteSpace(email) || !IsValidEmailFormat(email))
        {
            lblEmailError.ForeColor = ErrorTextColor;
            lblEmailError.Text = "Please enter a valid email address.";
            lblEmailError.Visible = true;
            CenterActiveStepPanel();
            txtEmail.Focus();
            return;
        }

        // Plug in your backend/SMTP verification-code request here later.
        ShowResetStep(email);
    }

    private void btnResetPassword_Click(object? sender, EventArgs e)
    {
        string code = txtVerificationCode.Text.Trim();
        if (code.Length != VerificationCodeLength || !code.All(char.IsDigit))
        {
            ShowResetMessage($"Please enter the {VerificationCodeLength}-digit verification code.", isError: true);
            txtVerificationCode.Focus();
            return;
        }

        string newPassword = txtNewPassword.Text;
        if (string.IsNullOrWhiteSpace(newPassword) || newPassword.Length < MinimumPasswordLength)
        {
            ShowResetMessage($"New password must be at least {MinimumPasswordLength} characters.", isError: true);
            txtNewPassword.Focus();
            return;
        }

        if (!string.Equals(newPassword, txtConfirmPassword.Text, StringComparison.Ordinal))
        {
            ShowResetMessage("Passwords do not match.", isError: true);
            txtConfirmPassword.Focus();
            return;
        }

        lblResetError.Visible = false;
        lblResetError.Text = string.Empty;

        // Plug in your backend password-reset API call here later.
        ShowInfoDialog("Your password has been reset successfully! (Demo)", "Reset Password");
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
        // Plug in your resend verification-code request here later.
        ShowResetMessage("A new verification code has been sent (demo).", isError: false);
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
        lblResetError.ForeColor = isError ? ErrorTextColor : SuccessTextColor;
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

        MessageBox.Show(this, message, title, MessageBoxButtons.OK, MessageBoxIcon.Information);
    }

    private static bool IsValidEmailFormat(string email)
    {
        if (email.Contains(' '))
        {
            return false;
        }

        int atIndex = email.IndexOf('@');
        int lastDotIndex = email.LastIndexOf('.');
        return atIndex > 0
            && lastDotIndex > atIndex + 1
            && lastDotIndex < email.Length - 1;
    }

    private void DisposeManagedResources()
    {
        if (resourcesDisposed)
        {
            return;
        }

        resourcesDisposed = true;
        MaterialSkinManager.Instance.RemoveFormToManage(this);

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
        picPlaceholderIcon.Image = null;

        mailIcon?.Dispose();
        sendIcon?.Dispose();
        arrowLeftIcon?.Dispose();
        keyRoundIcon?.Dispose();
        lockIcon?.Dispose();
        eyeIcon?.Dispose();
        eyeOffIcon?.Dispose();
        shieldCheckIcon?.Dispose();
        placeholderIcon?.Dispose();

        titleFont?.Dispose();
        subtitleFont?.Dispose();
        placeholderFont?.Dispose();
        linkFont?.Dispose();
        linkBoldFont?.Dispose();
        errorFont?.Dispose();
    }
}
