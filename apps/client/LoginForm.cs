using MaterialSkin;
using MaterialSkin.Controls;

namespace client;

public partial class LoginForm : MaterialForm
{
    private static readonly Color PreviewBackgroundColor = Color.FromArgb(241, 245, 249);
    private static readonly Color TitleTextColor = Color.FromArgb(26, 32, 44);
    private static readonly Color MutedTextColor = Color.FromArgb(100, 116, 139);
    private static readonly Color PlaceholderIconColor = Color.FromArgb(148, 163, 184);
    private static readonly Color ErrorTextColor = Color.FromArgb(211, 47, 47);
    private static readonly Color SuccessTextColor = Color.FromArgb(46, 125, 50);

    private Bitmap? mailIcon;
    private Bitmap? lockIcon;
    private Bitmap? eyeIcon;
    private Bitmap? eyeOffIcon;
    private Bitmap? loginIcon;
    private Bitmap? placeholderIcon;

    private Font? titleFont;
    private Font? subtitleFont;
    private Font? placeholderFont;
    private Font? bodyFont;
    private Font? linkBoldFont;
    private Font? errorFont;

    private bool isPasswordVisible;
    private bool resourcesDisposed;

    public LoginForm()
    {
        InitializeComponent();
        ConfigureMaterialTheme();
        ApplyCustomLayoutStyles();
        LoadSvgIcons();
        ConfigureAppPreviewPlaceholder();
    }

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
        pnlLoginCard.BackColor = Color.White;
        tblOptions.BackColor = Color.White;
        flpSignUp.BackColor = Color.White;
        lblTitle.BackColor = Color.White;
        lblSubtitle.BackColor = Color.White;
        lblError.BackColor = Color.White;
        lblNoAccount.BackColor = Color.White;
        lnkForgotPassword.BackColor = Color.White;
        lnkSignUp.BackColor = Color.White;

        titleFont ??= new Font("Segoe UI Semibold", 22F, FontStyle.Bold);
        subtitleFont ??= new Font("Segoe UI", 10F, FontStyle.Regular);
        placeholderFont ??= new Font("Segoe UI", 10.5F, FontStyle.Regular);
        bodyFont ??= new Font("Segoe UI", 9.5F, FontStyle.Regular);
        linkBoldFont ??= new Font("Segoe UI", 9.5F, FontStyle.Bold);
        errorFont ??= new Font("Segoe UI", 9F, FontStyle.Regular);

        lblTitle.Font = titleFont;
        lblTitle.ForeColor = TitleTextColor;

        lblSubtitle.Font = subtitleFont;
        lblSubtitle.ForeColor = MutedTextColor;

        lblAppPreviewPlaceholder.Font = placeholderFont;
        lblAppPreviewPlaceholder.ForeColor = MutedTextColor;

        lblNoAccount.Font = bodyFont;
        lblNoAccount.ForeColor = MutedTextColor;

        lnkForgotPassword.Font = bodyFont;
        lnkSignUp.Font = linkBoldFont;

