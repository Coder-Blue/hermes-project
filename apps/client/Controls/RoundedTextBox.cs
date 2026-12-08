using System.ComponentModel;
using System.Drawing.Drawing2D;

using client.Helpers;
using client.Theme;

namespace client.Controls;

public sealed class RoundedTextBox : UserControl
{
    private const int LogicalCornerRadius = 10;
    private const int LogicalIconSize = 18;

    private readonly Font _inputFont;
    private readonly CueTextBox _textBox;
    private readonly PasswordToggleButton _toggleButton;

    private Bitmap? _leadingIconBitmap;
    private Color _leadingIconRenderedColor;
    private float _leadingIconRenderedDpi;
    private bool _isHovered;
    private bool _isFocused;

    public RoundedTextBox()
    {
        AutoScaleMode = AutoScaleMode.Dpi;
        DoubleBuffered = true;
        SetStyle(
            ControlStyles.AllPaintingInWmPaint
            | ControlStyles.OptimizedDoubleBuffer
            | ControlStyles.ResizeRedraw
            | ControlStyles.UserPaint,
            true);

        BackColor = HermesPalette.SurfaceWhite;
        Cursor = Cursors.IBeam;

        _inputFont = new Font(HermesPalette.FontFamilyName, 10.5f, FontStyle.Regular, GraphicsUnit.Point);
        _textBox = new CueTextBox
        {
            BorderStyle = BorderStyle.None,
            BackColor = HermesPalette.SurfaceWhite,
            ForeColor = HermesPalette.HeadingText,
            Font = _inputFont,
            TabIndex = 0,
        };

        _textBox.GotFocus += HandleInnerGotFocus;
        _textBox.LostFocus += HandleInnerLostFocus;
        _textBox.TextChanged += HandleInnerTextChanged;
        _textBox.KeyDown += HandleInnerKeyDown;
        _textBox.MouseEnter += HandleChildMouseEnter;
        _textBox.MouseLeave += HandleChildMouseLeave;

        _toggleButton = new PasswordToggleButton
        {
            Visible = false,
            TabIndex = 1,
            TabStop = true,
            AccessibleName = "Hiện mật khẩu",
        };
        _toggleButton.Click += HandleToggleClick;
        _toggleButton.MouseEnter += HandleChildMouseEnter;
        _toggleButton.MouseLeave += HandleChildMouseLeave;

        Controls.Add(_textBox);
        Controls.Add(_toggleButton);

        MinimumSize = new Size(160, 44);
        Size = new Size(380, 48);
        LayoutChildren();
    }

    public event EventHandler? EnterPressed;

    [DefaultValue("")]
    public string InputText
    {
        get => _textBox.Text;
        set => _textBox.Text = value;
    }

    [DefaultValue("")]
    public string PlaceholderText
    {
        get => _textBox.CueText;
        set
        {
            _textBox.CueText = value ?? string.Empty;
            if (string.IsNullOrWhiteSpace(_textBox.AccessibleName))
            {
                _textBox.AccessibleName = value;
            }
        }
    }

    [DefaultValue("")]
    public string LeadingIconName
    {
        get => field;
        set
        {
            string normalized = value ?? string.Empty;
            if (field == normalized)
            {
                return;
            }

            field = normalized;
            InvalidateLeadingIcon();
            LayoutChildren();
            Invalidate();
        }
    } = string.Empty;

    [DefaultValue(false)]
    public bool IsPasswordField
    {
        get => field;
        set
        {
            if (field == value)
            {
                return;
            }

            field = value;
            if (!value)
            {
                IsPasswordVisible = false;
            }

            ApplyPasswordState();
            LayoutChildren();
            Invalidate();
        }
    }

    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    public bool IsPasswordVisible
    {
        get => field;
        private set
        {
            if (field == value)
            {
                return;
            }

            field = value;
            ApplyPasswordState();
        }
    }

    [Browsable(false)]
    public string ActiveTrailingIconName => IsPasswordVisible ? "eye-off" : "eye";

    public void TogglePasswordVisibility()
    {
        if (!IsPasswordField)
        {
            return;
        }

        int selectionStart = _textBox.SelectionStart;
        int selectionLength = _textBox.SelectionLength;

        IsPasswordVisible = !IsPasswordVisible;

        _textBox.SelectionStart = Math.Min(selectionStart, _textBox.TextLength);
        _textBox.SelectionLength = Math.Min(selectionLength, _textBox.TextLength - _textBox.SelectionStart);
    }

    public void FocusInput()
    {
        _textBox.Focus();
    }

    protected override void OnResize(EventArgs e)
    {
        base.OnResize(e);
        LayoutChildren();
    }

    protected override void OnFontChanged(EventArgs e)
    {
        base.OnFontChanged(e);
        LayoutChildren();
    }

    protected override void OnDpiChangedAfterParent(EventArgs e)
    {
        base.OnDpiChangedAfterParent(e);
        InvalidateLeadingIcon();
        _toggleButton.RefreshIconForDpi();
        LayoutChildren();
        Invalidate();
    }

    protected override void OnMouseEnter(EventArgs e)
    {
        base.OnMouseEnter(e);
        _isHovered = true;
        Invalidate();
    }

    protected override void OnMouseLeave(EventArgs e)
    {
        base.OnMouseLeave(e);
        UpdateHoverState();
    }

