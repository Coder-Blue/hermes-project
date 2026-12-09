using System.Drawing.Drawing2D;

namespace client.Components.Dialogs;

internal sealed class DialogBackdrop : Form
{
    private const int WsExNoActivate = 0x08000000;
    private const int WsExToolWindow = 0x00000080;

    private readonly Bitmap? blurred;

    public DialogBackdrop(Form owner)
    {
        AutoScaleMode = AutoScaleMode.None;
        BackColor = Color.Black;
        DoubleBuffered = true;
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        StartPosition = FormStartPosition.Manual;
        Owner = owner;

        Rectangle screenBounds = Screen.FromControl(owner).Bounds;
        Rectangle clientScreenBounds = owner.RectangleToScreen(owner.ClientRectangle);
        Bounds = Rectangle.Intersect(clientScreenBounds, screenBounds);
        blurred = CaptureBlurred(owner, ClientSize);
    }

    protected override bool ShowWithoutActivation => true;

    protected override CreateParams CreateParams
    {
        get
        {
            CreateParams parameters = base.CreateParams;
            parameters.ExStyle |= WsExNoActivate | WsExToolWindow;
            return parameters;
        }
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        if (blurred is not null)
        {
            e.Graphics.InterpolationMode = InterpolationMode.HighQualityBicubic;
            e.Graphics.DrawImage(blurred, ClientRectangle);
        }

        using var dim = new SolidBrush(Color.FromArgb(84, 0, 0, 0));
        e.Graphics.FillRectangle(dim, ClientRectangle);
        base.OnPaint(e);
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (disposing)
        {
            blurred?.Dispose();
        }
    }

    private static Bitmap? CaptureBlurred(Form owner, Size size)
    {
        if (size.Width <= 0 || size.Height <= 0)
        {
            return null;
        }

        using var source = new Bitmap(size.Width, size.Height);
        owner.DrawToBitmap(source, new Rectangle(0, 0, size.Width, size.Height));

        int smallWidth = Math.Max(1, size.Width / 12);
        int smallHeight = Math.Max(1, size.Height / 12);
        using var small = new Bitmap(smallWidth, smallHeight);
        using (Graphics smallGraphics = Graphics.FromImage(small))
        {
            smallGraphics.InterpolationMode = InterpolationMode.HighQualityBilinear;
            smallGraphics.DrawImage(source, new Rectangle(0, 0, smallWidth, smallHeight));
        }

        var blurredImage = new Bitmap(size.Width, size.Height);
        using (Graphics blurredGraphics = Graphics.FromImage(blurredImage))
        {
            blurredGraphics.InterpolationMode = InterpolationMode.HighQualityBicubic;
            blurredGraphics.DrawImage(small, new Rectangle(0, 0, size.Width, size.Height));
        }

        return blurredImage;
    }
}