        lblError.Font = errorFont;
        lblError.ForeColor = ErrorTextColor;
    }

    private void LoadSvgIcons()
    {
        mailIcon = SvgIconHelper.LoadIcon("mail.svg", 24, MutedTextColor);
        lockIcon = SvgIconHelper.LoadIcon("lock.svg", 24, MutedTextColor);
        eyeIcon = SvgIconHelper.LoadIcon("eye.svg", 24, MutedTextColor);
        eyeOffIcon = SvgIconHelper.LoadIcon("eye-off.svg", 24, MutedTextColor);
        loginIcon = SvgIconHelper.LoadIcon("log-in.svg", 20, Color.White);
        placeholderIcon = SvgIconHelper.LoadIcon("image.svg", 48, PlaceholderIconColor);

        txtEmail.LeadingIcon = mailIcon;
        txtPassword.LeadingIcon = lockIcon;
        txtPassword.TrailingIcon = eyeIcon;
        btnLogin.Icon = loginIcon;
        picPlaceholderIcon.Image = placeholderIcon;
    }

    private void ConfigureAppPreviewPlaceholder()
    {
        // Developer placeholder: drop in your app screenshot or illustration here later.
        // Example:
        // SetAppPreviewImage(Image.FromFile(Path.Combine(AppContext.BaseDirectory, "Assets", "app-preview.png")));
        SetAppPreviewImage(null);
    }

    internal MainForm? ActiveMainForm { get; private set; }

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

    public void TogglePasswordVisibility()
    {
        isPasswordVisible = !isPasswordVisible;
        txtPassword.UseSystemPasswordChar = !isPasswordVisible;
        txtPassword.TrailingIcon = isPasswordVisible ? eyeOffIcon : eyeIcon;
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

        // Replace this demo navigation with your real authentication request later.
        lblError.Visible = false;
        lblError.Text = string.Empty;
        OpenMainForm(email);
    }

    public MainForm OpenMainForm(string userIdentifier)
    {
        var mainForm = new MainForm(this, userIdentifier);
        CopyWindowBoundsTo(mainForm);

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

    private void txtInput_TextChanged(object? sender, EventArgs e)
    {
        if (lblError.Visible)
        {
            lblError.Visible = false;
            lblError.Text = string.Empty;
        }
    }

    public ForgotPasswordForm OpenForgotPasswordForm()
    {
        var forgotPasswordForm = new ForgotPasswordForm(this);
        CopyWindowBoundsTo(forgotPasswordForm);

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

    private void lnkForgotPassword_LinkClicked(object? sender, LinkLabelLinkClickedEventArgs e)
    {
        OpenForgotPasswordForm();
    }

    public RegisterForm OpenRegisterForm()
    {
        var registerForm = new RegisterForm(this);
        CopyWindowBoundsTo(registerForm);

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
        ApplyCustomLayoutStyles();
        StartPosition = FormStartPosition.Manual;
        if (sourceForm.WindowState == FormWindowState.Maximized)
        {
            WindowState = FormWindowState.Maximized;
            return;
        }

        WindowState = FormWindowState.Normal;
        Bounds = sourceForm.Bounds;
    }

    private void CopyWindowBoundsTo(Form targetForm)
    {
        targetForm.StartPosition = FormStartPosition.Manual;
        if (WindowState == FormWindowState.Maximized)
        {
            targetForm.WindowState = FormWindowState.Maximized;
            return;
        }

        targetForm.WindowState = FormWindowState.Normal;
        targetForm.Location = Location;
        targetForm.Size = new Size(
            Math.Max(Width, targetForm.MinimumSize.Width),
            Math.Max(Height, targetForm.MinimumSize.Height));
    }

    private void lnkSignUp_LinkClicked(object? sender, LinkLabelLinkClickedEventArgs e)
    {
        OpenRegisterForm();
    }

    private void ShowStatusMessage(string message, bool isError)
    {
        lblError.ForeColor = isError ? ErrorTextColor : SuccessTextColor;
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
        MaterialSkinManager.Instance.RemoveFormToManage(this);

        // Detach icons from controls before disposing bitmaps because MaterialSkin.2 keeps ThemeChanged listeners.
        txtEmail.LeadingIcon = null;
        txtPassword.LeadingIcon = null;
        txtPassword.TrailingIcon = null;
        btnLogin.Icon = null;
        picPlaceholderIcon.Image = null;

        mailIcon?.Dispose();
        lockIcon?.Dispose();
        eyeIcon?.Dispose();
        eyeOffIcon?.Dispose();
        loginIcon?.Dispose();
        placeholderIcon?.Dispose();

        titleFont?.Dispose();
        subtitleFont?.Dispose();
        placeholderFont?.Dispose();
        bodyFont?.Dispose();
        linkBoldFont?.Dispose();
        errorFont?.Dispose();
    }
}
