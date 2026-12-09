using System.ComponentModel;

using MaterialSkin.Controls;

namespace client;

partial class LoginForm
{
    private IContainer components = null;

    private TableLayoutPanel tblMain;
    private Panel pnlAppPreview;
    private PictureBox picAppPreview;
    private TableLayoutPanel pnlPlaceholderHost;
    private TableLayoutPanel pnlPlaceholderInfo;
    private PictureBox picPlaceholderIcon;
    private Label lblAppPreviewPlaceholder;
    private TableLayoutPanel pnlRightSide;
    private TableLayoutPanel pnlLoginCard;
    private Label lblTitle;
    private Label lblSubtitle;
    private MaterialTextBox2 txtEmail;
    private MaterialTextBox2 txtPassword;
    private TableLayoutPanel tblOptions;
    private MaterialCheckbox chkRememberMe;
    private LinkLabel lnkForgotPassword;
    private Label lblError;
    private MaterialButton btnLogin;
    private FlowLayoutPanel flpSignUp;
    private Label lblNoAccount;
    private LinkLabel lnkSignUp;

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
        pnlRightSide = new TableLayoutPanel();
        pnlLoginCard = new TableLayoutPanel();
        lblTitle = new Label();
        lblSubtitle = new Label();
        txtEmail = new MaterialTextBox2();
        txtPassword = new MaterialTextBox2();
        tblOptions = new TableLayoutPanel();
        chkRememberMe = new MaterialCheckbox();
        lnkForgotPassword = new LinkLabel();
        lblError = new Label();
        btnLogin = new MaterialButton();
        flpSignUp = new FlowLayoutPanel();
        lblNoAccount = new Label();
        lnkSignUp = new LinkLabel();

        tblMain.SuspendLayout();
        pnlAppPreview.SuspendLayout();
        pnlPlaceholderHost.SuspendLayout();
        pnlPlaceholderInfo.SuspendLayout();
        ((ISupportInitialize)picPlaceholderIcon).BeginInit();
        ((ISupportInitialize)picAppPreview).BeginInit();
        pnlRightSide.SuspendLayout();
        pnlLoginCard.SuspendLayout();
        tblOptions.SuspendLayout();
        flpSignUp.SuspendLayout();
        SuspendLayout();

        //
        // tblMain (50% Left App Preview / 50% Right Login Form)
        //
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
        tblMain.Size = new Size(1074, 593);
        tblMain.TabIndex = 0;

        //
        // pnlAppPreview (Left column image placeholder container)
        //
        pnlAppPreview.BackColor = Color.FromArgb(241, 245, 249);
        pnlAppPreview.Controls.Add(picAppPreview);
        pnlAppPreview.Controls.Add(pnlPlaceholderHost);
        pnlAppPreview.Dock = DockStyle.Fill;
        pnlAppPreview.Location = new Point(0, 0);
        pnlAppPreview.Margin = new Padding(0);
        pnlAppPreview.Name = "pnlAppPreview";
        pnlAppPreview.Padding = new Padding(24);
        pnlAppPreview.Size = new Size(537, 593);
        pnlAppPreview.TabIndex = 0;

        //
        // picAppPreview (Docked PictureBox ready for an app screenshot or illustration)
        //
        picAppPreview.BackColor = Color.Transparent;
        picAppPreview.Dock = DockStyle.Fill;
        picAppPreview.Location = new Point(24, 24);
        picAppPreview.Margin = new Padding(0);
        picAppPreview.Name = "picAppPreview";
        picAppPreview.Size = new Size(489, 545);
        picAppPreview.SizeMode = PictureBoxSizeMode.Zoom;
        picAppPreview.TabIndex = 0;
        picAppPreview.TabStop = false;
        picAppPreview.Visible = false;

