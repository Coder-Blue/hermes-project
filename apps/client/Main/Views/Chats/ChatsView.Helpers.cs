using client.Components.Layouts;
using client.Core.Theme;

namespace client.Main.Views.Chats;

public partial class ChatsView
{
    private int Scale(int value) => Math.Max(1, (int)Math.Round(value * DeviceDpi / 96d));

    private void StyleIconButton(Button button, int radius)
    {
        button.BackColor = AppPalette.Surface;
        button.Cursor = Cursors.Hand;
        button.FlatAppearance.MouseOverBackColor = AppPalette.PrimarySoft;
        ControlLayout.KeepRoundedCorners(button, radius);
    }

    private void DrawBottomBorder(object? sender, PaintEventArgs e)
    {
        if (sender is Control control)
        {
            using var pen = new Pen(AppPalette.Border);
            e.Graphics.DrawLine(pen, 0, control.Height - 1, control.Width, control.Height - 1);
        }
    }

    private void DrawTopBorder(object? sender, PaintEventArgs e)
    {
        if (sender is Control control)
        {
            using var pen = new Pen(AppPalette.Border);
            e.Graphics.DrawLine(pen, 0, 0, control.Width, 0);
        }
    }

    private void DrawLeftBorder(object? sender, PaintEventArgs e)
    {
        if (sender is Control control)
        {
            using var pen = new Pen(AppPalette.Border);
            e.Graphics.DrawLine(pen, 0, 0, 0, control.Height);
        }
    }

    private void DrawRightBorder(object? sender, PaintEventArgs e)
    {
        if (sender is Control control)
        {
            using var pen = new Pen(AppPalette.Border);
            e.Graphics.DrawLine(pen, control.Width - 1, 0, control.Width - 1, control.Height);
        }
    }

    private static void EnableVerticalOnlyScroll(Panel panel)
    {
        panel.AutoScroll = false;
        panel.HorizontalScroll.Enabled = false;
        panel.HorizontalScroll.Visible = false;
        panel.HorizontalScroll.Maximum = 0;
        panel.AutoScroll = true;
    }

    private static void ClearPanelControls(Control container)
    {
        while (container.Controls.Count > 0)
        {
            Control child = container.Controls[0];
            container.Controls.RemoveAt(0);
            child.Dispose();
        }
    }

    private Bitmap TrackImage(Bitmap bitmap)
    {
        dynamicImages.Add(bitmap);
        return bitmap;
    }
}
