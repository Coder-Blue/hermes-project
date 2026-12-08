using System.Drawing.Drawing2D;

namespace client.Helpers;

public static class GraphicsPathHelper
{
    public static GraphicsPath CreateRoundedRectangle(RectangleF bounds, float cornerRadius)
    {
        var path = new GraphicsPath();
        if (bounds.Width <= 0f || bounds.Height <= 0f)
        {
            return path;
        }

        float maxRadius = Math.Min(bounds.Width, bounds.Height) / 2f;
        float radius = Math.Clamp(cornerRadius, 0f, maxRadius);

        if (radius <= 0.1f)
        {
            path.AddRectangle(bounds);
            return path;
        }

        float diameter = radius * 2f;
        path.AddArc(bounds.X, bounds.Y, diameter, diameter, 180f, 90f);
        path.AddArc(bounds.Right - diameter, bounds.Y, diameter, diameter, 270f, 90f);
        path.AddArc(bounds.Right - diameter, bounds.Bottom - diameter, diameter, diameter, 0f, 90f);
        path.AddArc(bounds.X, bounds.Bottom - diameter, diameter, diameter, 90f, 90f);
        path.CloseFigure();
        return path;
    }

    public static GraphicsPath CreatePill(RectangleF bounds)
    {
        return CreateRoundedRectangle(bounds, bounds.Height / 2f);
    }

    public static RectangleF CalculateCoverSourceRect(Size imageSize, RectangleF targetBounds)
    {
        if (imageSize.Width <= 0 || imageSize.Height <= 0 || targetBounds.Width <= 0f || targetBounds.Height <= 0f)
        {
            return RectangleF.Empty;
        }

        float imageAspect = (float)imageSize.Width / imageSize.Height;
        float targetAspect = targetBounds.Width / targetBounds.Height;

        if (imageAspect > targetAspect)
        {
            float cropWidth = imageSize.Height * targetAspect;
            float offsetX = (imageSize.Width - cropWidth) / 2f;
            return new RectangleF(offsetX, 0f, cropWidth, imageSize.Height);
        }

        float cropHeight = imageSize.Width / targetAspect;
        float offsetY = (imageSize.Height - cropHeight) / 2f;
        return new RectangleF(0f, offsetY, imageSize.Width, cropHeight);
    }
}
