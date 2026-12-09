using System.ComponentModel;

using client.Components.Auth;
using client.Components.Buttons;
using client.Components.Dialogs;
using client.Components.Inputs;
using client.Components.Layouts;

using MaterialSkin.Controls;

namespace client.Auth.PasswordRecovery;

partial class ForgotPasswordForm
{
    private IContainer components = null;

    private TableLayoutPanel tblMain;
    private AuthPreviewPane authPreviewPane;
    private Panel pnlRightSide;

    private TableLayoutPanel pnlStepEmail;
    private Label lblEmailTitle;
    private Label lblEmailSubtitle;
    private AppTextBox txtEmail;
    private Label lblEmailError;
    private AppButton btnSendCode;
    private FlowLayoutPanel flpBackStep1;
    private PictureBox picBackIcon1;
    private LinkLabel lnkBackToLogin;

    private TableLayoutPanel pnlStepReset;
    private Label lblResetTitle;
    private Label lblResetSubtitle;
    private AppTextBox txtVerificationCode;
    private LinkLabel lnkResendCode;
    private AppTextBox txtNewPassword;
    private AppTextBox txtConfirmPassword;
    private Label lblResetError;
    private AppButton btnResetPassword;
    private TableLayoutPanel tblResetFooter;
    private LinkLabel lnkChangeEmail;
    private FlowLayoutPanel flpBackStep2;
    private PictureBox picBackIcon2;
    private LinkLabel lnkBackToLoginReset;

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
        pnlRightSide = new Panel();
        pnlStepEmail = new TableLayoutPanel();
        lblEmailTitle = new Label();
        lblEmailSubtitle = new Label();
        txtEmail = new AppTextBox();
        lblEmailError = new Label();
        btnSendCode = new AppButton();
        flpBackStep1 = new FlowLayoutPanel();
        picBackIcon1 = new PictureBox();
        lnkBackToLogin = new LinkLabel();
        pnlStepReset = new TableLayoutPanel();
        lblResetTitle = new Label();
        lblResetSubtitle = new Label();
        txtVerificationCode = new AppTextBox();
        lnkResendCode = new LinkLabel();
        txtNewPassword = new AppTextBox();
        txtConfirmPassword = new AppTextBox();
        lblResetError = new Label();
        btnResetPassword = new AppButton();
        tblResetFooter = new TableLayoutPanel();
        lnkChangeEmail = new LinkLabel();
        flpBackStep2 = new FlowLayoutPanel();
        picBackIcon2 = new PictureBox();
        lnkBackToLoginReset = new LinkLabel();

        tblMain.SuspendLayout();
        pnlRightSide.SuspendLayout();
        pnlStepEmail.SuspendLayout();
        flpBackStep1.SuspendLayout();
        ((ISupportInitialize)picBackIcon1).BeginInit();
        pnlStepReset.SuspendLayout();
        tblResetFooter.SuspendLayout();
        flpBackStep2.SuspendLayout();
        ((ISupportInitialize)picBackIcon2).BeginInit();
        SuspendLayout();

        // tblMain (50% App Preview / 50% Recovery Form)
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

        // pnlRightSide (Scrollable container hosting Step 1 and Step 2 panels)
        pnlRightSide.AutoScroll = true;
        pnlRightSide.AutoScrollMargin = new Size(0, 24);
        pnlRightSide.BackColor = Color.White;
        pnlRightSide.Controls.Add(pnlStepEmail);
        pnlRightSide.Controls.Add(pnlStepReset);
        pnlRightSide.Dock = DockStyle.Fill;
        pnlRightSide.Margin = new Padding(0);
        pnlRightSide.Name = "pnlRightSide";
        pnlRightSide.TabIndex = 1;
        pnlRightSide.Resize += pnlRightSide_Resize;

