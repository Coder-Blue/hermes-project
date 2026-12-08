using System.ComponentModel;
using System.Drawing.Drawing2D;
using System.Drawing.Text;

using client.Helpers;
using client.Theme;

namespace client.Controls;

public sealed class AppShowcasePanel : UserControl
{
    private const string PlaceholderCaption = "Ảnh App";
    private const string PlaceholderIconName = "image";

    private Bitmap? _lightPlaceholderIcon;
    private Bitmap? _darkPlaceholderIcon;
    private int _renderedIconSize;

    public AppShowcasePanel()
    {
        AutoScaleMode = AutoScaleMode.Dpi;
        DoubleBuffered = true;
        SetStyle(
            ControlStyles.AllPaintingInWmPaint
            | ControlStyles.OptimizedDoubleBuffer
            | ControlStyles.ResizeRedraw
            | ControlStyles.UserPaint,
            true);

        BackColor = HermesPalette.SurfaceWhite;
        TabStop = false;
        AccessibleName = "Khung xem trước ứng dụng Hermes";
        AccessibleRole = AccessibleRole.Graphic;
    }

    // TODO: Developer - assign app preview images here (or call SetAppImages)
    [Browsable(false)]
    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    public Image? PrimaryImage
    {
        get => field;
        set
        {
            if (ReferenceEquals(field, value))
            {
                return;
            }

            field = value;
            Invalidate();
        }
    }

    // TODO: Developer - assign app preview images here (or call SetAppImages)
    [Browsable(false)]
    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    public Image? SecondaryImage
    {
        get => field;
        set
        {
            if (ReferenceEquals(field, value))
            {
                return;
            }

            field = value;
            Invalidate();
        }
    }

    // TODO: Developer - assign app preview images here (or call SetAppImages)
    [Browsable(false)]
    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    public Image? AccentImage
    {
        get => field;
        set
        {
            if (ReferenceEquals(field, value))
            {
                return;
            }

            field = value;
            Invalidate();
        }
    }

    // TODO: Developer - assign app preview images here
    public void SetAppImages(Image? primary, Image? secondary, Image? accent)
    {
        PrimaryImage = primary;
        SecondaryImage = secondary;
        AccentImage = accent;
        Invalidate();
    }

    protected override void OnResize(EventArgs e)
    {
        base.OnResize(e);
        Invalidate();
    }

    protected override void OnDpiChangedAfterParent(EventArgs e)
    {
        base.OnDpiChangedAfterParent(e);
        ClearCachedIcons();
        Invalidate();
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        Graphics g = e.Graphics;
        g.Clear(HermesPalette.SurfaceWhite);

        AppShowcaseGeometry geometry = AppShowcaseLayout.Calculate(ClientSize);
        if (geometry.StageBounds.Width <= 0f || geometry.StageBounds.Height <= 0f)
        {
            return;
        }

        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.PixelOffsetMode = PixelOffsetMode.HighQuality;
        g.InterpolationMode = InterpolationMode.HighQualityBicubic;
        g.CompositingQuality = CompositingQuality.HighQuality;
        g.TextRenderingHint = TextRenderingHint.ClearTypeGridFit;

        int iconSize = Math.Clamp((int)Math.Round(geometry.StageBounds.Width * 0.072f), 18, 44);
        EnsurePlaceholderIcons(iconSize);

        // Paint back-to-front so Primary overlaps Secondary, and Accent overlaps both.
        RectangleF secondaryLabelZone = new(
            geometry.SecondaryCard.Left,
            geometry.SecondaryCard.Top,
            Math.Max(1f, geometry.PrimaryCard.Left - geometry.SecondaryCard.Left),
            Math.Max(1f, geometry.AccentCard.Top - geometry.SecondaryCard.Top));

        DrawShowcaseCard(
            g,
            geometry.SecondaryCard,
            secondaryLabelZone,
            geometry.CornerRadius,
            SecondaryImage,
            HermesPalette.ShowcaseSecondaryFill,
            HermesPalette.ShowcaseDarkPlaceholderText,
            _darkPlaceholderIcon,
            drawElevation: false);

        DrawShowcaseCard(
            g,
            geometry.PrimaryCard,
            geometry.PrimaryCard,
            geometry.CornerRadius,
            PrimaryImage,
            HermesPalette.ShowcasePrimaryFill,
            HermesPalette.ShowcaseLightPlaceholderText,
            _lightPlaceholderIcon,
            drawElevation: true);

        DrawShowcaseCard(
            g,
            geometry.AccentCard,
            geometry.AccentCard,
            geometry.CornerRadius,
            AccentImage,
            HermesPalette.ShowcaseAccentFill,
            HermesPalette.ShowcaseLightPlaceholderText,
            _lightPlaceholderIcon,
            drawElevation: true);
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            ClearCachedIcons();
        }

