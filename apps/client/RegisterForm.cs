using System.ComponentModel;

using MaterialSkin;
using MaterialSkin.Controls;

namespace client;

public partial class RegisterForm : MaterialForm
{
    private const int MinimumPasswordLength = 6;
    private const int EarliestBirthYear = 1920;

    private static readonly Color PreviewBackgroundColor = Color.FromArgb(241, 245, 249);
    private static readonly Color TitleTextColor = Color.FromArgb(26, 32, 44);
    private static readonly Color SectionLabelColor = Color.FromArgb(51, 65, 85);
    private static readonly Color MutedTextColor = Color.FromArgb(100, 116, 139);
    private static readonly Color PlaceholderIconColor = Color.FromArgb(148, 163, 184);
    private static readonly Color ErrorTextColor = Color.FromArgb(211, 47, 47);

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

    private Bitmap? mailIcon;
    private Bitmap? phoneIcon;
    private Bitmap? userIcon;
    private Bitmap? lockIcon;
    private Bitmap? eyeIcon;
    private Bitmap? eyeOffIcon;
    private Bitmap? calendarIcon;
    private Bitmap? userPlusIcon;
    private Bitmap? placeholderIcon;

    private Font? titleFont;
    private Font? subtitleFont;
    private Font? placeholderFont;
    private Font? sectionLabelFont;
    private Font? noticeFont;
    private Font? bodyFont;
    private Font? linkBoldFont;
    private Font? errorFont;

    private bool isPasswordVisible;
    private bool resourcesDisposed;

    public RegisterForm()
        : this(null)
    {
    }

    public RegisterForm(LoginForm? parentLoginForm)
    {
        loginForm = parentLoginForm;

        InitializeComponent();
        ConfigureMaterialTheme();
        ApplyCustomLayoutStyles();
        LoadSvgIcons();
        PopulateDropdowns();
        ConfigureTermsLinks();
        ConfigureAppPreviewPlaceholder();
        CenterRegisterCard();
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
        pnlRegisterCard.BackColor = Color.White;
        flpDobHeader.BackColor = Color.White;
        picDobIcon.BackColor = Color.White;
        tblDob.BackColor = Color.White;
        flpSignIn.BackColor = Color.White;

        lblTitle.BackColor = Color.White;
        lblSubtitle.BackColor = Color.White;
        lblDateOfBirth.BackColor = Color.White;
        lnkTermsNotice.BackColor = Color.White;
        lblError.BackColor = Color.White;
        lblHaveAccount.BackColor = Color.White;
        lnkSignIn.BackColor = Color.White;

        titleFont = new Font("Segoe UI Semibold", 22F, FontStyle.Bold);
        subtitleFont = new Font("Segoe UI", 10F, FontStyle.Regular);
        placeholderFont = new Font("Segoe UI", 10.5F, FontStyle.Regular);
        sectionLabelFont = new Font("Segoe UI Semibold", 9.5F, FontStyle.Bold);
        noticeFont = new Font("Segoe UI", 8.5F, FontStyle.Regular);
        bodyFont = new Font("Segoe UI", 9.5F, FontStyle.Regular);
        linkBoldFont = new Font("Segoe UI", 9.5F, FontStyle.Bold);
        errorFont = new Font("Segoe UI", 9F, FontStyle.Regular);

        lblTitle.Font = titleFont;
        lblTitle.ForeColor = TitleTextColor;

        lblSubtitle.Font = subtitleFont;
        lblSubtitle.ForeColor = MutedTextColor;

        lblAppPreviewPlaceholder.Font = placeholderFont;
        lblAppPreviewPlaceholder.ForeColor = MutedTextColor;

        lblDateOfBirth.Font = sectionLabelFont;
        lblDateOfBirth.ForeColor = SectionLabelColor;

        lnkTermsNotice.Font = noticeFont;
        lnkTermsNotice.ForeColor = MutedTextColor;

        lblHaveAccount.Font = bodyFont;
        lblHaveAccount.ForeColor = MutedTextColor;
        lnkSignIn.Font = linkBoldFont;

        lblError.Font = errorFont;
        lblError.ForeColor = ErrorTextColor;
    }

    private void LoadSvgIcons()
    {
        mailIcon = SvgIconHelper.LoadIcon("mail.svg", 24, MutedTextColor);
        phoneIcon = SvgIconHelper.LoadIcon("phone.svg", 24, MutedTextColor);
        userIcon = SvgIconHelper.LoadIcon("user.svg", 24, MutedTextColor);
        lockIcon = SvgIconHelper.LoadIcon("lock.svg", 24, MutedTextColor);
        eyeIcon = SvgIconHelper.LoadIcon("eye.svg", 24, MutedTextColor);
        eyeOffIcon = SvgIconHelper.LoadIcon("eye-off.svg", 24, MutedTextColor);
        calendarIcon = SvgIconHelper.LoadIcon("calendar.svg", 16, MutedTextColor);
        userPlusIcon = SvgIconHelper.LoadIcon("user-plus.svg", 20, Color.White);
        placeholderIcon = SvgIconHelper.LoadIcon("image.svg", 48, PlaceholderIconColor);

        txtEmail.LeadingIcon = mailIcon;
        txtPhone.LeadingIcon = phoneIcon;
        txtUsername.LeadingIcon = userIcon;
        txtPassword.LeadingIcon = lockIcon;
        txtPassword.TrailingIcon = eyeIcon;
        picDobIcon.Image = calendarIcon;
        btnCreateAccount.Icon = userPlusIcon;
        picPlaceholderIcon.Image = placeholderIcon;
    }

