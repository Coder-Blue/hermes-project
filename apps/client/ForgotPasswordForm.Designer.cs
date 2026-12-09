using System.ComponentModel;

using MaterialSkin.Controls;

namespace client;

partial class ForgotPasswordForm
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

    // Step 1: Request verification code
    private TableLayoutPanel pnlStepEmail;
    private Label lblEmailTitle;
    private Label lblEmailSubtitle;
    private MaterialTextBox2 txtEmail;
    private Label lblEmailError;
    private MaterialButton btnSendCode;
    private FlowLayoutPanel flpBackStep1;
    private PictureBox picBackIcon1;
    private LinkLabel lnkBackToLogin;

    // Step 2: Verify code & set new password
    private TableLayoutPanel pnlStepReset;
    private Label lblResetTitle;
    private Label lblResetSubtitle;
    private MaterialTextBox2 txtVerificationCode;
    private LinkLabel lnkResendCode;
    private MaterialTextBox2 txtNewPassword;
    private MaterialTextBox2 txtConfirmPassword;
    private Label lblResetError;
    private MaterialButton btnResetPassword;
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
        pnlAppPreview = new Panel();
        pnlPlaceholderHost = new TableLayoutPanel();
        pnlPlaceholderInfo = new TableLayoutPanel();
        picPlaceholderIcon = new PictureBox();
        lblAppPreviewPlaceholder = new Label();
        picAppPreview = new PictureBox();
        pnlRightSide = new Panel();
        pnlStepEmail = new TableLayoutPanel();
        lblEmailTitle = new Label();
        lblEmailSubtitle = new Label();
        txtEmail = new MaterialTextBox2();
        lblEmailError = new Label();
        btnSendCode = new MaterialButton();
        flpBackStep1 = new FlowLayoutPanel();
        picBackIcon1 = new PictureBox();
        lnkBackToLogin = new LinkLabel();
        pnlStepReset = new TableLayoutPanel();
        lblResetTitle = new Label();
        lblResetSubtitle = new Label();
        txtVerificationCode = new MaterialTextBox2();
        lnkResendCode = new LinkLabel();
        txtNewPassword = new MaterialTextBox2();
        txtConfirmPassword = new MaterialTextBox2();
        lblResetError = new Label();
        btnResetPassword = new MaterialButton();
        tblResetFooter = new TableLayoutPanel();
        lnkChangeEmail = new LinkLabel();
        flpBackStep2 = new FlowLayoutPanel();
        picBackIcon2 = new PictureBox();
        lnkBackToLoginReset = new LinkLabel();

        tblMain.SuspendLayout();
        pnlAppPreview.SuspendLayout();
        pnlPlaceholderHost.SuspendLayout();
        pnlPlaceholderInfo.SuspendLayout();
        ((ISupportInitialize)picPlaceholderIcon).BeginInit();
        ((ISupportInitialize)picAppPreview).BeginInit();
        pnlRightSide.SuspendLayout();
        pnlStepEmail.SuspendLayout();
        flpBackStep1.SuspendLayout();
        ((ISupportInitialize)picBackIcon1).BeginInit();
        pnlStepReset.SuspendLayout();
        tblResetFooter.SuspendLayout();
        flpBackStep2.SuspendLayout();
        ((ISupportInitialize)picBackIcon2).BeginInit();
        SuspendLayout();

        // tblMain (50% Left App Preview / 50% Right Recovery Form)
        tblMain.ColumnCount = 2;
        tblMain.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50F));
        tblMain.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50F));
        tblMain.Controls.Add(pnlAppPreview, 0, 0);
        tblMain.Controls.Add(pnlRightSide, 1, 0);
        tblMain.Dock = DockStyle.Fill;
        tblMain.Margin = new Padding(0);
        tblMain.Name = "tblMain";
        tblMain.RowCount = 1;
        tblMain.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
        tblMain.TabIndex = 0;

        // pnlAppPreview
        pnlAppPreview.BackColor = Color.FromArgb(241, 245, 249);
        pnlAppPreview.Controls.Add(picAppPreview);
        pnlAppPreview.Controls.Add(pnlPlaceholderHost);
        pnlAppPreview.Dock = DockStyle.Fill;
        pnlAppPreview.Margin = new Padding(0);
        pnlAppPreview.Name = "pnlAppPreview";
        pnlAppPreview.Padding = new Padding(24);
        pnlAppPreview.TabIndex = 0;

        // picAppPreview
        picAppPreview.BackColor = Color.Transparent;
        picAppPreview.Dock = DockStyle.Fill;
        picAppPreview.Margin = new Padding(0);
        picAppPreview.Name = "picAppPreview";
        picAppPreview.SizeMode = PictureBoxSizeMode.Zoom;
        picAppPreview.TabStop = false;
        picAppPreview.Visible = false;

        // pnlPlaceholderHost
        pnlPlaceholderHost.BackColor = Color.FromArgb(241, 245, 249);
        pnlPlaceholderHost.ColumnCount = 1;
        pnlPlaceholderHost.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
        pnlPlaceholderHost.Controls.Add(pnlPlaceholderInfo, 0, 0);
        pnlPlaceholderHost.Dock = DockStyle.Fill;
        pnlPlaceholderHost.Margin = new Padding(0);
        pnlPlaceholderHost.Name = "pnlPlaceholderHost";
        pnlPlaceholderHost.RowCount = 1;
        pnlPlaceholderHost.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

        // pnlPlaceholderInfo
        pnlPlaceholderInfo.Anchor = AnchorStyles.None;
        pnlPlaceholderInfo.AutoSize = true;
        pnlPlaceholderInfo.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        pnlPlaceholderInfo.ColumnCount = 1;
        pnlPlaceholderInfo.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
        pnlPlaceholderInfo.Controls.Add(picPlaceholderIcon, 0, 0);
        pnlPlaceholderInfo.Controls.Add(lblAppPreviewPlaceholder, 0, 1);
        pnlPlaceholderInfo.Margin = new Padding(0);
        pnlPlaceholderInfo.Name = "pnlPlaceholderInfo";
        pnlPlaceholderInfo.RowCount = 2;
        pnlPlaceholderInfo.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlPlaceholderInfo.RowStyles.Add(new RowStyle(SizeType.AutoSize));

        // picPlaceholderIcon
        picPlaceholderIcon.Anchor = AnchorStyles.None;
        picPlaceholderIcon.Margin = new Padding(0, 0, 0, 12);
        picPlaceholderIcon.Name = "picPlaceholderIcon";
        picPlaceholderIcon.Size = new Size(48, 48);
        picPlaceholderIcon.SizeMode = PictureBoxSizeMode.CenterImage;
        picPlaceholderIcon.TabStop = false;

        // lblAppPreviewPlaceholder
        lblAppPreviewPlaceholder.Anchor = AnchorStyles.None;
        lblAppPreviewPlaceholder.AutoSize = true;
        lblAppPreviewPlaceholder.Margin = new Padding(6, 0, 6, 0);
        lblAppPreviewPlaceholder.Name = "lblAppPreviewPlaceholder";
        lblAppPreviewPlaceholder.Text = "App Preview Image Placeholder";
        lblAppPreviewPlaceholder.TextAlign = ContentAlignment.MiddleCenter;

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
        pnlStepEmail.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 380F));
        pnlStepEmail.Controls.Add(lblEmailTitle, 0, 0);
        pnlStepEmail.Controls.Add(lblEmailSubtitle, 0, 1);
        pnlStepEmail.Controls.Add(txtEmail, 0, 2);
        pnlStepEmail.Controls.Add(lblEmailError, 0, 3);
        pnlStepEmail.Controls.Add(btnSendCode, 0, 4);
        pnlStepEmail.Controls.Add(flpBackStep1, 0, 5);
        pnlStepEmail.Location = new Point(78, 120);
        pnlStepEmail.Margin = new Padding(0);
        pnlStepEmail.Name = "pnlStepEmail";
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
        lblEmailTitle.Margin = new Padding(0, 0, 0, 6);
        lblEmailTitle.Name = "lblEmailTitle";
        lblEmailTitle.Text = "Forgot Password?";

        // lblEmailSubtitle
        lblEmailSubtitle.AutoSize = true;
        lblEmailSubtitle.Dock = DockStyle.Fill;
        lblEmailSubtitle.Margin = new Padding(0, 0, 0, 22);
        lblEmailSubtitle.Name = "lblEmailSubtitle";
        lblEmailSubtitle.Text = "Enter your registered email address and we'll send you a verification code.";

        // txtEmail
        txtEmail.Dock = DockStyle.Fill;
        txtEmail.Hint = "Email *";
        txtEmail.Margin = new Padding(0, 0, 0, 12);
        txtEmail.Name = "txtEmail";
        txtEmail.Size = new Size(380, 48);
        txtEmail.TabIndex = 0;
        txtEmail.TextChanged += StepEmailInput_TextChanged;

        // lblEmailError
        lblEmailError.AutoSize = true;
        lblEmailError.Dock = DockStyle.Fill;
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
        btnSendCode.Size = new Size(380, 44);
        btnSendCode.TabIndex = 1;
        btnSendCode.Text = "Send Verification Code";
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
        lnkBackToLogin.LinkBehavior = LinkBehavior.HoverUnderline;
        lnkBackToLogin.LinkColor = Color.FromArgb(63, 81, 181);
        lnkBackToLogin.Margin = new Padding(0);
        lnkBackToLogin.Name = "lnkBackToLogin";
        lnkBackToLogin.TabIndex = 2;
        lnkBackToLogin.Text = "Back to Sign In";
        lnkBackToLogin.LinkClicked += lnkBackToLogin_LinkClicked;

        // pnlStepReset (Step 2: Verify code & set new password)
        pnlStepReset.AutoSize = true;
        pnlStepReset.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        pnlStepReset.ColumnCount = 1;
        pnlStepReset.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 380F));
        pnlStepReset.Controls.Add(lblResetTitle, 0, 0);
        pnlStepReset.Controls.Add(lblResetSubtitle, 0, 1);
        pnlStepReset.Controls.Add(txtVerificationCode, 0, 2);
        pnlStepReset.Controls.Add(lnkResendCode, 0, 3);
        pnlStepReset.Controls.Add(txtNewPassword, 0, 4);
        pnlStepReset.Controls.Add(txtConfirmPassword, 0, 5);
        pnlStepReset.Controls.Add(lblResetError, 0, 6);
        pnlStepReset.Controls.Add(btnResetPassword, 0, 7);
        pnlStepReset.Controls.Add(tblResetFooter, 0, 8);
        pnlStepReset.Location = new Point(78, 80);
        pnlStepReset.Margin = new Padding(0);
        pnlStepReset.Name = "pnlStepReset";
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
        lblResetTitle.Margin = new Padding(0, 0, 0, 6);
        lblResetTitle.Name = "lblResetTitle";
        lblResetTitle.Text = "Reset Password";

        // lblResetSubtitle
        lblResetSubtitle.AutoSize = true;
        lblResetSubtitle.Dock = DockStyle.Fill;
        lblResetSubtitle.Margin = new Padding(0, 0, 0, 20);
        lblResetSubtitle.Name = "lblResetSubtitle";
        lblResetSubtitle.Text = "Enter the 6-digit code sent to your email and create a new password.";

        // txtVerificationCode
        txtVerificationCode.Dock = DockStyle.Fill;
        txtVerificationCode.Hint = "Verification Code *";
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
        lnkResendCode.LinkBehavior = LinkBehavior.HoverUnderline;
        lnkResendCode.LinkColor = Color.FromArgb(63, 81, 181);
        lnkResendCode.Margin = new Padding(0, 0, 0, 12);
        lnkResendCode.Name = "lnkResendCode";
        lnkResendCode.TabIndex = 1;
        lnkResendCode.Text = "Resend code";
        lnkResendCode.LinkClicked += lnkResendCode_LinkClicked;

        // txtNewPassword
        txtNewPassword.Dock = DockStyle.Fill;
        txtNewPassword.Hint = "New Password *";
        txtNewPassword.Margin = new Padding(0, 0, 0, 12);
        txtNewPassword.Name = "txtNewPassword";
        txtNewPassword.Size = new Size(380, 48);
        txtNewPassword.TabIndex = 2;
        txtNewPassword.UseSystemPasswordChar = true;
        txtNewPassword.TextChanged += StepResetInput_TextChanged;
        txtNewPassword.TrailingIconClick += txtNewPassword_TrailingIconClick;

        // txtConfirmPassword
        txtConfirmPassword.Dock = DockStyle.Fill;
        txtConfirmPassword.Hint = "Confirm Password *";
        txtConfirmPassword.Margin = new Padding(0, 0, 0, 12);
        txtConfirmPassword.Name = "txtConfirmPassword";
        txtConfirmPassword.Size = new Size(380, 48);
        txtConfirmPassword.TabIndex = 3;
        txtConfirmPassword.UseSystemPasswordChar = true;
        txtConfirmPassword.TextChanged += StepResetInput_TextChanged;
        txtConfirmPassword.TrailingIconClick += txtConfirmPassword_TrailingIconClick;

        // lblResetError
        lblResetError.AutoSize = true;
        lblResetError.Dock = DockStyle.Fill;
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
        btnResetPassword.Size = new Size(380, 44);
        btnResetPassword.TabIndex = 4;
        btnResetPassword.Text = "Reset Password";
        btnResetPassword.Type = MaterialButton.MaterialButtonType.Contained;
        btnResetPassword.UseAccentColor = false;
        btnResetPassword.Click += btnResetPassword_Click;

        // tblResetFooter (Change email on left, Back to Sign In on right)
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
        lnkChangeEmail.LinkBehavior = LinkBehavior.HoverUnderline;
        lnkChangeEmail.LinkColor = Color.FromArgb(63, 81, 181);
        lnkChangeEmail.Margin = new Padding(0);
        lnkChangeEmail.Name = "lnkChangeEmail";
        lnkChangeEmail.TabIndex = 5;
        lnkChangeEmail.Text = "Change email";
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
        lnkBackToLoginReset.LinkBehavior = LinkBehavior.HoverUnderline;
        lnkBackToLoginReset.LinkColor = Color.FromArgb(63, 81, 181);
        lnkBackToLoginReset.Margin = new Padding(0);
        lnkBackToLoginReset.Name = "lnkBackToLoginReset";
        lnkBackToLoginReset.TabIndex = 6;
        lnkBackToLoginReset.Text = "Back to Sign In";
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
        Text = "Hermes - Forgot Password";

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