        base.Dispose(disposing);
    }

    private void DrawShowcaseCard(
        Graphics g,
        RectangleF bounds,
        RectangleF placeholderBounds,
        float cornerRadius,
        Image? image,
        Color placeholderFill,
        Color placeholderForeground,
        Bitmap? placeholderIcon,
        bool drawElevation)
    {
        if (drawElevation)
        {
            DrawSoftShadow(g, bounds, cornerRadius);
        }

        using GraphicsPath cardPath = GraphicsPathHelper.CreateRoundedRectangle(bounds, cornerRadius);
        using var fillBrush = new SolidBrush(placeholderFill);
        g.FillPath(fillBrush, cardPath);

        if (image is not null)
        {
            GraphicsState savedState = g.Save();
            try
            {
                g.SetClip(cardPath, CombineMode.Intersect);
                RectangleF sourceRect = GraphicsPathHelper.CalculateCoverSourceRect(image.Size, bounds);
                g.DrawImage(image, bounds, sourceRect, GraphicsUnit.Pixel);
            }
            finally
            {
                g.Restore(savedState);
            }

            return;
        }

        DrawPlaceholderContent(g, placeholderBounds, placeholderForeground, placeholderIcon);
    }

    private static void DrawSoftShadow(Graphics g, RectangleF bounds, float cornerRadius)
    {
        float offsetY = Math.Max(3f, bounds.Height * 0.025f);
        RectangleF shadowOuter = new(bounds.X - 2f, bounds.Y + offsetY, bounds.Width + 4f, bounds.Height + 2f);
        using GraphicsPath shadowPath = GraphicsPathHelper.CreateRoundedRectangle(shadowOuter, cornerRadius + 2f);
        using var shadowBrush = new SolidBrush(HermesPalette.ShowcaseShadow);
        g.FillPath(shadowBrush, shadowPath);
    }

    private static void DrawPlaceholderContent(
        Graphics g,
        RectangleF bounds,
        Color foregroundColor,
        Bitmap? iconBitmap)
    {
        float fontSize = Math.Clamp(bounds.Width * 0.068f, 9f, 15f);
        using var font = new Font(HermesPalette.FontFamilyName, fontSize, FontStyle.Regular, GraphicsUnit.Point);
        using var textBrush = new SolidBrush(foregroundColor);

        SizeF textSize = g.MeasureString(PlaceholderCaption, font);
        int iconSize = iconBitmap?.Height ?? 0;
        float gap = iconSize > 0 ? Math.Max(6f, bounds.Height * 0.028f) : 0f;
        float totalHeight = iconSize + gap + textSize.Height;

        float startY = bounds.Y + ((bounds.Height - totalHeight) / 2f);

        if (iconBitmap is not null)
        {
            float iconX = bounds.X + ((bounds.Width - iconBitmap.Width) / 2f);
            g.DrawImage(iconBitmap, iconX, startY, iconBitmap.Width, iconBitmap.Height);
        }

        float textY = startY + iconSize + gap;
        RectangleF textRect = new(bounds.X + 8f, textY, Math.Max(1f, bounds.Width - 16f), textSize.Height + 4f);
        using var format = new StringFormat
        {
            Alignment = StringAlignment.Center,
            LineAlignment = StringAlignment.Near,
            Trimming = StringTrimming.EllipsisCharacter,
        };

        g.DrawString(PlaceholderCaption, font, textBrush, textRect, format);
    }

    private void EnsurePlaceholderIcons(int pixelSize)
    {
        if (_lightPlaceholderIcon is not null && _darkPlaceholderIcon is not null && _renderedIconSize == pixelSize)
        {
            return;
        }

        ClearCachedIcons();
        _lightPlaceholderIcon = SvgIconHelper.TryRenderIconForUi(
            PlaceholderIconName,
            Color.FromArgb(230, HermesPalette.ShowcaseLightPlaceholderText),
            pixelSize);
        _darkPlaceholderIcon = SvgIconHelper.TryRenderIconForUi(
            PlaceholderIconName,
            Color.FromArgb(215, HermesPalette.ShowcaseDarkPlaceholderText),
            pixelSize);
        _renderedIconSize = pixelSize;
    }

    private void ClearCachedIcons()
    {
        _lightPlaceholderIcon?.Dispose();
        _lightPlaceholderIcon = null;

        _darkPlaceholderIcon?.Dispose();
        _darkPlaceholderIcon = null;

        _renderedIconSize = 0;
    }
}