        // pnlStepEmail (Step 1: Request verification code)
        pnlStepEmail.AutoSize = true;
        pnlStepEmail.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        pnlStepEmail.ColumnCount = 1;
        pnlStepEmail.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 324F));
        pnlStepEmail.Controls.Add(lblEmailTitle, 0, 0);
        pnlStepEmail.Controls.Add(lblEmailSubtitle, 0, 1);
        pnlStepEmail.Controls.Add(txtEmail, 0, 2);
        pnlStepEmail.Controls.Add(lblEmailError, 0, 3);
        pnlStepEmail.Controls.Add(btnSendCode, 0, 4);
        pnlStepEmail.Controls.Add(flpBackStep1, 0, 5);
        pnlStepEmail.Margin = new Padding(0);
        pnlStepEmail.Name = "pnlStepEmail";
        pnlStepEmail.Padding = new Padding(28);
        pnlStepEmail.RowCount = 6;
        pnlStepEmail.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlStepEmail.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlStepEmail.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlStepEmail.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlStepEmail.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlStepEmail.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlStepEmail.TabIndex = 0;

        // lblEmailTitle
        lblEmailTitle.AutoSize = true;
        lblEmailTitle.Dock = DockStyle.Fill;
        lblEmailTitle.Font = new Font("Segoe UI Semibold", 22F, FontStyle.Bold);
        lblEmailTitle.ForeColor = Color.FromArgb(26, 32, 44);
        lblEmailTitle.Margin = new Padding(0, 0, 0, 6);
        lblEmailTitle.Name = "lblEmailTitle";
        lblEmailTitle.Text = "Quên mật khẩu?";

        // lblEmailSubtitle
        lblEmailSubtitle.AutoSize = true;
        lblEmailSubtitle.Dock = DockStyle.Fill;
        lblEmailSubtitle.Font = new Font("Segoe UI", 10F, FontStyle.Regular);
        lblEmailSubtitle.ForeColor = Color.FromArgb(100, 116, 139);
        lblEmailSubtitle.Margin = new Padding(0, 0, 0, 22);
        lblEmailSubtitle.Name = "lblEmailSubtitle";
        lblEmailSubtitle.Text = "Nhập email đã đăng ký để nhận mã xác minh.";

        // txtEmail
        txtEmail.AccessibleName = "Email";
        txtEmail.Dock = DockStyle.Fill;
        txtEmail.Font = new Font("Segoe UI", 10.5F, FontStyle.Regular);
        txtEmail.Hint = "Email *";
        txtEmail.Margin = new Padding(0, 0, 0, 12);
        txtEmail.Name = "txtEmail";
        txtEmail.Size = new Size(380, 48);
        txtEmail.TabIndex = 0;
        txtEmail.TextChanged += StepEmailInput_TextChanged;

        // lblEmailError
        lblEmailError.AccessibleRole = AccessibleRole.Alert;
        lblEmailError.AutoSize = true;
        lblEmailError.Dock = DockStyle.Fill;
        lblEmailError.Font = new Font("Segoe UI", 9F, FontStyle.Regular);
        lblEmailError.ForeColor = Color.FromArgb(211, 47, 47);
        lblEmailError.Margin = new Padding(0, 0, 0, 10);
        lblEmailError.Name = "lblEmailError";
        lblEmailError.Visible = false;

        // btnSendCode
        btnSendCode.AutoSize = false;
        btnSendCode.CharacterCasing = MaterialButton.CharacterCasingEnum.Normal;
        btnSendCode.Dock = DockStyle.Fill;
        btnSendCode.HighEmphasis = true;
        btnSendCode.Margin = new Padding(0, 4, 0, 18);
        btnSendCode.Name = "btnSendCode";
        btnSendCode.Size = new Size(324, 48);
        btnSendCode.TabIndex = 1;
        btnSendCode.Text = "Gửi mã xác minh";
        btnSendCode.Type = MaterialButton.MaterialButtonType.Contained;
        btnSendCode.UseAccentColor = false;
        btnSendCode.Click += btnSendCode_Click;

        // flpBackStep1
        flpBackStep1.Anchor = AnchorStyles.None;
        flpBackStep1.AutoSize = true;
        flpBackStep1.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        flpBackStep1.Controls.Add(picBackIcon1);
        flpBackStep1.Controls.Add(lnkBackToLogin);
        flpBackStep1.Margin = new Padding(0);
        flpBackStep1.Name = "flpBackStep1";
        flpBackStep1.WrapContents = false;

        // picBackIcon1
        picBackIcon1.AccessibleName = "Quay lại đăng nhập";
        picBackIcon1.Cursor = Cursors.Hand;
        picBackIcon1.Margin = new Padding(0, 2, 6, 0);
        picBackIcon1.Name = "picBackIcon1";
        picBackIcon1.Size = new Size(16, 16);
        picBackIcon1.SizeMode = PictureBoxSizeMode.Zoom;
        picBackIcon1.TabStop = false;
        picBackIcon1.Click += picBackToLogin_Click;

        // lnkBackToLogin
        lnkBackToLogin.ActiveLinkColor = Color.FromArgb(48, 63, 159);
        lnkBackToLogin.AutoSize = true;
        lnkBackToLogin.Font = new Font("Segoe UI", 9.5F, FontStyle.Bold);
        lnkBackToLogin.LinkBehavior = LinkBehavior.HoverUnderline;
        lnkBackToLogin.LinkColor = Color.FromArgb(63, 81, 181);
        lnkBackToLogin.Margin = new Padding(0);
        lnkBackToLogin.Name = "lnkBackToLogin";
        lnkBackToLogin.TabIndex = 2;
        lnkBackToLogin.Text = "Quay lại đăng nhập";
        lnkBackToLogin.LinkClicked += lnkBackToLogin_LinkClicked;

        // pnlStepReset (Step 2: Verify code and set a new password)
        pnlStepReset.AutoSize = true;
        pnlStepReset.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        pnlStepReset.ColumnCount = 1;
        pnlStepReset.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 324F));
        pnlStepReset.Controls.Add(lblResetTitle, 0, 0);
        pnlStepReset.Controls.Add(lblResetSubtitle, 0, 1);
        pnlStepReset.Controls.Add(txtVerificationCode, 0, 2);
        pnlStepReset.Controls.Add(lnkResendCode, 0, 3);
        pnlStepReset.Controls.Add(txtNewPassword, 0, 4);
        pnlStepReset.Controls.Add(txtConfirmPassword, 0, 5);
        pnlStepReset.Controls.Add(lblResetError, 0, 6);
        pnlStepReset.Controls.Add(btnResetPassword, 0, 7);
        pnlStepReset.Controls.Add(tblResetFooter, 0, 8);
        pnlStepReset.Margin = new Padding(0);
        pnlStepReset.Name = "pnlStepReset";
        pnlStepReset.Padding = new Padding(28);
        pnlStepReset.RowCount = 9;
        pnlStepReset.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlStepReset.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlStepReset.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlStepReset.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlStepReset.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlStepReset.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlStepReset.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlStepReset.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlStepReset.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlStepReset.TabIndex = 1;
        pnlStepReset.Visible = false;

        // lblResetTitle
        lblResetTitle.AutoSize = true;
        lblResetTitle.Dock = DockStyle.Fill;
        lblResetTitle.Font = new Font("Segoe UI Semibold", 22F, FontStyle.Bold);
        lblResetTitle.ForeColor = Color.FromArgb(26, 32, 44);
        lblResetTitle.Margin = new Padding(0, 0, 0, 6);
        lblResetTitle.Name = "lblResetTitle";
        lblResetTitle.Text = "Đặt lại mật khẩu";

        // lblResetSubtitle
        lblResetSubtitle.AutoSize = true;
        lblResetSubtitle.Dock = DockStyle.Fill;
        lblResetSubtitle.Font = new Font("Segoe UI", 10F, FontStyle.Regular);
        lblResetSubtitle.ForeColor = Color.FromArgb(100, 116, 139);
        lblResetSubtitle.Margin = new Padding(0, 0, 0, 20);
        lblResetSubtitle.Name = "lblResetSubtitle";
        lblResetSubtitle.Text = "Nhập mã 6 chữ số đã gửi đến email của bạn và tạo mật khẩu mới.";

        // txtVerificationCode
        txtVerificationCode.AccessibleName = "Mã xác minh";
        txtVerificationCode.Dock = DockStyle.Fill;
        txtVerificationCode.Font = new Font("Segoe UI", 10.5F, FontStyle.Regular);
        txtVerificationCode.Hint = "Mã xác minh *";
        txtVerificationCode.Margin = new Padding(0, 0, 0, 4);
        txtVerificationCode.MaxLength = 6;
        txtVerificationCode.Name = "txtVerificationCode";
        txtVerificationCode.Size = new Size(380, 48);
        txtVerificationCode.TabIndex = 0;
        txtVerificationCode.TextChanged += StepResetInput_TextChanged;

        // lnkResendCode
        lnkResendCode.ActiveLinkColor = Color.FromArgb(48, 63, 159);
        lnkResendCode.Anchor = AnchorStyles.Right;
        lnkResendCode.AutoSize = true;
        lnkResendCode.Font = new Font("Segoe UI", 9.5F, FontStyle.Regular);
        lnkResendCode.LinkBehavior = LinkBehavior.HoverUnderline;
        lnkResendCode.LinkColor = Color.FromArgb(63, 81, 181);
        lnkResendCode.Margin = new Padding(0, 0, 0, 12);
        lnkResendCode.Name = "lnkResendCode";
        lnkResendCode.TabIndex = 1;
        lnkResendCode.Text = "Gửi lại mã";
        lnkResendCode.LinkClicked += lnkResendCode_LinkClicked;

        // txtNewPassword
        txtNewPassword.AccessibleDescription = "Mật khẩu đang ẩn. Nhấn biểu tượng con mắt để hiện.";
        txtNewPassword.AccessibleName = "Mật khẩu mới";
        txtNewPassword.Dock = DockStyle.Fill;
        txtNewPassword.Font = new Font("Segoe UI", 10.5F, FontStyle.Regular);
        txtNewPassword.Hint = "Mật khẩu mới *";
        txtNewPassword.Margin = new Padding(0, 0, 0, 12);
        txtNewPassword.Name = "txtNewPassword";
        txtNewPassword.Size = new Size(380, 48);
        txtNewPassword.TabIndex = 2;
        txtNewPassword.UseSystemPasswordChar = true;
        txtNewPassword.TextChanged += StepResetInput_TextChanged;
        txtNewPassword.TrailingIconClick += txtNewPassword_TrailingIconClick;

        // txtConfirmPassword
        txtConfirmPassword.AccessibleDescription = "Mật khẩu đang ẩn. Nhấn biểu tượng con mắt để hiện.";
        txtConfirmPassword.AccessibleName = "Nhập lại mật khẩu";
        txtConfirmPassword.Dock = DockStyle.Fill;
        txtConfirmPassword.Font = new Font("Segoe UI", 10.5F, FontStyle.Regular);
        txtConfirmPassword.Hint = "Nhập lại mật khẩu *";
        txtConfirmPassword.Margin = new Padding(0, 0, 0, 12);
        txtConfirmPassword.Name = "txtConfirmPassword";
        txtConfirmPassword.Size = new Size(380, 48);
        txtConfirmPassword.TabIndex = 3;
        txtConfirmPassword.UseSystemPasswordChar = true;
        txtConfirmPassword.TextChanged += StepResetInput_TextChanged;
        txtConfirmPassword.TrailingIconClick += txtConfirmPassword_TrailingIconClick;

        // lblResetError
        lblResetError.AccessibleRole = AccessibleRole.Alert;
        lblResetError.AutoSize = true;
        lblResetError.Dock = DockStyle.Fill;
        lblResetError.Font = new Font("Segoe UI", 9F, FontStyle.Regular);
        lblResetError.ForeColor = Color.FromArgb(211, 47, 47);
        lblResetError.Margin = new Padding(0, 0, 0, 10);
        lblResetError.Name = "lblResetError";
        lblResetError.Visible = false;

        // btnResetPassword
        btnResetPassword.AutoSize = false;
        btnResetPassword.CharacterCasing = MaterialButton.CharacterCasingEnum.Normal;
        btnResetPassword.Dock = DockStyle.Fill;
        btnResetPassword.HighEmphasis = true;
        btnResetPassword.Margin = new Padding(0, 2, 0, 18);
        btnResetPassword.Name = "btnResetPassword";
        btnResetPassword.Size = new Size(324, 48);
        btnResetPassword.TabIndex = 4;
        btnResetPassword.Text = "Đặt lại mật khẩu";
        btnResetPassword.Type = MaterialButton.MaterialButtonType.Contained;
        btnResetPassword.UseAccentColor = false;
        btnResetPassword.Click += btnResetPassword_Click;

        // tblResetFooter (Change email on left, back to sign in on right)
        tblResetFooter.AutoSize = true;
        tblResetFooter.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        tblResetFooter.ColumnCount = 2;
        tblResetFooter.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
        tblResetFooter.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
        tblResetFooter.Controls.Add(lnkChangeEmail, 0, 0);
        tblResetFooter.Controls.Add(flpBackStep2, 1, 0);
        tblResetFooter.Dock = DockStyle.Fill;
        tblResetFooter.Margin = new Padding(0);
        tblResetFooter.Name = "tblResetFooter";
        tblResetFooter.RowCount = 1;
        tblResetFooter.RowStyles.Add(new RowStyle(SizeType.AutoSize));

        // lnkChangeEmail
        lnkChangeEmail.ActiveLinkColor = Color.FromArgb(48, 63, 159);
        lnkChangeEmail.Anchor = AnchorStyles.Left;
        lnkChangeEmail.AutoSize = true;
        lnkChangeEmail.Font = new Font("Segoe UI", 9.5F, FontStyle.Regular);
        lnkChangeEmail.LinkBehavior = LinkBehavior.HoverUnderline;
        lnkChangeEmail.LinkColor = Color.FromArgb(63, 81, 181);
        lnkChangeEmail.Margin = new Padding(0);
        lnkChangeEmail.Name = "lnkChangeEmail";
        lnkChangeEmail.TabIndex = 5;
        lnkChangeEmail.Text = "Đổi email";
        lnkChangeEmail.LinkClicked += lnkChangeEmail_LinkClicked;

        // flpBackStep2
        flpBackStep2.Anchor = AnchorStyles.Right;
        flpBackStep2.AutoSize = true;
        flpBackStep2.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        flpBackStep2.Controls.Add(picBackIcon2);
        flpBackStep2.Controls.Add(lnkBackToLoginReset);
        flpBackStep2.Margin = new Padding(0);
        flpBackStep2.Name = "flpBackStep2";
        flpBackStep2.WrapContents = false;

        // picBackIcon2
        picBackIcon2.AccessibleName = "Quay lại đăng nhập";
        picBackIcon2.Cursor = Cursors.Hand;
        picBackIcon2.Margin = new Padding(0, 2, 6, 0);
        picBackIcon2.Name = "picBackIcon2";
        picBackIcon2.Size = new Size(16, 16);
        picBackIcon2.SizeMode = PictureBoxSizeMode.Zoom;
        picBackIcon2.TabStop = false;
        picBackIcon2.Click += picBackToLogin_Click;

        // lnkBackToLoginReset
        lnkBackToLoginReset.ActiveLinkColor = Color.FromArgb(48, 63, 159);
        lnkBackToLoginReset.AutoSize = true;
        lnkBackToLoginReset.Font = new Font("Segoe UI", 9.5F, FontStyle.Bold);
        lnkBackToLoginReset.LinkBehavior = LinkBehavior.HoverUnderline;
        lnkBackToLoginReset.LinkColor = Color.FromArgb(63, 81, 181);
        lnkBackToLoginReset.Margin = new Padding(0);
        lnkBackToLoginReset.Name = "lnkBackToLoginReset";
        lnkBackToLoginReset.TabIndex = 6;
        lnkBackToLoginReset.Text = "Quay lại đăng nhập";
        lnkBackToLoginReset.LinkClicked += lnkBackToLogin_LinkClicked;

        // ForgotPasswordForm
        AcceptButton = btnSendCode;
        AutoScaleDimensions = new SizeF(96F, 96F);
        AutoScaleMode = AutoScaleMode.Dpi;
        ClientSize = new Size(1080, 660);
        Controls.Add(tblMain);
        MaximizeBox = true;
        MinimizeBox = true;
        MinimumSize = new Size(900, 560);
        Name = "ForgotPasswordForm";
        Sizable = true;
        StartPosition = FormStartPosition.CenterScreen;
        Text = "Hermes - Quên mật khẩu";

        tblMain.ResumeLayout(false);
        pnlRightSide.ResumeLayout(false);
        pnlRightSide.PerformLayout();
        pnlStepEmail.ResumeLayout(false);
        pnlStepEmail.PerformLayout();
        flpBackStep1.ResumeLayout(false);
        flpBackStep1.PerformLayout();
        ((ISupportInitialize)picBackIcon1).EndInit();
        pnlStepReset.ResumeLayout(false);
        pnlStepReset.PerformLayout();
        tblResetFooter.ResumeLayout(false);
        tblResetFooter.PerformLayout();
        flpBackStep2.ResumeLayout(false);
        flpBackStep2.PerformLayout();
        ((ISupportInitialize)picBackIcon2).EndInit();
        ResumeLayout(false);
    }
}
