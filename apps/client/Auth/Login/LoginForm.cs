using client.Auth.PasswordRecovery;
using client.Auth.Register;
using client.Core;
using client.Core.Theme;
using client.Core.Ui;
using client.Main;

namespace client.Auth.Login;

public partial class LoginForm : HermesForm
{
    private Bitmap? mailIcon;
    private Bitmap? lockIcon;
    private Bitmap? eyeIcon;
    private Bitmap? eyeOffIcon;
    private Bitmap? loginIcon;

    private bool isPasswordVisible;
    private bool resourcesDisposed;

    public LoginForm()
    {
        InitializeComponent();
        ApplyMaterialTheme(isDateMode: false);
        ApplyCustomLayoutStyles();
        LoadSvgIcons();
        authPreviewPane.SetPreviewImage(null);
    }

    internal MainForm? ActiveMainForm { get; private set; }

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

    public MainForm OpenMainForm(string userIdentifier)
    {
        var mainForm = new MainForm(this, userIdentifier);
        WindowPlacement.CopyBoundsTo(this, mainForm);

        mainForm.FormClosed += (_, _) =>
        {
            ActiveMainForm = null;

            // Exit the application cleanly if the user closed MainForm instead of signing out.
            if (!mainForm.IsSigningOut && !IsDisposed)
            {
                Close();
            }
        };

        ActiveMainForm = mainForm;
        mainForm.Show();
        Hide();
        return mainForm;
    }

    public ForgotPasswordForm OpenForgotPasswordForm()
    {
        var forgotPasswordForm = new ForgotPasswordForm(this);
        WindowPlacement.CopyBoundsTo(this, forgotPasswordForm);

        forgotPasswordForm.FormClosed += (_, _) =>
        {
            // Exit the application cleanly if the user closed ForgotPasswordForm instead of returning to Sign In.
            if (!forgotPasswordForm.IsReturningToLogin && !IsDisposed)
            {
                Close();
            }
        };

        forgotPasswordForm.Show();
        Hide();
        return forgotPasswordForm;
    }

    public RegisterForm OpenRegisterForm()
    {
        var registerForm = new RegisterForm(this);
        WindowPlacement.CopyBoundsTo(this, registerForm);

        registerForm.FormClosed += (_, _) =>
        {
            // Exit the application cleanly if the user closed RegisterForm instead of returning to Sign In.
            if (!registerForm.IsReturningToLogin && !IsDisposed)
            {
                Close();
            }
        };

        registerForm.Show();
        Hide();
        return registerForm;
    }

    internal void RestoreWindowFrom(Form sourceForm)
    {
        ApplyMaterialTheme(isDateMode: false);
        ApplyCustomLayoutStyles();
        WindowPlacement.RestoreFrom(this, sourceForm);
    }

    private void ApplyCustomLayoutStyles()
    {
        // Re-apply explicit surface colors and typography after MaterialSkinManager themes the form.
        authPreviewPane.ApplyPalette();
        BackColor = AppPalette.Workspace;
        tblMain.BackColor = AppPalette.Workspace;

        pnlRightSide.BackColor = AppPalette.Workspace;
        CardSurface.Apply(pnlLoginCard);
        CardSurface.AttachShadow(pnlRightSide, pnlLoginCard);
        ButtonSurface.ApplyPrimary(btnLogin, Fonts.Button);
        tblOptions.BackColor = AppPalette.Surface;
        flpSignUp.BackColor = AppPalette.Surface;
        lblTitle.BackColor = AppPalette.Surface;
        lblSubtitle.BackColor = AppPalette.Surface;
        lblError.BackColor = AppPalette.Surface;
        lblNoAccount.BackColor = AppPalette.Surface;
        lnkForgotPassword.BackColor = AppPalette.Surface;
        lnkSignUp.BackColor = AppPalette.Surface;

        lblTitle.Font = Fonts.Title;
        lblTitle.ForeColor = AppPalette.TextPrimary;

        lblSubtitle.Font = Fonts.Subtitle;
        lblSubtitle.ForeColor = AppPalette.TextMuted;

        lblNoAccount.Font = Fonts.Body;
        lblNoAccount.ForeColor = AppPalette.TextMuted;

        lnkForgotPassword.Font = Fonts.Body;
        lnkSignUp.Font = Fonts.LinkStrong;
        lnkForgotPassword.LinkColor = AppPalette.Primary;
        lnkSignUp.LinkColor = AppPalette.Primary;
        lnkForgotPassword.ActiveLinkColor = AppPalette.PrimaryDark;
        lnkSignUp.ActiveLinkColor = AppPalette.PrimaryDark;

        lblError.Font = Fonts.Caption;
        lblError.ForeColor = AppPalette.Danger;

        ControlLayout.KeepRoundedCorners(txtEmail, 10);
        ControlLayout.KeepRoundedCorners(txtPassword, 10);
    }

    private void LoadSvgIcons()
    {
        mailIcon = SvgIconHelper.LoadIcon("mail.svg", 24, AppPalette.TextMuted);
        lockIcon = SvgIconHelper.LoadIcon("lock.svg", 24, AppPalette.TextMuted);
        eyeIcon = SvgIconHelper.LoadIcon("eye.svg", 24, AppPalette.TextMuted);
        eyeOffIcon = SvgIconHelper.LoadIcon("eye-off.svg", 24, AppPalette.TextMuted);
        loginIcon = SvgIconHelper.LoadIcon("log-in.svg", 24, AppPalette.TextInverse);

        txtEmail.LeadingIcon = mailIcon;
        txtPassword.LeadingIcon = lockIcon;
        txtPassword.TrailingIcon = eyeIcon;
        btnLogin.Icon = loginIcon;
    }

    private void txtPassword_TrailingIconClick(object? sender, EventArgs e)
    {
        TogglePasswordVisibility();
    }

    private void btnLogin_Click(object? sender, EventArgs e)
    {
        string email = txtEmail.Text.Trim();
        string password = txtPassword.Text;

        if (string.IsNullOrWhiteSpace(email))
        {
            ShowStatusMessage("Vui lòng nhập email hoặc tên đăng nhập.", isError: true);
            txtEmail.Focus();
            return;
        }

        if (string.IsNullOrWhiteSpace(password))
        {
            ShowStatusMessage("Vui lòng nhập mật khẩu.", isError: true);
            txtPassword.Focus();
            return;
        }

        // Replace this demo navigation with the real authentication request later.
        lblError.Visible = false;
        lblError.Text = string.Empty;
        OpenMainForm(email);
    }

    private void txtInput_TextChanged(object? sender, EventArgs e)
    {
        if (lblError.Visible)
        {
            lblError.Visible = false;
            lblError.Text = string.Empty;
        }
    }

    private void lnkForgotPassword_LinkClicked(object? sender, LinkLabelLinkClickedEventArgs e)
    {
        OpenForgotPasswordForm();
    }

    private void lnkSignUp_LinkClicked(object? sender, LinkLabelLinkClickedEventArgs e)
    {
        OpenRegisterForm();
    }

    private void ShowStatusMessage(string message, bool isError)
    {
        lblError.ForeColor = isError ? AppPalette.Danger : AppPalette.Success;
        lblError.Text = message;
        lblError.Visible = true;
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
        txtPassword.LeadingIcon = null;
        txtPassword.TrailingIcon = null;
        btnLogin.Icon = null;

        mailIcon?.Dispose();
        lockIcon?.Dispose();
        eyeIcon?.Dispose();
        eyeOffIcon?.Dispose();
        loginIcon?.Dispose();
    }
}
