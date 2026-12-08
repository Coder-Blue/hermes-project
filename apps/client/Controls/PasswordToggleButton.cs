using System.ComponentModel;
using System.Drawing.Drawing2D;

using client.Helpers;
using client.Theme;

namespace client.Controls;

internal sealed class PasswordToggleButton : Control
{
    private const int LogicalIconSize = 18;

    private Bitmap? _iconBitmap;
    private Color _renderedColor;
    private float _renderedDpi;
    private bool _isHovered;

    public PasswordToggleButton()
    {
        DoubleBuffered = true;
        SetStyle(
            ControlStyles.AllPaintingInWmPaint
            | ControlStyles.OptimizedDoubleBuffer
            | ControlStyles.ResizeRedraw
            | ControlStyles.Selectable
            | ControlStyles.StandardClick
            | ControlStyles.UserPaint,
            true);

        BackColor = HermesPalette.SurfaceWhite;
        Cursor = Cursors.Hand;
        AccessibleRole = AccessibleRole.PushButton;
    }

    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    public string IconName
    {
        get => field;
        set
        {
            if (field == value)
            {
                return;
            }

            field = value;
            InvalidateIcon();
            Invalidate();
        }
    } = "eye";

    public void RefreshIconForDpi()
    {
        InvalidateIcon();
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
        Invalidate();
    }

    protected override bool IsInputKey(Keys keyData)
    {
        return keyData is Keys.Enter or Keys.Space || base.IsInputKey(keyData);
    }

    protected override void OnKeyDown(KeyEventArgs e)
    {
        base.OnKeyDown(e);
        if (e.KeyCode is Keys.Space or Keys.Enter)
        {
            e.Handled = true;
            e.SuppressKeyPress = true;
            OnClick(EventArgs.Empty);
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
        g.Clear(HermesPalette.SurfaceWhite);

        if (Focused && ShowFocusCues)
        {
            RectangleF focusRect = new(1.5f, 1.5f, Math.Max(1f, Width - 4f), Math.Max(1f, Height - 4f));
            using GraphicsPath focusPath = GraphicsPathHelper.CreateRoundedRectangle(focusRect, HermesPalette.Scale(6f, DeviceDpi));
            using var focusPen = new Pen(HermesPalette.FocusRing, HermesPalette.Scale(1.25f, DeviceDpi));
            g.DrawPath(focusPen, focusPath);
        }

        Color color = _isHovered || Focused ? HermesPalette.PrimaryBlue : HermesPalette.IconMuted;
        EnsureIcon(color);

        if (_iconBitmap is null)
        {
            return;
        }

        int x = (Width - _iconBitmap.Width) / 2;
        int y = (Height - _iconBitmap.Height) / 2;
        g.DrawImage(_iconBitmap, x, y, _iconBitmap.Width, _iconBitmap.Height);
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            InvalidateIcon();
        }

        base.Dispose(disposing);
    }

    private void EnsureIcon(Color color)
    {
        if (_iconBitmap is not null
            && _renderedColor == color
            && Math.Abs(_renderedDpi - DeviceDpi) < 0.1f)
        {
            return;
        }

        _iconBitmap?.Dispose();
        _iconBitmap = SvgIconHelper.TryRenderIconForUi(IconName, color, LogicalIconSize, DeviceDpi);
        _renderedColor = color;
        _renderedDpi = DeviceDpi;
    }

    private void InvalidateIcon()
    {
        _iconBitmap?.Dispose();
        _iconBitmap = null;
    }
}
