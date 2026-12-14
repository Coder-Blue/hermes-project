using System.Drawing.Drawing2D;
using System.Runtime.CompilerServices;

namespace client.Components.Layouts;

internal static class ControlLayout
{
    private static readonly ConditionalWeakTable<Control, StrongBox<int>> RoundedControls = new();

    public static void CenterIn(Control child, ScrollableControl host, int minTopPadding)
    {
        int x = Math.Max(0, (host.ClientSize.Width - child.Width) / 2);
        int y = Math.Max(minTopPadding, (host.ClientSize.Height - child.Height) / 2);

        child.Location = new Point(
            x + host.AutoScrollPosition.X,
            y + host.AutoScrollPosition.Y);
    }

    public static void KeepRoundedCorners(Control control, int cornerRadius)
    {
        if (!RoundedControls.TryGetValue(control, out StrongBox<int>? configured))
        {
            configured = new StrongBox<int>(cornerRadius);
            RoundedControls.Add(control, configured);
            control.SizeChanged += (_, _) => ApplyRoundedCorners(control, configured.Value);
        }
        else
        {
            configured.Value = cornerRadius;
        }

        ApplyRoundedCorners(control, cornerRadius);
    }

    public static void ApplyRoundedCorners(Control control, int cornerRadius)
    {
        if (control.Width <= 0 || control.Height <= 0)
        {
            return;
        }

        Region? previousRegion = control.Region;
        control.Region = new Region(CreateRoundedPath(control.ClientRectangle, cornerRadius));
        previousRegion?.Dispose();
    }

    public static void SetLogicalClientSize(Form form, int width, int height)
    {
        double scale = form.DeviceDpi / 96d;
        form.ClientSize = new Size(
            Math.Max(1, (int)Math.Round(width * scale)),
            Math.Max(1, (int)Math.Round(height * scale)));
    }

    public static GraphicsPath CreateRoundedPath(Rectangle bounds, int cornerRadius)
    {
        var path = new GraphicsPath();
        int diameter = Math.Min(cornerRadius * 2, Math.Min(bounds.Width, bounds.Height));

        path.AddArc(bounds.X, bounds.Y, diameter, diameter, 180, 90);
        path.AddArc(bounds.Right - diameter, bounds.Y, diameter, diameter, 270, 90);
        path.AddArc(bounds.Right - diameter, bounds.Bottom - diameter, diameter, diameter, 0, 90);
        path.AddArc(bounds.X, bounds.Bottom - diameter, diameter, diameter, 90, 90);
        path.CloseFigure();
        return path;
    }
}
