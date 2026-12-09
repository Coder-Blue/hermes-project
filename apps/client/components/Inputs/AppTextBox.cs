using System.Drawing.Drawing2D;

using client.Components.Layouts;

using MaterialSkin;
using MaterialSkin.Controls;

namespace client.Components.Inputs;

public sealed class AppTextBox : MaterialTextBox2
{
    private const int CornerRadius = 10;

    public AppTextBox()
    {
        UseTallSize = true;
        ControlLayout.KeepRoundedCorners(this, CornerRadius);
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        base.OnPaint(e);

        Color fillColor = ResolveFillColor();
        using (var fillBrush = new SolidBrush(fillColor))
        {
            e.Graphics.FillRectangle(fillBrush, 0, Height - 3, Width, 3);
        }

        if (!isFocused)
        {
            return;
        }

        e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
        using GraphicsPath borderPath = ControlLayout.CreateRoundedPath(
            new Rectangle(0, 0, Width - 1, Height - 1),
            CornerRadius);
        using var borderPen = new Pen(SkinManager.ColorScheme.PrimaryColor, 1.5f);
        e.Graphics.DrawPath(borderPen, borderPath);
    }

    private Color ResolveFillColor()
    {
        Color background = Parent?.BackColor ?? Color.White;

        if (!Enabled)
        {
            return Blend(background, SkinManager.BackgroundDisabledColor, SkinManager.BackgroundDisabledColor.A);
        }

        if (isFocused)
        {
            return Blend(background, SkinManager.BackgroundFocusColor, SkinManager.BackgroundFocusColor.A);
        }

        if (MouseState == MouseState.HOVER)
        {
            return Blend(background, SkinManager.BackgroundHoverColor, SkinManager.BackgroundHoverColor.A);
        }

        return Blend(background, SkinManager.BackgroundAlternativeColor, SkinManager.BackgroundAlternativeColor.A);
    }

    private static Color Blend(Color background, Color foreground, int alpha)
    {
        double ratio = alpha / 255d;
        return Color.FromArgb(
            (int)(background.R + ((foreground.R - background.R) * ratio)),
            (int)(background.G + ((foreground.G - background.G) * ratio)),
            (int)(background.B + ((foreground.B - background.B) * ratio)));
    }
}