    private void PopulateDropdowns()
    {
        cmbGender.Items.Clear();
        cmbGender.Items.AddRange(["Nam", "Nữ", "Khác", "Không muốn tiết lộ"]);
        cmbGender.SelectedIndex = -1;

        cmbDay.Items.Clear();
        for (int day = 1; day <= 31; day++)
        {
            cmbDay.Items.Add(day.ToString());
        }

        cmbDay.SelectedIndex = -1;

        cmbMonth.Items.Clear();
        cmbMonth.Items.AddRange(VietnameseMonthNames);
        cmbMonth.SelectedIndex = -1;

        cmbYear.Items.Clear();
        for (int year = DateTime.Today.Year; year >= EarliestBirthYear; year--)
        {
            cmbYear.Items.Add(year.ToString());
        }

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

    public void TogglePasswordVisibility()
    {
        isPasswordVisible = !isPasswordVisible;
        txtPassword.UseSystemPasswordChar = !isPasswordVisible;
        txtPassword.TrailingIcon = isPasswordVisible ? eyeOffIcon : eyeIcon;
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

    private void pnlRightSide_Resize(object? sender, EventArgs e)
    {
        CenterRegisterCard();
    }

    private void CenterRegisterCard()
    {
        const int minTopPadding = 20;

        int x = Math.Max(0, (pnlRightSide.ClientSize.Width - pnlRegisterCard.Width) / 2);
        int y = Math.Max(minTopPadding, (pnlRightSide.ClientSize.Height - pnlRegisterCard.Height) / 2);

        pnlRegisterCard.Location = new Point(
            x + pnlRightSide.AutoScrollPosition.X,
            y + pnlRightSide.AutoScrollPosition.Y);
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

    private void btnCreateAccount_Click(object? sender, EventArgs e)
    {
        if (!TryValidateInputs(out string errorMessage, out Control? invalidControl))
        {
            ShowErrorMessage(errorMessage);
            invalidControl?.Focus();
            return;
        }

        lblError.Visible = false;
        lblError.Text = string.Empty;
        CenterRegisterCard();

        // Replace this demo dialog with your real registration API call later.
        ShowInfoDialog($"Tạo tài khoản thành công cho {txtUsername.Text.Trim()}! (Bản thử nghiệm)", "Tạo tài khoản");
    }

    private bool TryValidateInputs(out string errorMessage, out Control? invalidControl)
    {
        string email = txtEmail.Text.Trim();
        if (string.IsNullOrWhiteSpace(email) || !IsValidEmailFormat(email))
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

        string phone = txtPhone.Text.Trim();
        if (string.IsNullOrWhiteSpace(phone) || !IsValidPhoneNumber(phone))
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
        if (string.IsNullOrWhiteSpace(password) || password.Length < MinimumPasswordLength)
        {
            errorMessage = $"Mật khẩu phải có ít nhất {MinimumPasswordLength} ký tự.";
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

        errorMessage = string.Empty;
        invalidControl = null;
        return true;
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

    private static bool IsValidPhoneNumber(string phone)
    {
        int digitCount = 0;

        for (int i = 0; i < phone.Length; i++)
        {
            char c = phone[i];
            if (char.IsDigit(c))
            {
                digitCount++;
            }
            else if (c is not (' ' or '-' or '(' or ')' or '+') || (c == '+' && i > 0))
            {
                return false;
            }
        }

        return digitCount is >= 7 and <= 15;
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

        MessageBox.Show(this, message, title, MessageBoxButtons.OK, MessageBoxIcon.Information);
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
        txtPhone.LeadingIcon = null;
        txtUsername.LeadingIcon = null;
        txtPassword.LeadingIcon = null;
        txtPassword.TrailingIcon = null;
        picDobIcon.Image = null;
        btnCreateAccount.Icon = null;
        picPlaceholderIcon.Image = null;

        mailIcon?.Dispose();
        phoneIcon?.Dispose();
        userIcon?.Dispose();
        lockIcon?.Dispose();
        eyeIcon?.Dispose();
        eyeOffIcon?.Dispose();
        calendarIcon?.Dispose();
        userPlusIcon?.Dispose();
        placeholderIcon?.Dispose();

        titleFont?.Dispose();
        subtitleFont?.Dispose();
        placeholderFont?.Dispose();
        sectionLabelFont?.Dispose();
        noticeFont?.Dispose();
        bodyFont?.Dispose();
        linkBoldFont?.Dispose();
        errorFont?.Dispose();
    }
}
