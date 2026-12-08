using System.ComponentModel;

using client.Controls;
using client.Theme;

namespace client.Views;

public sealed partial class LoginView : UserControl
{
    private const int LogicalMaxFormWidth = 420;
    private const int LogicalHorizontalPadding = 34;
    private const int LogicalVerticalPadding = 24;
    private const int LogicalControlHeight = 46;
    private const int LogicalHeadingHeight = 36;
    private const int LogicalForgotHeight = 32;
    private const int LogicalSpacerHeight = 38;

    private bool _isLayingOut;

    public LoginView()
    {
        InitializeComponent();

        DoubleBuffered = true;
        SetStyle(
            ControlStyles.AllPaintingInWmPaint
            | ControlStyles.OptimizedDoubleBuffer
            | ControlStyles.ResizeRedraw,
            true);

        HorizontalScroll.Enabled = false;
        HorizontalScroll.Visible = false;
        HorizontalScroll.Maximum = 0;

        ApplyThemeTokens();
        LayoutFormCard();
    }

    public event EventHandler<LoginSubmittedEventArgs>? LoginSubmitted;

    public event EventHandler? ForgotPasswordClicked;

    public event EventHandler? CreateAccountClicked;

    [Browsable(false)]
    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    public string Identifier
    {
        get => _identifierInput.InputText;
        set => _identifierInput.InputText = value;
    }

    [Browsable(false)]
    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    public string Password
    {
        get => _passwordInput.InputText;
        set => _passwordInput.InputText = value;
    }

    [Browsable(false)]
    public PillButton PrimaryActionButton => _loginButton;

    [Browsable(false)]
    public string ValidationMessage => _validationLabel.Visible ? _validationLabel.Text : string.Empty;

    public void TriggerLogin()
    {
        SubmitLogin();
    }

    public void TriggerForgotPassword()
    {
        ForgotPasswordClicked?.Invoke(this, EventArgs.Empty);
    }

    public void TriggerCreateAccount()
    {
        CreateAccountClicked?.Invoke(this, EventArgs.Empty);
    }

    public void ShowValidationMessage(string message)
    {
        _validationLabel.Text = message;
        _validationLabel.Visible = !string.IsNullOrWhiteSpace(message);
        LayoutFormCard();
    }

    protected override void OnResize(EventArgs e)
    {
        base.OnResize(e);
        LayoutFormCard();
    }

    protected override void OnDpiChangedAfterParent(EventArgs e)
    {
        base.OnDpiChangedAfterParent(e);
        LayoutFormCard();
    }

    private void ApplyThemeTokens()
    {
        BackColor = HermesPalette.SurfaceWhite;
        _formCard.BackColor = HermesPalette.SurfaceWhite;
        _headingLabel.ForeColor = HermesPalette.HeadingText;
        _validationLabel.ForeColor = HermesPalette.ValidationErrorText;
        _forgotPasswordLink.LinkColor = HermesPalette.LinkText;
        _forgotPasswordLink.VisitedLinkColor = HermesPalette.LinkText;
        _forgotPasswordLink.ActiveLinkColor = HermesPalette.PrimaryBlueHover;
    }

