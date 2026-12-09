using client.Core;
using client.Core.Theme;

using Xunit;

namespace client.Tests;

public sealed class ThemeAssetsTests
{
    [Fact]
    public void LoadsBundledBeVietnamProTypeface()
    {
        using Font font = AppTypeface.Create(12F, FontStyle.Bold);

        Assert.Contains("Be Vietnam Pro", font.FontFamily.Name, StringComparison.OrdinalIgnoreCase);
        Assert.True(font.Bold);
    }

    [Fact]
    public void LoadsTransparentBrandLogoAtRequestedSize()
    {
        using Bitmap logo = BrandAssets.LoadLogo(64);

        Assert.Equal(64, logo.Width);
        Assert.Equal(64, logo.Height);
        Assert.Equal(0, logo.GetPixel(0, 0).A);
        Assert.True(logo.GetPixel(32, 32).A > 0);
    }
}
