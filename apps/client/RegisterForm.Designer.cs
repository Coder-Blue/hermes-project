using System.ComponentModel;

using MaterialSkin.Controls;

namespace client;

partial class RegisterForm
{
    private IContainer components = null;

    private TableLayoutPanel tblMain;
    private Panel pnlAppPreview;
    private PictureBox picAppPreview;
    private TableLayoutPanel pnlPlaceholderHost;
    private TableLayoutPanel pnlPlaceholderInfo;
    private PictureBox picPlaceholderIcon;
    private Label lblAppPreviewPlaceholder;
    private Panel pnlRightSide;
    private TableLayoutPanel pnlRegisterCard;
    private Label lblTitle;
    private Label lblSubtitle;
    private MaterialTextBox2 txtEmail;
    private MaterialComboBox cmbGender;
    private MaterialTextBox2 txtPhone;
    private MaterialTextBox2 txtUsername;
    private MaterialTextBox2 txtPassword;
    private FlowLayoutPanel flpDobHeader;
    private PictureBox picDobIcon;
    private Label lblDateOfBirth;
    private TableLayoutPanel tblDob;
    private MaterialComboBox cmbDay;
    private MaterialComboBox cmbMonth;
    private MaterialComboBox cmbYear;
    private LinkLabel lnkTermsNotice;
    private Label lblError;
    private MaterialButton btnCreateAccount;
    private FlowLayoutPanel flpSignIn;
    private Label lblHaveAccount;
    private LinkLabel lnkSignIn;

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            DisposeManagedResources();
            if (components != null)
            {
                components.Dispose();
            }
        }

        base.Dispose(disposing);
    }

    private void InitializeComponent()
    {
        components = new Container();
        tblMain = new TableLayoutPanel();
        pnlAppPreview = new Panel();
        pnlPlaceholderHost = new TableLayoutPanel();
        pnlPlaceholderInfo = new TableLayoutPanel();
        picPlaceholderIcon = new PictureBox();
        lblAppPreviewPlaceholder = new Label();
        picAppPreview = new PictureBox();
        pnlRightSide = new Panel();
        pnlRegisterCard = new TableLayoutPanel();
        lblTitle = new Label();
        lblSubtitle = new Label();
        txtEmail = new MaterialTextBox2();
        cmbGender = new MaterialComboBox();
        txtPhone = new MaterialTextBox2();
        txtUsername = new MaterialTextBox2();
        txtPassword = new MaterialTextBox2();
        flpDobHeader = new FlowLayoutPanel();
        picDobIcon = new PictureBox();
        lblDateOfBirth = new Label();
        tblDob = new TableLayoutPanel();
        cmbDay = new MaterialComboBox();
        cmbMonth = new MaterialComboBox();
        cmbYear = new MaterialComboBox();
        lnkTermsNotice = new LinkLabel();
        lblError = new Label();
        btnCreateAccount = new MaterialButton();
        flpSignIn = new FlowLayoutPanel();
        lblHaveAccount = new Label();
        lnkSignIn = new LinkLabel();

        tblMain.SuspendLayout();
        pnlAppPreview.SuspendLayout();
        pnlPlaceholderHost.SuspendLayout();
        pnlPlaceholderInfo.SuspendLayout();
        ((ISupportInitialize)picPlaceholderIcon).BeginInit();
        ((ISupportInitialize)picAppPreview).BeginInit();
        pnlRightSide.SuspendLayout();
        pnlRegisterCard.SuspendLayout();
        flpDobHeader.SuspendLayout();
        ((ISupportInitialize)picDobIcon).BeginInit();
        tblDob.SuspendLayout();
        flpSignIn.SuspendLayout();
        SuspendLayout();

        // tblMain (50% Left App Preview / 50% Right Registration Form)
        tblMain.ColumnCount = 2;
        tblMain.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50F));
        tblMain.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50F));
        tblMain.Controls.Add(pnlAppPreview, 0, 0);
        tblMain.Controls.Add(pnlRightSide, 1, 0);
        tblMain.Dock = DockStyle.Fill;
        tblMain.Location = new Point(3, 64);
        tblMain.Margin = new Padding(0);
        tblMain.Name = "tblMain";
        tblMain.RowCount = 1;
        tblMain.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
        tblMain.Size = new Size(1074, 653);
        tblMain.TabIndex = 0;

        // pnlAppPreview (Left column image placeholder container)
        pnlAppPreview.BackColor = Color.FromArgb(241, 245, 249);
        pnlAppPreview.Controls.Add(picAppPreview);
        pnlAppPreview.Controls.Add(pnlPlaceholderHost);
        pnlAppPreview.Dock = DockStyle.Fill;
        pnlAppPreview.Margin = new Padding(0);
        pnlAppPreview.Name = "pnlAppPreview";
        pnlAppPreview.Padding = new Padding(24);
        pnlAppPreview.TabIndex = 0;

        // picAppPreview (Docked PictureBox ready for an app screenshot or illustration)
        picAppPreview.BackColor = Color.Transparent;
        picAppPreview.Dock = DockStyle.Fill;
        picAppPreview.Margin = new Padding(0);
        picAppPreview.Name = "picAppPreview";
        picAppPreview.SizeMode = PictureBoxSizeMode.Zoom;
        picAppPreview.TabIndex = 0;
        picAppPreview.TabStop = false;
        picAppPreview.Visible = false;

        // pnlPlaceholderHost (1x1 centering container shown while picAppPreview.Image is empty)
        pnlPlaceholderHost.BackColor = Color.FromArgb(241, 245, 249);
        pnlPlaceholderHost.ColumnCount = 1;
        pnlPlaceholderHost.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
        pnlPlaceholderHost.Controls.Add(pnlPlaceholderInfo, 0, 0);
        pnlPlaceholderHost.Dock = DockStyle.Fill;
        pnlPlaceholderHost.Margin = new Padding(0);
        pnlPlaceholderHost.Name = "pnlPlaceholderHost";
        pnlPlaceholderHost.RowCount = 1;
        pnlPlaceholderHost.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
        pnlPlaceholderHost.TabIndex = 1;

        // pnlPlaceholderInfo
        pnlPlaceholderInfo.Anchor = AnchorStyles.None;
        pnlPlaceholderInfo.AutoSize = true;
        pnlPlaceholderInfo.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        pnlPlaceholderInfo.BackColor = Color.Transparent;
        pnlPlaceholderInfo.ColumnCount = 1;
        pnlPlaceholderInfo.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
        pnlPlaceholderInfo.Controls.Add(picPlaceholderIcon, 0, 0);
        pnlPlaceholderInfo.Controls.Add(lblAppPreviewPlaceholder, 0, 1);
        pnlPlaceholderInfo.Margin = new Padding(0);
        pnlPlaceholderInfo.Name = "pnlPlaceholderInfo";
        pnlPlaceholderInfo.RowCount = 2;
        pnlPlaceholderInfo.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlPlaceholderInfo.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlPlaceholderInfo.TabIndex = 0;

        // picPlaceholderIcon
        picPlaceholderIcon.Anchor = AnchorStyles.None;
        picPlaceholderIcon.BackColor = Color.Transparent;
        picPlaceholderIcon.Margin = new Padding(0, 0, 0, 12);
        picPlaceholderIcon.Name = "picPlaceholderIcon";
        picPlaceholderIcon.Size = new Size(48, 48);
        picPlaceholderIcon.SizeMode = PictureBoxSizeMode.CenterImage;
        picPlaceholderIcon.TabIndex = 0;
        picPlaceholderIcon.TabStop = false;

        // lblAppPreviewPlaceholder
        lblAppPreviewPlaceholder.Anchor = AnchorStyles.None;
        lblAppPreviewPlaceholder.AutoSize = true;
        lblAppPreviewPlaceholder.BackColor = Color.Transparent;
        lblAppPreviewPlaceholder.Font = new Font("Segoe UI", 10.5F, FontStyle.Regular);
        lblAppPreviewPlaceholder.ForeColor = Color.FromArgb(100, 116, 139);
        lblAppPreviewPlaceholder.Margin = new Padding(6, 0, 6, 0);
        lblAppPreviewPlaceholder.Name = "lblAppPreviewPlaceholder";
        lblAppPreviewPlaceholder.Text = "Khung xem trước ứng dụng";
        lblAppPreviewPlaceholder.TextAlign = ContentAlignment.MiddleCenter;

        // pnlRightSide (Scrollable container that keeps pnlRegisterCard centered)
        pnlRightSide.AutoScroll = true;
        pnlRightSide.AutoScrollMargin = new Size(0, 24);
        pnlRightSide.BackColor = Color.White;
        pnlRightSide.Controls.Add(pnlRegisterCard);
        pnlRightSide.Dock = DockStyle.Fill;
        pnlRightSide.Margin = new Padding(0);
        pnlRightSide.Name = "pnlRightSide";
        pnlRightSide.TabIndex = 1;
        pnlRightSide.Resize += pnlRightSide_Resize;

        // pnlRegisterCard (Fixed-width registration form container)
        pnlRegisterCard.AutoSize = true;
        pnlRegisterCard.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        pnlRegisterCard.BackColor = Color.White;
        pnlRegisterCard.ColumnCount = 1;
        pnlRegisterCard.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 380F));
        pnlRegisterCard.Controls.Add(lblTitle, 0, 0);
        pnlRegisterCard.Controls.Add(lblSubtitle, 0, 1);
        pnlRegisterCard.Controls.Add(txtEmail, 0, 2);
        pnlRegisterCard.Controls.Add(cmbGender, 0, 3);
        pnlRegisterCard.Controls.Add(txtPhone, 0, 4);
        pnlRegisterCard.Controls.Add(txtUsername, 0, 5);
        pnlRegisterCard.Controls.Add(txtPassword, 0, 6);
        pnlRegisterCard.Controls.Add(flpDobHeader, 0, 7);
        pnlRegisterCard.Controls.Add(tblDob, 0, 8);
        pnlRegisterCard.Controls.Add(lnkTermsNotice, 0, 9);
        pnlRegisterCard.Controls.Add(lblError, 0, 10);
        pnlRegisterCard.Controls.Add(btnCreateAccount, 0, 11);
        pnlRegisterCard.Controls.Add(flpSignIn, 0, 12);
        pnlRegisterCard.Location = new Point(68, 24);
        pnlRegisterCard.Margin = new Padding(0);
        pnlRegisterCard.Name = "pnlRegisterCard";
        pnlRegisterCard.RowCount = 13;
        pnlRegisterCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlRegisterCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlRegisterCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlRegisterCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlRegisterCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlRegisterCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlRegisterCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlRegisterCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlRegisterCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlRegisterCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlRegisterCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlRegisterCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlRegisterCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlRegisterCard.TabIndex = 0;

        // lblTitle
        lblTitle.AutoSize = true;
        lblTitle.Dock = DockStyle.Fill;
        lblTitle.Font = new Font("Segoe UI Semibold", 22F, FontStyle.Bold);
        lblTitle.ForeColor = Color.FromArgb(26, 32, 44);
        lblTitle.Margin = new Padding(0, 0, 0, 4);
        lblTitle.Name = "lblTitle";
        lblTitle.TabIndex = 0;
        lblTitle.Text = "Tạo tài khoản";

        // lblSubtitle
        lblSubtitle.AutoSize = true;
        lblSubtitle.Dock = DockStyle.Fill;
        lblSubtitle.Font = new Font("Segoe UI", 10F, FontStyle.Regular);
        lblSubtitle.ForeColor = Color.FromArgb(100, 116, 139);
        lblSubtitle.Margin = new Padding(0, 0, 0, 18);
        lblSubtitle.Name = "lblSubtitle";
        lblSubtitle.TabIndex = 1;
        lblSubtitle.Text = "Tham gia Hermes bằng cách điền thông tin bên dưới";

        // txtEmail
        txtEmail.Dock = DockStyle.Fill;
        txtEmail.Font = new Font("Segoe UI", 10.5F, FontStyle.Regular);
        txtEmail.Hint = "Email *";
        txtEmail.Margin = new Padding(0, 0, 0, 12);
        txtEmail.Name = "txtEmail";
        txtEmail.Size = new Size(380, 48);
        txtEmail.TabIndex = 2;
        txtEmail.TextChanged += InputControl_Changed;

        // cmbGender (Required)
        cmbGender.Dock = DockStyle.Fill;
        cmbGender.DropDownStyle = ComboBoxStyle.DropDownList;
        cmbGender.Hint = "Giới tính *";
        cmbGender.Margin = new Padding(0, 0, 0, 12);
        cmbGender.Name = "cmbGender";
        cmbGender.Size = new Size(380, 49);
        cmbGender.StartIndex = -1;
        cmbGender.TabIndex = 3;
        cmbGender.SelectedIndexChanged += InputControl_Changed;

        // txtPhone
        txtPhone.Dock = DockStyle.Fill;
        txtPhone.Font = new Font("Segoe UI", 10.5F, FontStyle.Regular);
        txtPhone.Hint = "Số điện thoại *";
        txtPhone.Margin = new Padding(0, 0, 0, 12);
        txtPhone.Name = "txtPhone";
        txtPhone.Size = new Size(380, 48);
        txtPhone.TabIndex = 4;
        txtPhone.TextChanged += InputControl_Changed;

        // txtUsername
        txtUsername.Dock = DockStyle.Fill;
        txtUsername.Font = new Font("Segoe UI", 10.5F, FontStyle.Regular);
        txtUsername.Hint = "Tên đăng nhập *";
        txtUsername.Margin = new Padding(0, 0, 0, 12);
        txtUsername.Name = "txtUsername";
        txtUsername.Size = new Size(380, 48);
        txtUsername.TabIndex = 5;
        txtUsername.TextChanged += InputControl_Changed;

        // txtPassword
        txtPassword.Dock = DockStyle.Fill;
        txtPassword.Font = new Font("Segoe UI", 10.5F, FontStyle.Regular);
        txtPassword.Hint = "Mật khẩu *";
        txtPassword.Margin = new Padding(0, 0, 0, 14);
        txtPassword.Name = "txtPassword";
        txtPassword.Size = new Size(380, 48);
        txtPassword.TabIndex = 6;
        txtPassword.UseSystemPasswordChar = true;
        txtPassword.TextChanged += InputControl_Changed;
        txtPassword.TrailingIconClick += txtPassword_TrailingIconClick;

        // flpDobHeader
        flpDobHeader.AutoSize = true;
        flpDobHeader.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        flpDobHeader.Controls.Add(picDobIcon);
        flpDobHeader.Controls.Add(lblDateOfBirth);
        flpDobHeader.Dock = DockStyle.Fill;
        flpDobHeader.Margin = new Padding(0, 0, 0, 6);
        flpDobHeader.Name = "flpDobHeader";
        flpDobHeader.TabIndex = 7;
        flpDobHeader.WrapContents = false;

        // picDobIcon
        picDobIcon.Margin = new Padding(0, 2, 6, 0);
        picDobIcon.Name = "picDobIcon";
        picDobIcon.Size = new Size(16, 16);
        picDobIcon.SizeMode = PictureBoxSizeMode.Zoom;
        picDobIcon.TabIndex = 0;
        picDobIcon.TabStop = false;

        // lblDateOfBirth
        lblDateOfBirth.AutoSize = true;
        lblDateOfBirth.Font = new Font("Segoe UI Semibold", 9.5F, FontStyle.Bold);
        lblDateOfBirth.ForeColor = Color.FromArgb(51, 65, 85);
        lblDateOfBirth.Margin = new Padding(0);
        lblDateOfBirth.Name = "lblDateOfBirth";
        lblDateOfBirth.TabIndex = 1;
        lblDateOfBirth.Text = "Ngày sinh *";

        // tblDob (3 dropdowns: Day, Month with extra space for Vietnamese month names, Year)
        tblDob.AutoSize = true;
        tblDob.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        tblDob.ColumnCount = 3;
        tblDob.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 25F));
        tblDob.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 47F));
        tblDob.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 28F));
        tblDob.Controls.Add(cmbDay, 0, 0);
        tblDob.Controls.Add(cmbMonth, 1, 0);
        tblDob.Controls.Add(cmbYear, 2, 0);
        tblDob.Dock = DockStyle.Fill;
        tblDob.Margin = new Padding(0, 0, 0, 12);
        tblDob.Name = "tblDob";
        tblDob.RowCount = 1;
        tblDob.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        tblDob.TabIndex = 8;

        // cmbDay
        cmbDay.Dock = DockStyle.Fill;
        cmbDay.DropDownStyle = ComboBoxStyle.DropDownList;
        cmbDay.Hint = "Ngày";
        cmbDay.Margin = new Padding(0, 0, 6, 0);
        cmbDay.Name = "cmbDay";
        cmbDay.Size = new Size(127, 49);
        cmbDay.StartIndex = -1;
        cmbDay.TabIndex = 0;
        cmbDay.SelectedIndexChanged += InputControl_Changed;

        // cmbMonth
        cmbMonth.Dock = DockStyle.Fill;
        cmbMonth.DropDownStyle = ComboBoxStyle.DropDownList;
        cmbMonth.Hint = "Tháng";
        cmbMonth.Margin = new Padding(3, 0, 3, 0);
        cmbMonth.Name = "cmbMonth";
        cmbMonth.Size = new Size(127, 49);
        cmbMonth.StartIndex = -1;
        cmbMonth.TabIndex = 1;
        cmbMonth.SelectedIndexChanged += InputControl_Changed;

        // cmbYear
        cmbYear.Dock = DockStyle.Fill;
        cmbYear.DropDownStyle = ComboBoxStyle.DropDownList;
        cmbYear.Hint = "Năm";
        cmbYear.Margin = new Padding(6, 0, 0, 0);
        cmbYear.Name = "cmbYear";
        cmbYear.Size = new Size(127, 49);
        cmbYear.StartIndex = -1;
        cmbYear.TabIndex = 2;
        cmbYear.SelectedIndexChanged += InputControl_Changed;

        // lnkTermsNotice
        lnkTermsNotice.ActiveLinkColor = Color.FromArgb(48, 63, 159);
        lnkTermsNotice.AutoSize = true;
        lnkTermsNotice.Dock = DockStyle.Fill;
        lnkTermsNotice.Font = new Font("Segoe UI", 8.5F, FontStyle.Regular);
        lnkTermsNotice.ForeColor = Color.FromArgb(100, 116, 139);
        lnkTermsNotice.LinkBehavior = LinkBehavior.HoverUnderline;
        lnkTermsNotice.LinkColor = Color.FromArgb(63, 81, 181);
        lnkTermsNotice.Margin = new Padding(0, 0, 0, 10);
        lnkTermsNotice.Name = "lnkTermsNotice";
        lnkTermsNotice.TabIndex = 9;
        lnkTermsNotice.Text = "Bằng việc nhấn \"Tạo tài khoản\", bạn đồng ý với Điều khoản dịch vụ và đã đọc Chính sách bảo mật của Hermes.";
        lnkTermsNotice.LinkClicked += lnkTermsNotice_LinkClicked;

        // lblError
        lblError.AutoSize = true;
        lblError.Dock = DockStyle.Fill;
        lblError.Font = new Font("Segoe UI", 9F, FontStyle.Regular);
        lblError.ForeColor = Color.FromArgb(211, 47, 47);
        lblError.Margin = new Padding(0, 0, 0, 8);
        lblError.Name = "lblError";
        lblError.TabIndex = 10;
        lblError.Visible = false;

        // btnCreateAccount
        btnCreateAccount.AutoSize = false;
        btnCreateAccount.CharacterCasing = MaterialButton.CharacterCasingEnum.Normal;
        btnCreateAccount.Dock = DockStyle.Fill;
        btnCreateAccount.HighEmphasis = true;
        btnCreateAccount.Margin = new Padding(0, 2, 0, 16);
        btnCreateAccount.Name = "btnCreateAccount";
        btnCreateAccount.Size = new Size(380, 44);
        btnCreateAccount.TabIndex = 11;
        btnCreateAccount.Text = "Tạo tài khoản";
        btnCreateAccount.Type = MaterialButton.MaterialButtonType.Contained;
        btnCreateAccount.UseAccentColor = false;
        btnCreateAccount.Click += btnCreateAccount_Click;

        // flpSignIn
        flpSignIn.Anchor = AnchorStyles.None;
        flpSignIn.AutoSize = true;
        flpSignIn.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        flpSignIn.Controls.Add(lblHaveAccount);
        flpSignIn.Controls.Add(lnkSignIn);
        flpSignIn.Margin = new Padding(0);
        flpSignIn.Name = "flpSignIn";
        flpSignIn.TabIndex = 12;
        flpSignIn.WrapContents = false;

        // lblHaveAccount
        lblHaveAccount.AutoSize = true;
        lblHaveAccount.Font = new Font("Segoe UI", 9.5F, FontStyle.Regular);
        lblHaveAccount.ForeColor = Color.FromArgb(100, 116, 139);
        lblHaveAccount.Margin = new Padding(0, 0, 2, 0);
        lblHaveAccount.Name = "lblHaveAccount";
        lblHaveAccount.TabIndex = 0;
        lblHaveAccount.Text = "Đã có tài khoản?";

        // lnkSignIn
        lnkSignIn.ActiveLinkColor = Color.FromArgb(48, 63, 159);
        lnkSignIn.AutoSize = true;
        lnkSignIn.Font = new Font("Segoe UI", 9.5F, FontStyle.Bold);
        lnkSignIn.LinkBehavior = LinkBehavior.HoverUnderline;
        lnkSignIn.LinkColor = Color.FromArgb(63, 81, 181);
        lnkSignIn.Margin = new Padding(0);
        lnkSignIn.Name = "lnkSignIn";
        lnkSignIn.TabIndex = 1;
        lnkSignIn.TabStop = true;
        lnkSignIn.Text = "Đăng nhập";
        lnkSignIn.LinkClicked += lnkSignIn_LinkClicked;

        // RegisterForm
        AcceptButton = btnCreateAccount;
        AutoScaleDimensions = new SizeF(96F, 96F);
        AutoScaleMode = AutoScaleMode.Dpi;
        ClientSize = new Size(1080, 720);
        Controls.Add(tblMain);
        MaximizeBox = true;
        MinimizeBox = true;
        MinimumSize = new Size(900, 600);
        Name = "RegisterForm";
        Sizable = true;
        StartPosition = FormStartPosition.CenterScreen;
        Text = "Hermes - Tạo tài khoản";

        tblMain.ResumeLayout(false);
        pnlAppPreview.ResumeLayout(false);
        pnlPlaceholderHost.ResumeLayout(false);
        pnlPlaceholderHost.PerformLayout();
        pnlPlaceholderInfo.ResumeLayout(false);
        pnlPlaceholderInfo.PerformLayout();
        ((ISupportInitialize)picPlaceholderIcon).EndInit();
        ((ISupportInitialize)picAppPreview).EndInit();
        pnlRightSide.ResumeLayout(false);
        pnlRightSide.PerformLayout();
        pnlRegisterCard.ResumeLayout(false);
        pnlRegisterCard.PerformLayout();
        flpDobHeader.ResumeLayout(false);
        flpDobHeader.PerformLayout();
        ((ISupportInitialize)picDobIcon).EndInit();
        tblDob.ResumeLayout(false);
        tblDob.PerformLayout();
        flpSignIn.ResumeLayout(false);
        flpSignIn.PerformLayout();
        ResumeLayout(false);
    }
}
