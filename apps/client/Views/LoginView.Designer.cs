namespace client.Views;

partial class LoginView
{
    private System.ComponentModel.IContainer components = null;
    private client.Controls.DoubleBufferedPanel _formCard;
    private Label _headingLabel;
    private client.Controls.RoundedTextBox _identifierInput;
    private client.Controls.RoundedTextBox _passwordInput;
    private Label _validationLabel;
    private client.Controls.PillButton _loginButton;
    private LinkLabel _forgotPasswordLink;
    private Panel _actionSpacer;
    private client.Controls.PillButton _createAccountButton;

    protected override void Dispose(bool disposing)
    {
        if (disposing && (components != null))
        {
            components.Dispose();
        }

        base.Dispose(disposing);
    }

    private void InitializeComponent()
    {
        components = new System.ComponentModel.Container();
        _formCard = new client.Controls.DoubleBufferedPanel();
        _headingLabel = new Label();
        _identifierInput = new client.Controls.RoundedTextBox();
        _passwordInput = new client.Controls.RoundedTextBox();
        _validationLabel = new Label();
        _loginButton = new client.Controls.PillButton();
        _forgotPasswordLink = new LinkLabel();
        _actionSpacer = new Panel();
        _createAccountButton = new client.Controls.PillButton();

        _formCard.SuspendLayout();
        SuspendLayout();

        // _headingLabel
        _headingLabel.AccessibleName = "Đăng nhập vào Hermes";
        _headingLabel.AutoSize = false;
        _headingLabel.BackColor = Color.White;
        _headingLabel.Font = new Font("Segoe UI", 16.5F, FontStyle.Bold, GraphicsUnit.Point);
        _headingLabel.ForeColor = Color.FromArgb(17, 24, 39);
        _headingLabel.Location = new Point(0, 0);
        _headingLabel.Name = "_headingLabel";
        _headingLabel.Size = new Size(420, 36);
        _headingLabel.TabIndex = 0;
        _headingLabel.Text = "Đăng nhập vào Hermes";
        _headingLabel.TextAlign = ContentAlignment.MiddleLeft;

        // _identifierInput
        _identifierInput.AccessibleName = "Email hoặc số điện thoại";
        _identifierInput.IsPasswordField = false;
        _identifierInput.LeadingIconName = "mail";
        _identifierInput.Location = new Point(0, 56);
        _identifierInput.Name = "_identifierInput";
        _identifierInput.PlaceholderText = "Email hoặc số điện thoại";
        _identifierInput.Size = new Size(420, 46);
        _identifierInput.TabIndex = 1;
        _identifierInput.EnterPressed += HandleInputEnterPressed;
        _identifierInput.TextChanged += HandleInputTextChanged;

        // _passwordInput
        _passwordInput.AccessibleName = "Mật khẩu";
        _passwordInput.IsPasswordField = true;
        _passwordInput.LeadingIconName = "lock";
        _passwordInput.Location = new Point(0, 116);
        _passwordInput.Name = "_passwordInput";
        _passwordInput.PlaceholderText = "Mật khẩu";
        _passwordInput.Size = new Size(420, 46);
        _passwordInput.TabIndex = 2;
        _passwordInput.EnterPressed += HandleInputEnterPressed;
        _passwordInput.TextChanged += HandleInputTextChanged;

        // _validationLabel
        _validationLabel.AccessibleName = "Thông báo xác thực";
        _validationLabel.AutoSize = false;
        _validationLabel.BackColor = Color.White;
        _validationLabel.Font = new Font("Segoe UI", 9.5F, FontStyle.Regular, GraphicsUnit.Point);
        _validationLabel.ForeColor = Color.FromArgb(198, 40, 40);
        _validationLabel.Location = new Point(0, 170);
        _validationLabel.Name = "_validationLabel";
        _validationLabel.Size = new Size(420, 22);
        _validationLabel.TabIndex = 3;
        _validationLabel.Text = string.Empty;
        _validationLabel.TextAlign = ContentAlignment.MiddleLeft;
        _validationLabel.Visible = false;

        // _loginButton
        _loginButton.AccessibleName = "Đăng nhập";
        _loginButton.Location = new Point(0, 180);
        _loginButton.Name = "_loginButton";
        _loginButton.Size = new Size(420, 46);
        _loginButton.TabIndex = 4;
        _loginButton.Text = "Đăng nhập";
        _loginButton.Variant = client.Controls.PillButtonVariant.Filled;
        _loginButton.Click += HandleLoginClick;

        // _forgotPasswordLink
        _forgotPasswordLink.AccessibleName = "Quên mật khẩu?";
        _forgotPasswordLink.ActiveLinkColor = Color.FromArgb(74, 128, 232);
        _forgotPasswordLink.AutoSize = false;
        _forgotPasswordLink.BackColor = Color.White;
        _forgotPasswordLink.Cursor = Cursors.Hand;
        _forgotPasswordLink.Font = new Font("Segoe UI", 10F, FontStyle.Regular, GraphicsUnit.Point);
        _forgotPasswordLink.LinkBehavior = LinkBehavior.HoverUnderline;
        _forgotPasswordLink.LinkColor = Color.FromArgb(31, 41, 55);
        _forgotPasswordLink.Location = new Point(0, 238);
        _forgotPasswordLink.Name = "_forgotPasswordLink";
        _forgotPasswordLink.Size = new Size(420, 32);
        _forgotPasswordLink.TabIndex = 5;
        _forgotPasswordLink.TabStop = true;
        _forgotPasswordLink.Text = "Quên mật khẩu?";
        _forgotPasswordLink.TextAlign = ContentAlignment.MiddleCenter;
        _forgotPasswordLink.VisitedLinkColor = Color.FromArgb(31, 41, 55);
        _forgotPasswordLink.LinkClicked += HandleForgotPasswordLinkClicked;

        // _actionSpacer
        _actionSpacer.BackColor = Color.White;
        _actionSpacer.Location = new Point(0, 270);
        _actionSpacer.Name = "_actionSpacer";
        _actionSpacer.Size = new Size(420, 38);
        _actionSpacer.TabIndex = 6;
        _actionSpacer.TabStop = false;

        // _createAccountButton
        _createAccountButton.AccessibleName = "Tạo tài khoản mới";
        _createAccountButton.Location = new Point(0, 308);
        _createAccountButton.Name = "_createAccountButton";
        _createAccountButton.Size = new Size(420, 46);
        _createAccountButton.TabIndex = 7;
        _createAccountButton.Text = "Tạo tài khoản mới";
        _createAccountButton.Variant = client.Controls.PillButtonVariant.Outlined;
        _createAccountButton.Click += HandleCreateAccountClick;

        // _formCard
        _formCard.BackColor = Color.White;
        _formCard.Controls.Add(_headingLabel);
        _formCard.Controls.Add(_identifierInput);
        _formCard.Controls.Add(_passwordInput);
        _formCard.Controls.Add(_validationLabel);
        _formCard.Controls.Add(_loginButton);
        _formCard.Controls.Add(_forgotPasswordLink);
        _formCard.Controls.Add(_actionSpacer);
        _formCard.Controls.Add(_createAccountButton);
        _formCard.Location = new Point(70, 153);
        _formCard.Name = "_formCard";
        _formCard.Size = new Size(420, 354);
        _formCard.TabIndex = 0;

        // LoginView
        AutoScaleMode = AutoScaleMode.Dpi;
        AutoScroll = true;
        BackColor = Color.White;
        Controls.Add(_formCard);
        Name = "LoginView";
        Size = new Size(560, 660);

        _formCard.ResumeLayout(false);
        ResumeLayout(false);
    }
}
