using System.Collections.Concurrent;
using System.ComponentModel;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Reflection;

using Svg;

namespace client.Helpers;

public static class SvgIconHelper
{
    private const string RelativeIconsDirectory = "Assets\\Icons";
    private const string EmbeddedResourcePrefix = "client.Assets.Icons.";

    private static readonly ConcurrentDictionary<string, string> SvgSourceCache = new(StringComparer.OrdinalIgnoreCase);

    public static int ScaleForDpi(int logicalSizePixels, float deviceDpi)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(logicalSizePixels);
        float scale = deviceDpi > 0f ? deviceDpi / 96f : 1f;
        return Math.Max(1, (int)Math.Round(logicalSizePixels * scale));
    }

    public static Bitmap RenderIcon(string iconName, Color strokeColor, int logicalSizePixels, float deviceDpi)
    {
        int pixelSize = ScaleForDpi(logicalSizePixels, deviceDpi);
        return RenderIcon(iconName, strokeColor, pixelSize);
    }

    public static Bitmap? TryRenderIconForUi(string iconName, Color strokeColor, int logicalSizePixels, float deviceDpi)
    {
        int pixelSize = ScaleForDpi(logicalSizePixels, deviceDpi);
        return TryRenderIconForUi(iconName, strokeColor, pixelSize);
    }

    public static Bitmap? TryRenderIconForUi(string iconName, Color strokeColor, int pixelSize)
    {
        try
        {
            return RenderIcon(iconName, strokeColor, pixelSize);
        }
        catch (FileNotFoundException) when (LicenseManager.UsageMode == LicenseUsageMode.Designtime)
        {
            return null;
        }
    }

    public static Bitmap RenderIcon(string iconName, Color strokeColor, int pixelSize, string? iconsDirectory = null)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(pixelSize);
        string svgXml = LoadSvgSource(iconName, iconsDirectory);

        SvgDocument document = SvgDocument.FromSvg<SvgDocument>(svgXml)
            ?? throw new InvalidOperationException($"Failed to parse SVG icon '{iconName}'.");

        ApplyStrokeColor(document, strokeColor);
        document.Width = new SvgUnit(SvgUnitType.Pixel, pixelSize);
        document.Height = new SvgUnit(SvgUnitType.Pixel, pixelSize);

        var bitmap = new Bitmap(pixelSize, pixelSize, PixelFormat.Format32bppArgb);
        try
        {
            using Graphics graphics = Graphics.FromImage(bitmap);
            graphics.Clear(Color.Transparent);
            graphics.SmoothingMode = SmoothingMode.AntiAlias;
            graphics.PixelOffsetMode = PixelOffsetMode.HighQuality;
            graphics.InterpolationMode = InterpolationMode.HighQualityBicubic;
            graphics.CompositingQuality = CompositingQuality.HighQuality;

            document.Draw(graphics, new SizeF(pixelSize, pixelSize));
            return bitmap;
        }
        catch
        {
            bitmap.Dispose();
            throw;
        }
    }

    private static string LoadSvgSource(string iconName, string? iconsDirectory)
    {
        string fileName = NormalizeIconFileName(iconName);
        string baseDirectory = string.IsNullOrWhiteSpace(iconsDirectory)
            ? Path.Combine(AppContext.BaseDirectory, RelativeIconsDirectory)
            : iconsDirectory;
        string fullPath = Path.Combine(baseDirectory, fileName);

        if (File.Exists(fullPath))
        {
            return SvgSourceCache.GetOrAdd(fullPath, static path => File.ReadAllText(path));
        }

        // Visual Studio WinForms Designer shadow-copies client.dll without Content files;
        // fall back to the embedded SVG resource bundled inside this assembly.
        string resourceName = $"{EmbeddedResourcePrefix}{fileName}";
        if (TryLoadEmbeddedSvg(resourceName, out string? embeddedXml))
        {
            return embeddedXml;
        }

        throw new FileNotFoundException($"SVG icon '{fileName}' was not found at '{fullPath}'.", fullPath);
    }

    private static bool TryLoadEmbeddedSvg(string resourceName, out string svgXml)
    {
        if (SvgSourceCache.TryGetValue(resourceName, out string? cached))
        {
            svgXml = cached;
            return true;
        }

        Assembly assembly = typeof(SvgIconHelper).Assembly;
        using Stream? stream = assembly.GetManifestResourceStream(resourceName);
        if (stream is null)
        {
            svgXml = string.Empty;
            return false;
        }

        using var reader = new StreamReader(stream);
        svgXml = SvgSourceCache.GetOrAdd(resourceName, reader.ReadToEnd());
        return true;
    }

    private static string NormalizeIconFileName(string iconName)
    {
        if (string.IsNullOrWhiteSpace(iconName))
        {
            throw new ArgumentException("Icon name cannot be null or whitespace.", nameof(iconName));
        }

        string trimmed = iconName.Trim();
        if (trimmed.Contains("..", StringComparison.Ordinal)
            || trimmed.Contains('/')
            || trimmed.Contains('\\')
            || Path.IsPathRooted(trimmed))
        {
            throw new ArgumentException($"Invalid icon name '{iconName}'.", nameof(iconName));
        }

        return trimmed.EndsWith(".svg", StringComparison.OrdinalIgnoreCase)
            ? trimmed
            : $"{trimmed}.svg";
    }

    private static void ApplyStrokeColor(SvgDocument document, Color strokeColor)
    {
        var strokeServer = new SvgColourServer(strokeColor);

        // Lucide icons use stroke="currentColor" and fill="none"; avoid filling hollow shapes.
        document.Color = strokeServer;
        if (document.Stroke != SvgPaintServer.None)
        {
            document.Stroke = strokeServer;
        }

        foreach (SvgElement element in document.Descendants())
        {
            if (element.Color != SvgPaintServer.None && element.Color is not null)
            {
                element.Color = strokeServer;
            }

            if (element.Stroke != SvgPaintServer.None && element.Stroke is not null)
            {
                element.Stroke = strokeServer;
            }

            if (element.Fill != SvgPaintServer.None && element.Fill is not null)
            {
                element.Fill = strokeServer;
            }
        }
    }
}
