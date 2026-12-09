using client.Core.Theme;
using System.ComponentModel;

using client.Components.Auth;
using client.Components.Buttons;
using client.Components.Dialogs;
using client.Components.Inputs;
using client.Components.Layouts;

using MaterialSkin.Controls;

namespace client.Auth.Login;

partial class LoginForm
{
    private IContainer components = null;

    private TableLayoutPanel tblMain;
    private AuthPreviewPane authPreviewPane;
    private TableLayoutPanel pnlRightSide;
    private TableLayoutPanel pnlLoginCard;
    private Label lblTitle;
    private Label lblSubtitle;
    private AppTextBox txtEmail;
    private AppTextBox txtPassword;
    private TableLayoutPanel tblOptions;
    private MaterialCheckbox chkRememberMe;
    private LinkLabel lnkForgotPassword;
    private Label lblError;
    private AppButton btnLogin;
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
        authPreviewPane = new AuthPreviewPane();
        pnlRightSide = new TableLayoutPanel();
        pnlLoginCard = new TableLayoutPanel();
        lblTitle = new Label();
        lblSubtitle = new Label();
        txtEmail = new AppTextBox();
        txtPassword = new AppTextBox();
        tblOptions = new TableLayoutPanel();
        chkRememberMe = new MaterialCheckbox();
        lnkForgotPassword = new LinkLabel();
        lblError = new Label();
        btnLogin = new AppButton();
        flpSignUp = new FlowLayoutPanel();
        lblNoAccount = new Label();
        lnkSignUp = new LinkLabel();

        tblMain.SuspendLayout();
        pnlRightSide.SuspendLayout();
        pnlLoginCard.SuspendLayout();
        tblOptions.SuspendLayout();
        flpSignUp.SuspendLayout();
        SuspendLayout();