        //
        // pnlPlaceholderHost (1x1 centering container shown while picAppPreview.Image is empty)
        //
        pnlPlaceholderHost.BackColor = Color.FromArgb(241, 245, 249);
        pnlPlaceholderHost.ColumnCount = 1;
        pnlPlaceholderHost.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
        pnlPlaceholderHost.Controls.Add(pnlPlaceholderInfo, 0, 0);
        pnlPlaceholderHost.Dock = DockStyle.Fill;
        pnlPlaceholderHost.Location = new Point(24, 24);
        pnlPlaceholderHost.Margin = new Padding(0);
        pnlPlaceholderHost.Name = "pnlPlaceholderHost";
        pnlPlaceholderHost.RowCount = 1;
        pnlPlaceholderHost.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
        pnlPlaceholderHost.Size = new Size(489, 545);
        pnlPlaceholderHost.TabIndex = 1;

        //
        // pnlPlaceholderInfo (Centered placeholder icon + label)
        //
        pnlPlaceholderInfo.Anchor = AnchorStyles.None;
        pnlPlaceholderInfo.AutoSize = true;
        pnlPlaceholderInfo.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        pnlPlaceholderInfo.BackColor = Color.Transparent;
        pnlPlaceholderInfo.ColumnCount = 1;
        pnlPlaceholderInfo.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
        pnlPlaceholderInfo.Controls.Add(picPlaceholderIcon, 0, 0);
        pnlPlaceholderInfo.Controls.Add(lblAppPreviewPlaceholder, 0, 1);
        pnlPlaceholderInfo.Location = new Point(132, 228);
        pnlPlaceholderInfo.Margin = new Padding(0);
        pnlPlaceholderInfo.Name = "pnlPlaceholderInfo";
        pnlPlaceholderInfo.RowCount = 2;
        pnlPlaceholderInfo.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlPlaceholderInfo.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlPlaceholderInfo.Size = new Size(225, 88);
        pnlPlaceholderInfo.TabIndex = 0;

        //
        // picPlaceholderIcon
        //
        picPlaceholderIcon.Anchor = AnchorStyles.None;
        picPlaceholderIcon.BackColor = Color.Transparent;
        picPlaceholderIcon.Location = new Point(88, 0);
        picPlaceholderIcon.Margin = new Padding(0, 0, 0, 12);
        picPlaceholderIcon.Name = "picPlaceholderIcon";
        picPlaceholderIcon.Size = new Size(48, 48);
        picPlaceholderIcon.SizeMode = PictureBoxSizeMode.CenterImage;
        picPlaceholderIcon.TabIndex = 0;
        picPlaceholderIcon.TabStop = false;

        //
        // lblAppPreviewPlaceholder
        //
        lblAppPreviewPlaceholder.Anchor = AnchorStyles.None;
        lblAppPreviewPlaceholder.AutoSize = true;
        lblAppPreviewPlaceholder.BackColor = Color.Transparent;
        lblAppPreviewPlaceholder.Font = new Font("Segoe UI", 10.5F, FontStyle.Regular);
        lblAppPreviewPlaceholder.ForeColor = Color.FromArgb(100, 116, 139);
        lblAppPreviewPlaceholder.Location = new Point(6, 60);
        lblAppPreviewPlaceholder.Margin = new Padding(6, 0, 6, 0);
        lblAppPreviewPlaceholder.Name = "lblAppPreviewPlaceholder";
        lblAppPreviewPlaceholder.Size = new Size(213, 20);
        lblAppPreviewPlaceholder.TabIndex = 1;
        lblAppPreviewPlaceholder.Text = "Khung xem trước ứng dụng";
        lblAppPreviewPlaceholder.TextAlign = ContentAlignment.MiddleCenter;

