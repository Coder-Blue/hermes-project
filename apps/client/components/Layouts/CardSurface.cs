using System.Drawing.Drawing2D;
using System.Runtime.CompilerServices;

using client.Core.Theme;

namespace client.Components.Layouts;

internal static class CardSurface
{
    private const int CornerRadius = 20;
    private const string SurfaceMarker = "hermes-card-surface";

    private static readonly ConditionalWeakTable<Control, List<Control>> ShadowCards = new();

    public static void Apply(Control control)
    {
        control.BackColor = AppPalette.Surface;

        if (control.Tag as string != SurfaceMarker)
        {
            control.Tag = SurfaceMarker;
            control.Paint += DrawBorder;
            control.SizeChanged += SyncRegion;
        }

        SyncRegion(control, EventArgs.Empty);
    }

    public static void AttachShadow(Control host, Control card)
    {
        if (!ShadowCards.TryGetValue(host, out List<Control>? cards))
        {
            cards = [];
            ShadowCards.Add(host, cards);
            host.Paint += DrawShadows;
            host.Resize += (_, _) => host.Invalidate();
        }

        if (!cards.Contains(card))
        {
            cards.Add(card);
            card.LocationChanged += (_, _) => host.Invalidate();
            card.SizeChanged += (_, _) => host.Invalidate();
            card.VisibleChanged += (_, _) => host.Invalidate();
        }

        host.Invalidate();
    }

    private static void SyncRegion(object? sender, EventArgs e)
    {
        if (sender is Control control)
        {
            ControlLayout.ApplyRoundedCorners(control, CornerRadius);
        }
    }

    private static void DrawBorder(object? sender, PaintEventArgs e)
    {
        if (sender is not Control control || control.Width <= 1 || control.Height <= 1)
        {
            return;
        }

        e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
        using GraphicsPath path = ControlLayout.CreateRoundedPath(
            new Rectangle(0, 0, control.Width - 1, control.Height - 1),
            CornerRadius);
        using var pen = new Pen(AppPalette.Border);
        e.Graphics.DrawPath(pen, path);
    }

    private static void DrawShadows(object? sender, PaintEventArgs e)
    {
        if (sender is not Control host || !ShadowCards.TryGetValue(host, out List<Control>? cards))
        {
            return;
        }

        e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;

        foreach (Control card in cards)
        {
            if (!card.Visible || card.Width <= 1 || card.Height <= 1)
            {
                continue;
            }

            for (int layer = 6; layer >= 1; layer--)
            {
                Rectangle shadowBounds = Rectangle.Inflate(card.Bounds, layer * 2, layer * 2);
                shadowBounds.Offset(0, layer + 1);

                int alpha = 2 + ((6 - layer) * 2);
                using GraphicsPath path = ControlLayout.CreateRoundedPath(shadowBounds, CornerRadius + layer);
                using var brush = new SolidBrush(Color.FromArgb(alpha, 15, 23, 42));
                e.Graphics.FillPath(brush, path);
            }
        }
    }
}
