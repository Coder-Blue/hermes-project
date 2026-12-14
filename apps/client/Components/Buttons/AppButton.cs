using System.Drawing.Drawing2D;

using client.Components.Layouts;
using client.Core.Theme;

using MaterialSkin;
using MaterialSkin.Controls;

namespace client.Components.Buttons;

public sealed class AppButton : MaterialButton
{
    private const int CornerRadius = 12;
    private const int IconGap = 10;

    private bool isHovered;
    private bool isPressed;

    public AppButton()
    {
        SetStyle(
            ControlStyles.UserPaint
                | ControlStyles.AllPaintingInWmPaint
                | ControlStyles.OptimizedDoubleBuffer
                | ControlStyles.ResizeRedraw,
            true);

        AutoSize = false;
        DoubleBuffered = true;
        FlatStyle = FlatStyle.Flat;
        FlatAppearance.BorderSize = 0;
        UseVisualStyleBackColor = false;
        Height = 48;
        ForeColor = AppPalette.TextInverse;
        ControlLayout.KeepRoundedCorners(this, CornerRadius);
    }

    protected override void OnPaintBackground(PaintEventArgs e)
    {
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        Graphics graphics = e.Graphics;
        graphics.SmoothingMode = SmoothingMode.AntiAlias;

        Color accent = MaterialSkinManager.Instance.ColorScheme.PrimaryColor;
        Color background = !Enabled
            ? AppPalette.Border
            : isPressed
                ? Blend(accent, Color.Black, 0.12)
                : isHovered
                    ? Blend(accent, Color.White, 0.10)
                    : accent;

        using (GraphicsPath path = ControlLayout.CreateRoundedPath(ClientRectangle, CornerRadius))
        using (var brush = new SolidBrush(background))
        {
            graphics.FillPath(brush, path);
        }

        if (Focused && ShowFocusCues)
        {
            Rectangle focusBounds = Rectangle.Inflate(ClientRectangle, -3, -3);
            using GraphicsPath focusPath = ControlLayout.CreateRoundedPath(focusBounds, CornerRadius - 3);
            using var focusPen = new Pen(AppPalette.TextInverse, 2);
            graphics.DrawPath(focusPen, focusPath);
        }

        string text = Text;
        Size textSize = string.IsNullOrEmpty(text)
            ? Size.Empty
            : TextRenderer.MeasureText(text, Font, Size.Empty, TextFormatFlags.NoPadding | TextFormatFlags.SingleLine);

        int iconSize = Icon?.Width ?? 0;
        int gap = iconSize > 0 && textSize.Width > 0 ? IconGap : 0;
        int contentWidth = iconSize + gap + textSize.Width;
        int startX = Math.Max(0, (Width - contentWidth) / 2);
        int centerY = Height / 2;

        if (Icon is not null)
        {
            graphics.DrawImage(Icon, new Rectangle(startX, centerY - (iconSize / 2), iconSize, iconSize));
        }

        if (textSize.Width > 0)
        {
            if (iconSize == 0)
            {
                TextRenderer.DrawText(
                    graphics,
                    text,
                    Font,
                    ClientRectangle,
                    Enabled ? AppPalette.TextInverse : AppPalette.TextMuted,
                    TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPadding | TextFormatFlags.SingleLine);
            }
            else
            {
                var textBounds = new Rectangle(
                    startX + iconSize + gap,
                    0,
                    textSize.Width,
                    Height);

                TextRenderer.DrawText(
                    graphics,
                    text,
                    Font,
                    textBounds,
                    Enabled ? AppPalette.TextInverse : AppPalette.TextMuted,
                    TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPadding | TextFormatFlags.SingleLine);
            }
        }
    }

    protected override void OnMouseEnter(EventArgs e)
    {
        isHovered = true;
        Invalidate();
        base.OnMouseEnter(e);
    }

    protected override void OnMouseLeave(EventArgs e)
    {
        isHovered = false;
        isPressed = false;
        Invalidate();
        base.OnMouseLeave(e);
    }

    protected override void OnMouseDown(MouseEventArgs e)
    {
        if (e.Button == MouseButtons.Left)
        {
            isPressed = true;
            Invalidate();
        }

        base.OnMouseDown(e);
    }

    protected override void OnMouseUp(MouseEventArgs e)
    {
        isPressed = false;
        Invalidate();
        base.OnMouseUp(e);
    }

    protected override void OnKeyDown(KeyEventArgs e)
    {
        if (e.KeyCode is Keys.Space or Keys.Enter)
        {
            isPressed = true;
            Invalidate();
        }

        base.OnKeyDown(e);
    }

    protected override void OnKeyUp(KeyEventArgs e)
    {
        isPressed = false;
        Invalidate();
        base.OnKeyUp(e);
    }

    protected override void OnEnabledChanged(EventArgs e)
    {
        Invalidate();
        base.OnEnabledChanged(e);
    }

    protected override void OnGotFocus(EventArgs e)
    {
        Invalidate();
        base.OnGotFocus(e);
    }

    protected override void OnLostFocus(EventArgs e)
    {
        Invalidate();
        base.OnLostFocus(e);
    }

    private static Color Blend(Color first, Color second, double amount)
    {
        return Color.FromArgb(
            (int)(first.R + ((second.R - first.R) * amount)),
            (int)(first.G + ((second.G - first.G) * amount)),
            (int)(first.B + ((second.B - first.B) * amount)));
    }
}