        // tblMain (50% App Preview / 50% Login Form)
        tblMain.ColumnCount = 2;
        tblMain.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50F));
        tblMain.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50F));
        tblMain.Controls.Add(authPreviewPane, 0, 0);
        tblMain.Controls.Add(pnlRightSide, 1, 0);
        tblMain.Dock = DockStyle.Fill;
        tblMain.Margin = new Padding(0);
        tblMain.Name = "tblMain";
        tblMain.RowCount = 1;
        tblMain.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
        tblMain.TabIndex = 0;

        // authPreviewPane
        authPreviewPane.Dock = DockStyle.Fill;
        authPreviewPane.Margin = new Padding(0);
        authPreviewPane.Name = "authPreviewPane";
        authPreviewPane.TabIndex = 0;

        // pnlRightSide (1x1 centering container for the login card)
        pnlRightSide.BackColor = Color.White;
        pnlRightSide.ColumnCount = 1;
        pnlRightSide.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
        pnlRightSide.Controls.Add(pnlLoginCard, 0, 0);
        pnlRightSide.Dock = DockStyle.Fill;
        pnlRightSide.Margin = new Padding(0);
        pnlRightSide.Name = "pnlRightSide";
        pnlRightSide.Padding = new Padding(24);
        pnlRightSide.RowCount = 1;
        pnlRightSide.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
        pnlRightSide.TabIndex = 1;

        // pnlLoginCard (Fixed-width login container centered inside pnlRightSide)
        pnlLoginCard.Anchor = AnchorStyles.None;
        pnlLoginCard.AutoSize = true;
        pnlLoginCard.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        pnlLoginCard.BackColor = Color.White;
        pnlLoginCard.ColumnCount = 1;
        pnlLoginCard.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 324F));
        pnlLoginCard.Controls.Add(lblTitle, 0, 0);
        pnlLoginCard.Controls.Add(lblSubtitle, 0, 1);
        pnlLoginCard.Controls.Add(txtEmail, 0, 2);
        pnlLoginCard.Controls.Add(txtPassword, 0, 3);
        pnlLoginCard.Controls.Add(tblOptions, 0, 4);
        pnlLoginCard.Controls.Add(lblError, 0, 5);
        pnlLoginCard.Controls.Add(btnLogin, 0, 6);
        pnlLoginCard.Controls.Add(flpSignUp, 0, 7);
        pnlLoginCard.Margin = new Padding(0);
        pnlLoginCard.Name = "pnlLoginCard";
        pnlLoginCard.Padding = new Padding(28);
        pnlLoginCard.RowCount = 8;
        pnlLoginCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlLoginCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlLoginCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlLoginCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlLoginCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlLoginCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlLoginCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlLoginCard.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlLoginCard.TabIndex = 0;

        // lblTitle
        lblTitle.AutoSize = true;
        lblTitle.Dock = DockStyle.Fill;
        lblTitle.Font = AppTypeface.Create(22F, FontStyle.Bold);
        lblTitle.ForeColor = Color.FromArgb(26, 32, 44);
        lblTitle.Margin = new Padding(0, 0, 0, 4);
        lblTitle.Name = "lblTitle";
        lblTitle.TabIndex = 0;
        lblTitle.Text = "Chào mừng trở lại";

        // lblSubtitle
        lblSubtitle.AutoSize = true;
        lblSubtitle.Dock = DockStyle.Fill;
        lblSubtitle.Font = AppTypeface.Create(10F, FontStyle.Regular);
        lblSubtitle.ForeColor = Color.FromArgb(100, 116, 139);
        lblSubtitle.Margin = new Padding(0, 0, 0, 24);
        lblSubtitle.Name = "lblSubtitle";
        lblSubtitle.TabIndex = 1;
        lblSubtitle.Text = "Đăng nhập vào tài khoản để tiếp tục";

        // txtEmail
        txtEmail.AccessibleName = "Email hoặc tên đăng nhập";
        txtEmail.Dock = DockStyle.Fill;
        txtEmail.Font = AppTypeface.Create(10.5F, FontStyle.Regular);
        txtEmail.Hint = "Email hoặc tên đăng nhập";
        txtEmail.Margin = new Padding(0, 0, 0, 16);
        txtEmail.Name = "txtEmail";
        txtEmail.Size = new Size(380, 48);
        txtEmail.TabIndex = 2;
        txtEmail.UseTallSize = true;
        txtEmail.TextChanged += txtInput_TextChanged;

        // txtPassword
        txtPassword.AccessibleDescription = "Mật khẩu đang ẩn. Nhấn biểu tượng con mắt để hiện.";
        txtPassword.AccessibleName = "Mật khẩu";
        txtPassword.Dock = DockStyle.Fill;
        txtPassword.Font = AppTypeface.Create(10.5F, FontStyle.Regular);
        txtPassword.Hint = "Mật khẩu";
        txtPassword.Margin = new Padding(0, 0, 0, 8);
        txtPassword.Name = "txtPassword";
        txtPassword.Size = new Size(380, 48);
        txtPassword.TabIndex = 3;
        txtPassword.UseSystemPasswordChar = true;
        txtPassword.UseTallSize = true;
        txtPassword.TextChanged += txtInput_TextChanged;
        txtPassword.TrailingIconClick += txtPassword_TrailingIconClick;

        // tblOptions (Remember me on left, Forgot password? on right)
        tblOptions.AutoSize = true;
        tblOptions.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        tblOptions.BackColor = Color.White;
        tblOptions.ColumnCount = 2;
        tblOptions.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
        tblOptions.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
        tblOptions.Controls.Add(chkRememberMe, 0, 0);
        tblOptions.Controls.Add(lnkForgotPassword, 1, 0);
        tblOptions.Dock = DockStyle.Fill;
        tblOptions.Margin = new Padding(0, 4, 0, 8);
        tblOptions.Name = "tblOptions";
        tblOptions.RowCount = 1;
        tblOptions.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        tblOptions.TabIndex = 4;

        // chkRememberMe
        chkRememberMe.Anchor = AnchorStyles.Left;
        chkRememberMe.AutoSize = true;
        chkRememberMe.Margin = new Padding(0);
        chkRememberMe.Name = "chkRememberMe";
        chkRememberMe.TabIndex = 0;
        chkRememberMe.Text = "Ghi nhớ đăng nhập";
        chkRememberMe.UseVisualStyleBackColor = true;

        // lnkForgotPassword
        lnkForgotPassword.ActiveLinkColor = Color.FromArgb(48, 63, 159);
        lnkForgotPassword.Anchor = AnchorStyles.Right;
        lnkForgotPassword.AutoSize = true;
        lnkForgotPassword.Font = AppTypeface.Create(9.5F, FontStyle.Regular);
        lnkForgotPassword.LinkBehavior = LinkBehavior.HoverUnderline;
        lnkForgotPassword.LinkColor = Color.FromArgb(63, 81, 181);
        lnkForgotPassword.Margin = new Padding(0);
        lnkForgotPassword.Name = "lnkForgotPassword";
        lnkForgotPassword.Size = new Size(112, 17);
        lnkForgotPassword.TabIndex = 1;
        lnkForgotPassword.TabStop = true;
        lnkForgotPassword.Text = "Quên mật khẩu?";
        lnkForgotPassword.LinkClicked += lnkForgotPassword_LinkClicked;

        // lblError (Inline validation and demo status feedback)
        lblError.AccessibleRole = AccessibleRole.Alert;
        lblError.AutoSize = true;
        lblError.Dock = DockStyle.Fill;
        lblError.Font = AppTypeface.Create(9F, FontStyle.Regular);
        lblError.ForeColor = Color.FromArgb(211, 47, 47);
        lblError.Margin = new Padding(0, 0, 0, 8);
        lblError.Name = "lblError";
        lblError.TabIndex = 5;
        lblError.Visible = false;

        // btnLogin
        btnLogin.AutoSize = false;
        btnLogin.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        btnLogin.CharacterCasing = MaterialButton.CharacterCasingEnum.Normal;
        btnLogin.Density = MaterialButton.MaterialButtonDensity.Default;
        btnLogin.Depth = 0;
        btnLogin.Dock = DockStyle.Fill;
        btnLogin.DrawShadows = true;
        btnLogin.HighEmphasis = true;
        btnLogin.Icon = null;
        btnLogin.Margin = new Padding(0, 4, 0, 20);
        btnLogin.MouseState = MaterialSkin.MouseState.HOVER;
        btnLogin.Name = "btnLogin";
        btnLogin.NoAccentTextColor = Color.Empty;
        btnLogin.Size = new Size(324, 48);
        btnLogin.TabIndex = 6;
        btnLogin.Text = "Đăng nhập";
        btnLogin.Type = MaterialButton.MaterialButtonType.Contained;
        btnLogin.UseAccentColor = false;
        btnLogin.UseVisualStyleBackColor = true;
        btnLogin.Click += btnLogin_Click;

        // flpSignUp (Centered bottom prompt)
        flpSignUp.Anchor = AnchorStyles.None;
        flpSignUp.AutoSize = true;
        flpSignUp.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        flpSignUp.BackColor = Color.White;
        flpSignUp.Controls.Add(lblNoAccount);
        flpSignUp.Controls.Add(lnkSignUp);
        flpSignUp.Margin = new Padding(0);
        flpSignUp.Name = "flpSignUp";
        flpSignUp.TabIndex = 7;
        flpSignUp.WrapContents = false;

        // lblNoAccount
        lblNoAccount.AutoSize = true;
        lblNoAccount.Font = AppTypeface.Create(9.5F, FontStyle.Regular);
        lblNoAccount.ForeColor = Color.FromArgb(100, 116, 139);
        lblNoAccount.Margin = new Padding(0, 0, 2, 0);
        lblNoAccount.Name = "lblNoAccount";
        lblNoAccount.TabIndex = 0;
        lblNoAccount.Text = "Chưa có tài khoản?";

        // lnkSignUp
        lnkSignUp.ActiveLinkColor = Color.FromArgb(48, 63, 159);
        lnkSignUp.AutoSize = true;
        lnkSignUp.Font = AppTypeface.Create(9.5F, FontStyle.Bold);
        lnkSignUp.LinkBehavior = LinkBehavior.HoverUnderline;
        lnkSignUp.LinkColor = Color.FromArgb(63, 81, 181);
        lnkSignUp.Margin = new Padding(0);
        lnkSignUp.Name = "lnkSignUp";
        lnkSignUp.TabIndex = 1;
        lnkSignUp.TabStop = true;
        lnkSignUp.Text = "Đăng ký";
        lnkSignUp.LinkClicked += lnkSignUp_LinkClicked;

        // LoginForm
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
