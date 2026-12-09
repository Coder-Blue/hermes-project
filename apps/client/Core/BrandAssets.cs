using System.Reflection;

using Svg;

namespace client.Core;

public static class BrandAssets
{
    private const string LogoResource = "client.Assets.Favicons.hermes.svg";

    public static Bitmap LoadLogo(int size)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(size);

        Assembly assembly = typeof(BrandAssets).Assembly;
        using Stream stream = assembly.GetManifestResourceStream(LogoResource)
            ?? throw new InvalidOperationException($"Embedded brand asset missing: {LogoResource}");

        SvgDocument document = SvgDocument.Open<SvgDocument>(stream);
        document.Width = size;
        document.Height = size;
        return document.Draw(size, size);
    }
}
