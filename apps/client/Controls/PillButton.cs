using System.ComponentModel;
using System.Drawing.Drawing2D;
using System.Drawing.Text;

using client.Helpers;
using client.Theme;

namespace client.Controls;

public enum PillButtonVariant
{
    Filled,
    Outlined,
}

public sealed class PillButton : Control, IButtonControl
{
    private readonly Font _defaultFont;
    private bool _isHovered;
    private bool _isPressed;

    public PillButton()
    {
        DoubleBuffered = true;
        SetStyle(
            ControlStyles.AllPaintingInWmPaint
            | ControlStyles.OptimizedDoubleBuffer
            | ControlStyles.ResizeRedraw
            | ControlStyles.Selectable
            | ControlStyles.StandardClick
            | ControlStyles.SupportsTransparentBackColor
            | ControlStyles.UserPaint,
            true);

        Cursor = Cursors.Hand;
        TabStop = true;
        BackColor = Color.Transparent;
        _defaultFont = new Font(HermesPalette.FontFamilyName, 10.5f, FontStyle.Bold, GraphicsUnit.Point);
        Font = _defaultFont;
        Size = new Size(360, 48);
        AccessibleRole = AccessibleRole.PushButton;
    }

    [DefaultValue(PillButtonVariant.Filled)]
    public PillButtonVariant Variant
    {
        get => field;
        set
        {
            if (field == value)
            {
                return;
            }

            field = value;
            Invalidate();
        }
    } = PillButtonVariant.Filled;

    [DefaultValue(DialogResult.None)]
    public DialogResult DialogResult { get; set; } = DialogResult.None;

    public void NotifyDefault(bool value)
    {
    }

    public void PerformClick()
    {
        if (!Enabled)
        {
            return;
        }

        OnClick(EventArgs.Empty);
    }

    protected override void OnTextChanged(EventArgs e)
    {
        base.OnTextChanged(e);
        if (string.IsNullOrWhiteSpace(AccessibleName))
        {
            AccessibleName = Text;
        }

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
        _isHovered = false;
        _isPressed = false;
        Invalidate();
    }

    protected override void OnMouseDown(MouseEventArgs e)
    {
        base.OnMouseDown(e);
        if (e.Button == MouseButtons.Left)
        {
            Focus();
            _isPressed = true;
            Invalidate();
        }
    }

    protected override void OnMouseUp(MouseEventArgs e)
    {
        base.OnMouseUp(e);
        if (_isPressed)
        {
            _isPressed = false;
            Invalidate();
        }
    }

    protected override void OnKeyDown(KeyEventArgs e)
    {
        base.OnKeyDown(e);
        if (e.KeyCode is Keys.Space or Keys.Enter)
        {
            e.Handled = true;
            e.SuppressKeyPress = true;
            PerformClick();
        }
    }

    protected override void OnGotFocus(EventArgs e)
    {
        base.OnGotFocus(e);
        Invalidate();
    }

    protected override void OnLostFocus(EventArgs e)
    {
        base.OnLostFocus(e);
        Invalidate();
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        Graphics g = e.Graphics;
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.PixelOffsetMode = PixelOffsetMode.HighQuality;
        g.TextRenderingHint = TextRenderingHint.ClearTypeGridFit;

        float inset = HermesPalette.Scale(2f, DeviceDpi);
        RectangleF pillBounds = new(
            inset,
            inset,
            Math.Max(1f, Width - (inset * 2f) - 1f),
            Math.Max(1f, Height - (inset * 2f) - 1f));

        Color fillColor = ResolveFillColor();
        Color textColor = ResolveTextColor();

        using GraphicsPath pillPath = GraphicsPathHelper.CreatePill(pillBounds);
        using var fillBrush = new SolidBrush(fillColor);
        g.FillPath(fillBrush, pillPath);

        if (Variant == PillButtonVariant.Outlined)
        {
            float borderWidth = HermesPalette.Scale(1.75f, DeviceDpi);
            Color borderColor = Enabled ? HermesPalette.PrimaryBlue : HermesPalette.InputBorder;
            using var borderPen = new Pen(borderColor, borderWidth);
            g.DrawPath(borderPen, pillPath);
        }

        if (Focused && ShowFocusCues)
        {
            float focusInset = Math.Max(0.5f, inset - HermesPalette.Scale(1f, DeviceDpi));
            RectangleF focusBounds = new(
                focusInset,
                focusInset,
                Math.Max(1f, Width - (focusInset * 2f) - 1f),
                Math.Max(1f, Height - (focusInset * 2f) - 1f));

            using GraphicsPath focusPath = GraphicsPathHelper.CreatePill(focusBounds);
            using var focusPen = new Pen(HermesPalette.FocusRing, HermesPalette.Scale(1.5f, DeviceDpi));
            g.DrawPath(focusPen, focusPath);
        }

        Rectangle textRect = Rectangle.Round(pillBounds);
        TextRenderer.DrawText(
            g,
            Text,
            Font,
            textRect,
            textColor,
            TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.SingleLine | TextFormatFlags.EndEllipsis);
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            _defaultFont.Dispose();
        }

        base.Dispose(disposing);
    }

    private Color ResolveFillColor()
    {
        if (!Enabled)
        {
            return Variant == PillButtonVariant.Filled
                ? HermesPalette.PrimaryBlueDisabled
                : HermesPalette.SurfaceWhite;
        }

        return Variant switch
        {
            PillButtonVariant.Filled when _isPressed => HermesPalette.PrimaryBluePressed,
            PillButtonVariant.Filled when _isHovered => HermesPalette.PrimaryBlueHover,
            PillButtonVariant.Filled => HermesPalette.PrimaryBlue,
            PillButtonVariant.Outlined when _isPressed => HermesPalette.PrimaryBlueSoftPressed,
            PillButtonVariant.Outlined when _isHovered => HermesPalette.PrimaryBlueSoftFill,
            _ => HermesPalette.SurfaceWhite,
        };
    }

    private Color ResolveTextColor()
    {
        if (!Enabled)
        {
            return Variant == PillButtonVariant.Filled
                ? HermesPalette.SurfaceWhite
                : HermesPalette.InputBorder;
        }

        return Variant == PillButtonVariant.Filled
            ? HermesPalette.SurfaceWhite
            : HermesPalette.PrimaryBlue;
    }
}