    protected override void OnMouseDown(MouseEventArgs e)
    {
        base.OnMouseDown(e);
        _textBox.Focus();
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        Graphics g = e.Graphics;
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.PixelOffsetMode = PixelOffsetMode.HighQuality;

        float borderWidth = HermesPalette.Scale(_isFocused ? 1.75f : 1.25f, DeviceDpi);
        float inset = borderWidth / 2f + 0.5f;
        RectangleF borderBounds = new(
            inset,
            inset,
            Math.Max(1f, Width - (inset * 2f) - 1f),
            Math.Max(1f, Height - (inset * 2f) - 1f));

        float cornerRadius = HermesPalette.Scale(LogicalCornerRadius, DeviceDpi);
        Color borderColor = _isFocused
            ? HermesPalette.PrimaryBlue
            : _isHovered
                ? HermesPalette.InputBorderHover
                : HermesPalette.InputBorder;

        using GraphicsPath path = GraphicsPathHelper.CreateRoundedRectangle(borderBounds, cornerRadius);
        using var fillBrush = new SolidBrush(HermesPalette.SurfaceWhite);
        using var borderPen = new Pen(borderColor, borderWidth);

        g.FillPath(fillBrush, path);
        g.DrawPath(borderPen, path);

        DrawLeadingIcon(g);
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            _leadingIconBitmap?.Dispose();
            _leadingIconBitmap = null;
            _inputFont.Dispose();
        }

        base.Dispose(disposing);
    }

    private void ApplyPasswordState()
    {
        _textBox.UseSystemPasswordChar = IsPasswordField && !IsPasswordVisible;
        _toggleButton.Visible = IsPasswordField;
        _toggleButton.IconName = ActiveTrailingIconName;
        _toggleButton.AccessibleName = IsPasswordVisible ? "Ẩn mật khẩu" : "Hiện mật khẩu";
    }

    private void LayoutChildren()
    {
        if (_textBox is null || _toggleButton is null)
        {
            return;
        }

        int horizontalPad = HermesPalette.ScaleInt(14, DeviceDpi);
        int iconGap = HermesPalette.ScaleInt(10, DeviceDpi);
        int iconSize = HermesPalette.ScaleInt(LogicalIconSize, DeviceDpi);

        int leftEdge = string.IsNullOrWhiteSpace(LeadingIconName)
            ? horizontalPad
            : horizontalPad + iconSize + iconGap;

        int toggleRightMargin = HermesPalette.ScaleInt(9, DeviceDpi);
        int toggleWidth = IsPasswordField ? HermesPalette.ScaleInt(30, DeviceDpi) : 0;
        int rightEdge = IsPasswordField
            ? Width - toggleWidth - toggleRightMargin - HermesPalette.ScaleInt(4, DeviceDpi)
            : Width - horizontalPad;

        int textWidth = Math.Max(40, rightEdge - leftEdge);
        int textHeight = _textBox.PreferredHeight;
        int textTop = Math.Max(4, (Height - textHeight) / 2);

        _textBox.Bounds = new Rectangle(leftEdge, textTop, textWidth, textHeight);

        if (IsPasswordField)
        {
            int toggleVerticalInset = HermesPalette.ScaleInt(8, DeviceDpi);
            int toggleHeight = Math.Max(20, Height - (toggleVerticalInset * 2));
            _toggleButton.Bounds = new Rectangle(
                Width - toggleWidth - toggleRightMargin,
                toggleVerticalInset,
                toggleWidth,
                toggleHeight);
        }
    }

    private void DrawLeadingIcon(Graphics g)
    {
        if (string.IsNullOrWhiteSpace(LeadingIconName))
        {
            return;
        }

        Color iconColor = _isFocused ? HermesPalette.PrimaryBlue : HermesPalette.IconMuted;
        EnsureLeadingIcon(iconColor);

        if (_leadingIconBitmap is null)
        {
            return;
        }

        int leftPad = HermesPalette.ScaleInt(14, DeviceDpi);
        int top = (Height - _leadingIconBitmap.Height) / 2;
        g.DrawImage(_leadingIconBitmap, leftPad, top, _leadingIconBitmap.Width, _leadingIconBitmap.Height);
    }

    private void EnsureLeadingIcon(Color targetColor)
    {
        if (_leadingIconBitmap is not null
            && _leadingIconRenderedColor == targetColor
            && Math.Abs(_leadingIconRenderedDpi - DeviceDpi) < 0.1f)
        {
            return;
        }

        _leadingIconBitmap?.Dispose();
        _leadingIconBitmap = SvgIconHelper.TryRenderIconForUi(LeadingIconName, targetColor, LogicalIconSize, DeviceDpi);
        _leadingIconRenderedColor = targetColor;
        _leadingIconRenderedDpi = DeviceDpi;
    }

    private void InvalidateLeadingIcon()
    {
        _leadingIconBitmap?.Dispose();
        _leadingIconBitmap = null;
    }

    private void HandleInnerGotFocus(object? sender, EventArgs e)
    {
        _isFocused = true;
        Invalidate();
    }

    private void HandleInnerLostFocus(object? sender, EventArgs e)
    {
        _isFocused = false;
        Invalidate();
    }

    private void HandleInnerTextChanged(object? sender, EventArgs e)
    {
        OnTextChanged(e);
    }

    private void HandleInnerKeyDown(object? sender, KeyEventArgs e)
    {
        if (e.KeyCode == Keys.Enter)
        {
            e.SuppressKeyPress = true;
            EnterPressed?.Invoke(this, EventArgs.Empty);
        }
    }

    private void HandleToggleClick(object? sender, EventArgs e)
    {
        TogglePasswordVisibility();
        _textBox.Focus();
    }

    private void HandleChildMouseEnter(object? sender, EventArgs e)
    {
        _isHovered = true;
        Invalidate();
    }

    private void HandleChildMouseLeave(object? sender, EventArgs e)
    {
        UpdateHoverState();
    }

    private void UpdateHoverState()
    {
        Point cursor = PointToClient(Cursor.Position);
        bool stillInside = ClientRectangle.Contains(cursor);
        if (_isHovered == stillInside)
        {
            return;
        }

        _isHovered = stillInside;
        Invalidate();
    }
}