        //
        // pnlRightSide (1x1 centering container for the login card)
        //
        pnlRightSide.BackColor = Color.White;
        pnlRightSide.ColumnCount = 1;
        pnlRightSide.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
        pnlRightSide.Controls.Add(pnlLoginCard, 0, 0);
        pnlRightSide.Dock = DockStyle.Fill;
        pnlRightSide.Location = new Point(537, 0);
        pnlRightSide.Margin = new Padding(0);
        pnlRightSide.Name = "pnlRightSide";
        pnlRightSide.Padding = new Padding(24);
        pnlRightSide.RowCount = 1;
        pnlRightSide.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
        pnlRightSide.Size = new Size(537, 593);
        pnlRightSide.TabIndex = 1;

        //
        // pnlLoginCard (Fixed-width login container centered inside pnlRightSide)
        //
        pnlLoginCard.Anchor = AnchorStyles.None;
        pnlLoginCard.AutoSize = true;
        pnlLoginCard.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        pnlLoginCard.BackColor = Color.White;
        pnlLoginCard.ColumnCount = 1;
        pnlLoginCard.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 380F));
        pnlLoginCard.Controls.Add(lblTitle, 0, 0);
        pnlLoginCard.Controls.Add(lblSubtitle, 0, 1);
        pnlLoginCard.Controls.Add(txtEmail, 0, 2);
        pnlLoginCard.Controls.Add(txtPassword, 0, 3);
        pnlLoginCard.Controls.Add(tblOptions, 0, 4);
        pnlLoginCard.Controls.Add(lblError, 0, 5);
        pnlLoginCard.Controls.Add(btnLogin, 0, 6);
        pnlLoginCard.Controls.Add(flpSignUp, 0, 7);
        pnlLoginCard.Location = new Point(78, 118);
        pnlLoginCard.Margin = new Padding(0);
        pnlLoginCard.Name = "pnlLoginCard";
        pnlLoginCard.RowCount = 8;
        pnlLoginCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlLoginCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlLoginCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlLoginCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlLoginCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlLoginCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlLoginCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlLoginCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlLoginCard.Size = new Size(380, 357);
        pnlLoginCard.TabIndex = 0;

        //
        // lblTitle
        //
        lblTitle.AutoSize = true;
        lblTitle.Dock = DockStyle.Fill;
        lblTitle.Font = new Font("Segoe UI Semibold", 22F, FontStyle.Bold);
        lblTitle.ForeColor = Color.FromArgb(26, 32, 44);
        lblTitle.Location = new Point(0, 0);
        lblTitle.Margin = new Padding(0, 0, 0, 4);
        lblTitle.Name = "lblTitle";
        lblTitle.Size = new Size(380, 40);
        lblTitle.TabIndex = 0;
        lblTitle.Text = "Chào mừng trở lại";

        //
        // lblSubtitle
        //
        lblSubtitle.AutoSize = true;
        lblSubtitle.Dock = DockStyle.Fill;
        lblSubtitle.Font = new Font("Segoe UI", 10F, FontStyle.Regular);
        lblSubtitle.ForeColor = Color.FromArgb(100, 116, 139);
        lblSubtitle.Location = new Point(0, 44);
        lblSubtitle.Margin = new Padding(0, 0, 0, 24);
        lblSubtitle.Name = "lblSubtitle";
        lblSubtitle.Size = new Size(380, 19);
        lblSubtitle.TabIndex = 1;
        lblSubtitle.Text = "Đăng nhập vào tài khoản để tiếp tục";

        //
        // txtEmail
        //
        txtEmail.Dock = DockStyle.Fill;
        txtEmail.Font = new Font("Segoe UI", 10.5F, FontStyle.Regular);
        txtEmail.Hint = "Email hoặc tên đăng nhập";
        txtEmail.Location = new Point(0, 87);
        txtEmail.Margin = new Padding(0, 0, 0, 16);
        txtEmail.Name = "txtEmail";
        txtEmail.Size = new Size(380, 48);
        txtEmail.TabIndex = 2;
        txtEmail.UseTallSize = true;
        txtEmail.TextChanged += txtInput_TextChanged;

        //
        // txtPassword
        //
        txtPassword.Dock = DockStyle.Fill;
        txtPassword.Font = new Font("Segoe UI", 10.5F, FontStyle.Regular);
        txtPassword.Hint = "Mật khẩu";
        txtPassword.Location = new Point(0, 151);
        txtPassword.Margin = new Padding(0, 0, 0, 8);
        txtPassword.Name = "txtPassword";
        txtPassword.Size = new Size(380, 48);
        txtPassword.TabIndex = 3;
        txtPassword.UseSystemPasswordChar = true;
        txtPassword.UseTallSize = true;
        txtPassword.TextChanged += txtInput_TextChanged;
        txtPassword.TrailingIconClick += txtPassword_TrailingIconClick;

        //
        // tblOptions (Remember me on left, Forgot password? on right)
        //
        tblOptions.AutoSize = true;
        tblOptions.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        tblOptions.BackColor = Color.White;
        tblOptions.ColumnCount = 2;
        tblOptions.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
        tblOptions.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
        tblOptions.Controls.Add(chkRememberMe, 0, 0);
        tblOptions.Controls.Add(lnkForgotPassword, 1, 0);
        tblOptions.Dock = DockStyle.Fill;
        tblOptions.Location = new Point(0, 207);
        tblOptions.Margin = new Padding(0, 4, 0, 8);
        tblOptions.Name = "tblOptions";
        tblOptions.RowCount = 1;
        tblOptions.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        tblOptions.Size = new Size(380, 37);
        tblOptions.TabIndex = 4;

        //
        // chkRememberMe
        //
        chkRememberMe.Anchor = AnchorStyles.Left;
        chkRememberMe.AutoSize = true;
        chkRememberMe.Location = new Point(0, 0);
        chkRememberMe.Margin = new Padding(0);
        chkRememberMe.Name = "chkRememberMe";
        chkRememberMe.Size = new Size(132, 37);
        chkRememberMe.TabIndex = 0;
        chkRememberMe.Text = "Ghi nhớ đăng nhập";
        chkRememberMe.UseVisualStyleBackColor = true;

        //
        // lnkForgotPassword
        //
        lnkForgotPassword.ActiveLinkColor = Color.FromArgb(48, 63, 159);
        lnkForgotPassword.Anchor = AnchorStyles.Right;
        lnkForgotPassword.AutoSize = true;
        lnkForgotPassword.Font = new Font("Segoe UI", 9.5F, FontStyle.Regular);
        lnkForgotPassword.LinkBehavior = LinkBehavior.HoverUnderline;
        lnkForgotPassword.LinkColor = Color.FromArgb(63, 81, 181);
        lnkForgotPassword.Location = new Point(268, 10);
        lnkForgotPassword.Margin = new Padding(0);
        lnkForgotPassword.Name = "lnkForgotPassword";
        lnkForgotPassword.Size = new Size(112, 17);
        lnkForgotPassword.TabIndex = 1;
        lnkForgotPassword.TabStop = true;
        lnkForgotPassword.Text = "Quên mật khẩu?";
        lnkForgotPassword.LinkClicked += lnkForgotPassword_LinkClicked;

        //
        // lblError (Inline validation and demo status feedback)
        //
        lblError.AutoSize = true;
        lblError.Dock = DockStyle.Fill;
        lblError.Font = new Font("Segoe UI", 9F, FontStyle.Regular);
        lblError.ForeColor = Color.FromArgb(211, 47, 47);
        lblError.Location = new Point(0, 252);
        lblError.Margin = new Padding(0, 0, 0, 8);
        lblError.Name = "lblError";
        lblError.Size = new Size(380, 15);
        lblError.TabIndex = 5;
        lblError.Visible = false;

        //
        // btnLogin
        //
        btnLogin.AutoSize = false;
        btnLogin.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        btnLogin.CharacterCasing = MaterialButton.CharacterCasingEnum.Normal;
        btnLogin.Density = MaterialButton.MaterialButtonDensity.Default;
        btnLogin.Depth = 0;
        btnLogin.Dock = DockStyle.Fill;
        btnLogin.DrawShadows = true;
        btnLogin.HighEmphasis = true;
        btnLogin.Icon = null;
        btnLogin.Location = new Point(0, 275);
        btnLogin.Margin = new Padding(0, 4, 0, 20);
        btnLogin.MouseState = MaterialSkin.MouseState.HOVER;
        btnLogin.Name = "btnLogin";
        btnLogin.NoAccentTextColor = Color.Empty;
        btnLogin.Size = new Size(380, 44);
        btnLogin.TabIndex = 6;
        btnLogin.Text = "Đăng nhập";
        btnLogin.Type = MaterialButton.MaterialButtonType.Contained;
        btnLogin.UseAccentColor = false;
        btnLogin.UseVisualStyleBackColor = true;
        btnLogin.Click += btnLogin_Click;

        //
        // flpSignUp (Centered bottom prompt)
        //
        flpSignUp.Anchor = AnchorStyles.None;
        flpSignUp.AutoSize = true;
        flpSignUp.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        flpSignUp.BackColor = Color.White;
        flpSignUp.Controls.Add(lblNoAccount);
        flpSignUp.Controls.Add(lnkSignUp);
        flpSignUp.Location = new Point(88, 339);
        flpSignUp.Margin = new Padding(0);
        flpSignUp.Name = "flpSignUp";
        flpSignUp.Size = new Size(204, 18);
        flpSignUp.TabIndex = 7;
        flpSignUp.WrapContents = false;

        //
        // lblNoAccount
        //
        lblNoAccount.AutoSize = true;
        lblNoAccount.Font = new Font("Segoe UI", 9.5F, FontStyle.Regular);
        lblNoAccount.ForeColor = Color.FromArgb(100, 116, 139);
        lblNoAccount.Location = new Point(0, 0);
        lblNoAccount.Margin = new Padding(0, 0, 2, 0);
        lblNoAccount.Name = "lblNoAccount";
        lblNoAccount.Size = new Size(146, 17);
        lblNoAccount.TabIndex = 0;
        lblNoAccount.Text = "Chưa có tài khoản?";

        //
        // lnkSignUp
        //
        lnkSignUp.ActiveLinkColor = Color.FromArgb(48, 63, 159);
        lnkSignUp.AutoSize = true;
        lnkSignUp.Font = new Font("Segoe UI", 9.5F, FontStyle.Bold);
        lnkSignUp.LinkBehavior = LinkBehavior.HoverUnderline;
        lnkSignUp.LinkColor = Color.FromArgb(63, 81, 181);
        lnkSignUp.Location = new Point(148, 0);
        lnkSignUp.Margin = new Padding(0);
        lnkSignUp.Name = "lnkSignUp";
        lnkSignUp.Size = new Size(56, 17);
        lnkSignUp.TabIndex = 1;
        lnkSignUp.TabStop = true;
        lnkSignUp.Text = "Đăng ký";
        lnkSignUp.LinkClicked += lnkSignUp_LinkClicked;

        //
        // LoginForm
        //
        AcceptButton = btnLogin;
        AutoScaleDimensions = new SizeF(96F, 96F);
        AutoScaleMode = AutoScaleMode.Dpi;
        ClientSize = new Size(1080, 660);
        Controls.Add(tblMain);
        MaximizeBox = true;
        MinimizeBox = true;
        MinimumSize = new Size(900, 560);
        Name = "LoginForm";
        Sizable = true;
        StartPosition = FormStartPosition.CenterScreen;
        Text = "Hermes - Đăng nhập";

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
        pnlLoginCard.ResumeLayout(false);
        pnlLoginCard.PerformLayout();
        tblOptions.ResumeLayout(false);
        tblOptions.PerformLayout();
        flpSignUp.ResumeLayout(false);
        flpSignUp.PerformLayout();
        ResumeLayout(false);
    }
}
