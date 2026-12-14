using client.Application.Ports;
using client.Application.Session;
using client.Auth.AgeVerification;
using client.Auth.PasswordRecovery;
using client.Auth.Register;
using client.Components.Buttons;
using client.Components.Layouts;
using client.Core;
using client.Core.Theme;
using client.Infrastructure.Http;
using client.Main;

namespace client.Auth.Login;

public partial class LoginForm : HermesForm
{
    private readonly ISessionService? sessionService;
    private readonly IHermesApi? api;
    private readonly IRealtimeClient? realtime;

    private Bitmap? mailIcon;
    private Bitmap? lockIcon;
    private Bitmap? eyeIcon;
    private Bitmap? eyeOffIcon;
    private Bitmap? loginIcon;

    private bool isPasswordVisible;
    private bool resourcesDisposed;
    private bool restorationAttempted;

    public LoginForm()
        : this(null, null, null)
    {
    }

    public LoginForm(
        ISessionService? sessionService,
        IHermesApi? api,
        IRealtimeClient? realtime = null)
    {
        this.sessionService = sessionService;
        this.api = api;
        this.realtime = realtime;

        InitializeComponent();
        ApplyMaterialTheme(isDateMode: false);
        ApplyCustomLayoutStyles();
        LoadSvgIcons();
        authPreviewPane.SetPreviewImage(null);
    }

    internal MainForm? ActiveMainForm { get; private set; }

    protected override async void OnShown(EventArgs e)
    {
        base.OnShown(e);

        if (restorationAttempted || sessionService is null || !sessionService.HasSavedSession || IsDisposed)
        {
            return;
        }

        restorationAttempted = true;
        SetRestoring(true);
        ShowStatusMessage("Đang khôi phục phiên đăng nhập...", isError: false);

        try
        {
            HermesSession? restored = await sessionService.TryRestoreSessionAsync(CancellationToken.None);

            if (IsDisposed)
            {
                return;
            }

            if (restored is not null)
            {
                OpenMainForm(restored);
                return;
            }

            ShowStatusMessage(
                "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
                isError: true);
        }
        catch (HermesApiException error)
        {
            if (!IsDisposed)
            {
                ShowStatusMessage(error.Message, isError: true);
            }
        }
        catch (HttpRequestException)
        {
            if (!IsDisposed)
            {
                ShowStatusMessage(
                    "Không thể kết nối máy chủ Hermes. Vui lòng đăng nhập lại.",
                    isError: true);
            }
        }
        catch (TaskCanceledException)
        {
            if (!IsDisposed)
            {
                ShowStatusMessage(
                    "Máy chủ phản hồi quá lâu. Vui lòng đăng nhập lại.",
                    isError: true);
            }
        }
        finally
        {
            if (!IsDisposed)
            {
                SetRestoring(false);
            }
        }
    }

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
        return ShowMainForm(new MainForm(this, userIdentifier));
    }

    public MainForm OpenMainForm(HermesSession session)
    {
        return ShowMainForm(new MainForm(this, session, sessionService, api, realtime));
    }

    private MainForm ShowMainForm(MainForm mainForm)
    {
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
        var forgotPasswordForm = new ForgotPasswordForm(this, sessionService);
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
        var registerForm = new RegisterForm(this, sessionService);
        WindowPlacement.CopyBoundsTo(this, registerForm);

        registerForm.FormClosed += (_, _) =>
        {
            // Exit the application cleanly if the user closed RegisterForm instead of returning to Sign In.
            if (!registerForm.IsReturningToLogin && !registerForm.IsOpeningMainForm && !IsDisposed)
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

    private async void btnLogin_Click(object? sender, EventArgs e)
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

        if (sessionService is null)
        {
            ShowStatusMessage(
                "Máy chủ Hermes chưa được cấu hình. Vui lòng kiểm tra HERMES_API_URL.",
                isError: true);
            return;
        }

        lblError.Visible = false;
        lblError.Text = string.Empty;
        btnLogin.Enabled = false;

        try
        {
            AuthResult result = await sessionService.SignInAsync(
                email,
                password,
                CancellationToken.None);

            if (result.Status == AuthStatus.NeedsAgeVerification)
            {
                using var ageDialog = new AgeVerificationForm(sessionService);

                if (ageDialog.ShowDialog(this) != DialogResult.OK || ageDialog.Session is null)
                {
                    return;
                }

                result = new AuthResult(AuthStatus.Ready, result.User, ageDialog.Session);
            }

            if (result.Session is null)
            {
                ShowStatusMessage("Không thể tải phiên đăng nhập. Vui lòng thử lại.", isError: true);
                return;
            }

            OpenMainForm(result.Session);
        }
        catch (HermesApiException error)
        {
            ShowStatusMessage(error.Message, isError: true);
        }
        catch (HttpRequestException)
        {
            ShowStatusMessage("Không thể kết nối máy chủ Hermes. Vui lòng thử lại.", isError: true);
        }
        catch (TaskCanceledException)
        {
            ShowStatusMessage("Máy chủ phản hồi quá lâu. Vui lòng thử lại.", isError: true);
        }
        finally
        {
            btnLogin.Enabled = true;
        }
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

    private void SetRestoring(bool restoring)
    {
        txtEmail.Enabled = !restoring;
        txtPassword.Enabled = !restoring;
        chkRememberMe.Enabled = !restoring;
        btnLogin.Enabled = !restoring;
        lnkForgotPassword.Enabled = !restoring;
        lnkSignUp.Enabled = !restoring;
        UseWaitCursor = restoring;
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
