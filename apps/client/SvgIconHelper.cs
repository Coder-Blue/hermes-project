using System.Reflection;

using Svg;

namespace client;

/// <summary>
/// Helper class to load Lucide .svg files at runtime and render them into Bitmaps for WinForms controls.
/// </summary>
public static class SvgIconHelper
{
    private const string IconsFolderRelativePath = "Assets\\Icons";
    private const string EmbeddedResourcePrefix = "client.Assets.Icons.";

    /// <summary>
    /// Loads an SVG file from Assets/Icons, applies the requested stroke color, and renders it as a Bitmap.
    /// </summary>
    public static Bitmap LoadIcon(string fileName, int size, Color color)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(size);

        string safeFileName = NormalizeFileName(fileName);
        SvgDocument svgDocument = OpenSvgDocument(safeFileName);

        ApplyColor(svgDocument, color);
        svgDocument.Width = size;
        svgDocument.Height = size;

        return svgDocument.Draw(size, size);
    }

    private static string NormalizeFileName(string fileName)
    {
        if (string.IsNullOrWhiteSpace(fileName))
        {
            throw new ArgumentException("Icon file name cannot be empty.", nameof(fileName));
        }

        string trimmed = fileName.Trim();
        if (trimmed.Contains("..", StringComparison.Ordinal)
            || trimmed.Contains('/')
            || trimmed.Contains('\\')
            || Path.IsPathRooted(trimmed))
        {
            throw new ArgumentException($"Invalid icon file name: '{fileName}'.", nameof(fileName));
        }

        return trimmed.EndsWith(".svg", StringComparison.OrdinalIgnoreCase)
            ? trimmed
            : $"{trimmed}.svg";
    }

    private static SvgDocument OpenSvgDocument(string fileName)
    {
        string iconPath = Path.Combine(AppContext.BaseDirectory, IconsFolderRelativePath, fileName);
        if (File.Exists(iconPath))
        {
            return SvgDocument.Open(iconPath);
        }

        // Fallback to embedded SVG resource when Visual Studio Designer shadow-copies the DLL without Content files.
        Assembly assembly = typeof(SvgIconHelper).Assembly;
        using Stream? resourceStream = assembly.GetManifestResourceStream($"{EmbeddedResourcePrefix}{fileName}");
        if (resourceStream is not null)
        {
            return SvgDocument.Open<SvgDocument>(resourceStream);
        }

        throw new FileNotFoundException($"SVG icon not found at '{iconPath}'.", iconPath);
    }

    private static void ApplyColor(SvgDocument document, Color color)
    {
        var paintServer = new SvgColourServer(color);

        // Lucide icons use stroke="currentColor" and fill="none"; only recolor strokes so hollow icons stay transparent.
        document.Color = paintServer;
        if (document.Stroke != SvgPaintServer.None)
        {
            document.Stroke = paintServer;
        }

        foreach (SvgElement element in document.Descendants())
        {
            if (element.Color is not null && element.Color != SvgPaintServer.None)
            {
                element.Color = paintServer;
            }

            if (element.Stroke is not null && element.Stroke != SvgPaintServer.None)
            {
                element.Stroke = paintServer;
            }

            if (element.Fill is not null && element.Fill != SvgPaintServer.None)
            {
                element.Fill = paintServer;
            }
        }
    }
}
