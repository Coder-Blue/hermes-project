namespace client.Components.Layouts;

internal static class WindowPlacement
{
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
}
