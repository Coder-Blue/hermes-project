using System.Drawing.Drawing2D;
using System.Drawing.Imaging;

namespace client.Main.Views.Chats;

internal static class ChatAvatarFactory
{
    public static Bitmap Create(string initials, Color backgroundColor, int size, bool isOnline)
    {
        var bitmap = new Bitmap(size, size, PixelFormat.Format32bppArgb);
        using Graphics graphics = Graphics.FromImage(bitmap);
        graphics.SmoothingMode = SmoothingMode.AntiAlias;
        graphics.Clear(Color.Transparent);

        using var backgroundBrush = new SolidBrush(backgroundColor);
        graphics.FillEllipse(backgroundBrush, 1, 1, size - 2, size - 2);

        float fontSize = Math.Max(8f, size * 0.34f);
        using var font = new Font("Segoe UI", fontSize, FontStyle.Bold, GraphicsUnit.Pixel);
        using var textBrush = new SolidBrush(Color.White);
        using var format = new StringFormat
        {
            Alignment = StringAlignment.Center,
            LineAlignment = StringAlignment.Center,
        };
        graphics.DrawString(initials, font, textBrush, new RectangleF(0, 0, size, size), format);

        if (isOnline)
        {
            int dotSize = Math.Max(8, size / 4);
            int dotX = size - dotSize - 1;
            int dotY = size - dotSize - 1;
            using var ringBrush = new SolidBrush(Color.White);
            using var onlineBrush = new SolidBrush(Color.FromArgb(34, 197, 94));
            graphics.FillEllipse(ringBrush, dotX - 2, dotY - 2, dotSize + 4, dotSize + 4);
            graphics.FillEllipse(onlineBrush, dotX, dotY, dotSize, dotSize);
        }

        return bitmap;
    }
}
