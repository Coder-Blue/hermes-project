namespace client.Components.Layouts;

internal static class WindowPlacement
{
    private const int PreferredLogicalWidth = 1440;
    private const int PreferredLogicalHeight = 900;
    private const int MarginLogical = 24;

    public static void CopyBoundsTo(Form source, Form target)
    {
        target.StartPosition = FormStartPosition.Manual;
        if (source.WindowState == FormWindowState.Maximized)
        {
            target.WindowState = FormWindowState.Maximized;
            return;
        }

        target.WindowState = FormWindowState.Normal;
        target.Location = source.Location;
        target.Size = new Size(
            Math.Max(source.Width, target.MinimumSize.Width),
            Math.Max(source.Height, target.MinimumSize.Height));
    }

    public static void RestoreFrom(Form target, Form source)
    {
        if (source.WindowState == FormWindowState.Maximized)
        {
            target.StartPosition = FormStartPosition.Manual;
            target.WindowState = FormWindowState.Maximized;
            return;
        }

        target.StartPosition = FormStartPosition.Manual;
        target.WindowState = FormWindowState.Normal;
        target.Bounds = source.Bounds;
    }

    public static Size FitInitialSize(
        Size currentSize,
        Size minimumSize,
        Rectangle workingArea,
        int deviceDpi)
    {
        double scale = Math.Max(1d, deviceDpi / 96d);
        int margin = (int)Math.Round(MarginLogical * scale);
        int maxWidth = Math.Max(minimumSize.Width, workingArea.Width - (margin * 2));
        int maxHeight = Math.Max(minimumSize.Height, workingArea.Height - (margin * 2));
        int targetWidth = Math.Min(
            (int)Math.Round(PreferredLogicalWidth * scale),
            (int)Math.Round(workingArea.Width * 0.85));
        int targetHeight = Math.Min(
            (int)Math.Round(PreferredLogicalHeight * scale),
            (int)Math.Round(workingArea.Height * 0.85));
        int width = Math.Clamp(Math.Max(currentSize.Width, targetWidth), minimumSize.Width, maxWidth);
        int height = Math.Clamp(Math.Max(currentSize.Height, targetHeight), minimumSize.Height, maxHeight);

        return new Size(width, height);
    }
}