    private void LayoutFormCard()
    {
        if (_isLayingOut || _formCard is null || ClientSize.Width <= 0 || ClientSize.Height <= 0)
        {
            return;
        }

        _isLayingOut = true;
        try
        {
            int horizontalPad = HermesPalette.ScaleInt(LogicalHorizontalPadding, DeviceDpi);
            int verticalPad = HermesPalette.ScaleInt(LogicalVerticalPadding, DeviceDpi);
            int maxFormWidth = HermesPalette.ScaleInt(LogicalMaxFormWidth, DeviceDpi);

            int controlHeight = HermesPalette.ScaleInt(LogicalControlHeight, DeviceDpi);
            int forgotHeight = HermesPalette.ScaleInt(LogicalForgotHeight, DeviceDpi);
            int spacerHeight = HermesPalette.ScaleInt(LogicalSpacerHeight, DeviceDpi);

            int headingGap = HermesPalette.ScaleInt(20, DeviceDpi);
            int inputGap = HermesPalette.ScaleInt(14, DeviceDpi);
            int primaryButtonGap = HermesPalette.ScaleInt(18, DeviceDpi);
            int forgotGap = HermesPalette.ScaleInt(12, DeviceDpi);
            int validationGap = HermesPalette.ScaleInt(8, DeviceDpi);

            Size measuredHeading = TextRenderer.MeasureText(
                _headingLabel.Text,
                _headingLabel.Font,
                new Size(int.MaxValue, int.MaxValue),
                TextFormatFlags.SingleLine);
            int headingHeight = Math.Max(
                HermesPalette.ScaleInt(LogicalHeadingHeight, DeviceDpi),
                measuredHeading.Height + HermesPalette.ScaleInt(4, DeviceDpi));

            int tentativeWidth = Math.Max(180, Math.Min(maxFormWidth, Width - (horizontalPad * 2)));
            int validationHeight = MeasureValidationHeight(tentativeWidth);

            int contentHeight = headingHeight + headingGap
                + controlHeight + inputGap
                + controlHeight
                + (_validationLabel.Visible ? (validationGap * 2) + validationHeight : primaryButtonGap)
                + controlHeight + forgotGap
                + forgotHeight
                + spacerHeight
                + controlHeight;

            int requiredScrollHeight = contentHeight + (verticalPad * 2);
            bool needsVerticalScroll = requiredScrollHeight > Height;

            int availableWidth = needsVerticalScroll
                ? Math.Max(200, Width - SystemInformation.VerticalScrollBarWidth)
                : Width;
            int formWidth = Math.Max(180, Math.Min(maxFormWidth, availableWidth - (horizontalPad * 2)));

            if (_validationLabel.Visible && formWidth != tentativeWidth)
            {
                validationHeight = MeasureValidationHeight(formWidth);
                contentHeight = headingHeight + headingGap
                    + controlHeight + inputGap
                    + controlHeight
                    + (validationGap * 2) + validationHeight
                    + controlHeight + forgotGap
                    + forgotHeight
                    + spacerHeight
                    + controlHeight;
                requiredScrollHeight = contentHeight + (verticalPad * 2);
                needsVerticalScroll = requiredScrollHeight > Height;
            }

            int y = 0;

            _headingLabel.Bounds = new Rectangle(0, y, formWidth, headingHeight);
            y += headingHeight + headingGap;

            _identifierInput.Bounds = new Rectangle(0, y, formWidth, controlHeight);
            y += controlHeight + inputGap;

            _passwordInput.Bounds = new Rectangle(0, y, formWidth, controlHeight);
            y += controlHeight;

            if (_validationLabel.Visible)
            {
                y += validationGap;
                _validationLabel.Bounds = new Rectangle(0, y, formWidth, validationHeight);
                y += validationHeight + validationGap;
            }
            else
            {
                y += primaryButtonGap;
            }

            _loginButton.Bounds = new Rectangle(0, y, formWidth, controlHeight);
            y += controlHeight + forgotGap;

            _forgotPasswordLink.Bounds = new Rectangle(0, y, formWidth, forgotHeight);
            y += forgotHeight;

            _actionSpacer.Bounds = new Rectangle(0, y, formWidth, spacerHeight);
            y += spacerHeight;

            _createAccountButton.Bounds = new Rectangle(0, y, formWidth, controlHeight);

            int cardX = Math.Max(horizontalPad, (availableWidth - formWidth) / 2);
            int cardY = needsVerticalScroll
                ? verticalPad
                : (Height - contentHeight) / 2;

            // Update card bounds before scrollbars recalculate so horizontal scroll never triggers on shrink.
            int scrollOffsetY = needsVerticalScroll ? AutoScrollPosition.Y : 0;
            _formCard.Bounds = new Rectangle(cardX, cardY + scrollOffsetY, formWidth, contentHeight);

            if (needsVerticalScroll)
            {
                HorizontalScroll.Maximum = 0;
                HorizontalScroll.Visible = false;
                HorizontalScroll.Enabled = false;
                AutoScroll = true;
                AutoScrollMinSize = new Size(0, requiredScrollHeight);
            }
            else
            {
                AutoScrollMinSize = Size.Empty;
                AutoScroll = false;
                HorizontalScroll.Visible = false;
                VerticalScroll.Visible = false;
            }
        }
        finally
        {
            _isLayingOut = false;
        }
    }

    private int MeasureValidationHeight(int formWidth)
    {
        if (!_validationLabel.Visible || string.IsNullOrWhiteSpace(_validationLabel.Text))
        {
            return 0;
        }

        Size measured = TextRenderer.MeasureText(
            _validationLabel.Text,
            _validationLabel.Font,
            new Size(Math.Max(80, formWidth), int.MaxValue),
            TextFormatFlags.WordBreak | TextFormatFlags.TextBoxControl);
        return Math.Max(HermesPalette.ScaleInt(22, DeviceDpi), measured.Height + HermesPalette.ScaleInt(4, DeviceDpi));
    }

    private void SubmitLogin()
    {
        string identifier = Identifier.Trim();
        string password = Password;

        if (string.IsNullOrWhiteSpace(identifier))
        {
            ShowValidationMessage("Vui lòng nhập email hoặc số điện thoại.");
            _identifierInput.FocusInput();
            return;
        }

        if (string.IsNullOrEmpty(password))
        {
            ShowValidationMessage("Vui lòng nhập mật khẩu.");
            _passwordInput.FocusInput();
            return;
        }

        ShowValidationMessage(string.Empty);
        LoginSubmitted?.Invoke(this, new LoginSubmittedEventArgs(identifier, password));
    }

    private void HandleLoginClick(object? sender, EventArgs e)
    {
        SubmitLogin();
    }

    private void HandleInputEnterPressed(object? sender, EventArgs e)
    {
        SubmitLogin();
    }

    private void HandleInputTextChanged(object? sender, EventArgs e)
    {
        if (_validationLabel.Visible)
        {
            ShowValidationMessage(string.Empty);
        }
    }

    private void HandleForgotPasswordLinkClicked(object? sender, LinkLabelLinkClickedEventArgs e)
    {
        TriggerForgotPassword();
    }

    private void HandleCreateAccountClick(object? sender, EventArgs e)
    {
        TriggerCreateAccount();
    }
}
