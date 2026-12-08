using System.ComponentModel;

using client.Theme;

namespace client.Controls;

internal sealed class CueTextBox : TextBox
{
    private const int WmPaint = 0x000F;
    private const int WmPrintClient = 0x0318;

    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    public string CueText
    {
        get => field;
        set
        {
            field = value ?? string.Empty;
            Invalidate();
        }
    } = string.Empty;

    protected override void OnTextChanged(EventArgs e)
    {
        base.OnTextChanged(e);
        Invalidate();
    }

    protected override void WndProc(ref Message m)
    {
        base.WndProc(ref m);

        if (m.Msg != WmPaint && m.Msg != WmPrintClient)
        {
            return;
        }

        if (string.IsNullOrEmpty(CueText) || TextLength > 0)
        {
            return;
        }

        if (m.Msg == WmPaint)
        {
            using Graphics g = Graphics.FromHwnd(Handle);
            DrawCueText(g);
        }
        else if (m.WParam != IntPtr.Zero)
        {
            using Graphics g = Graphics.FromHdc(m.WParam);
            DrawCueText(g);
        }
    }

    private void DrawCueText(Graphics g)
    {
        // Offset by 2px with transparent text background so the blinking caret at x=0 stays visible.
        Rectangle textRect = new(2, 0, Math.Max(1, ClientSize.Width - 2), ClientSize.Height);
        TextRenderer.DrawText(
            g,
            CueText,
            Font,
            textRect,
            HermesPalette.PlaceholderText,
            TextFormatFlags.Left
            | TextFormatFlags.VerticalCenter
            | TextFormatFlags.EndEllipsis
            | TextFormatFlags.NoPadding
            | TextFormatFlags.NoPrefix);
    }
}
