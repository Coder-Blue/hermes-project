using client.Helpers;

using Xunit;

namespace client.Tests;

public sealed class SvgIconHelperTests
{
    [Theory]
    [InlineData("mail")]
    [InlineData("lock")]
    [InlineData("eye")]
    [InlineData("eye-off")]
    [InlineData("image")]
    public void RendersAllRequiredLucideIconsAtRequestedSize(string iconName)
    {
        using Bitmap bitmap = SvgIconHelper.RenderIcon(iconName, Color.FromArgb(0x5E, 0x92, 0xF3), 24);

        Assert.Equal(24, bitmap.Width);
        Assert.Equal(24, bitmap.Height);
    }

    [Fact]
    public void RecolorsStrokeWithoutFillingTransparentInterior()
    {
        Color targetStroke = Color.FromArgb(0x5E, 0x92, 0xF3);
        using Bitmap bitmap = SvgIconHelper.RenderIcon("mail", targetStroke, 48);

        int coloredStrokePixels = 0;
        int transparentPixels = 0;

        for (int y = 0; y < bitmap.Height; y++)
        {
            for (int x = 0; x < bitmap.Width; x++)
            {
                Color pixel = bitmap.GetPixel(x, y);
                if (pixel.A == 0)
                {
                    transparentPixels++;
                }
                else if (pixel.A >= 200
                    && Math.Abs(pixel.R - targetStroke.R) <= 4
                    && Math.Abs(pixel.G - targetStroke.G) <= 4
                    && Math.Abs(pixel.B - targetStroke.B) <= 4)
                {
                    coloredStrokePixels++;
                }
            }
        }

        Assert.True(coloredStrokePixels > 40, $"Expected recolored stroke pixels, found {coloredStrokePixels}.");
        Assert.True(transparentPixels > 1000, $"Expected transparent interior pixels, found {transparentPixels}.");
    }

    [Theory]
    [InlineData(20, 96f, 20)]
    [InlineData(20, 144f, 30)]
    [InlineData(20, 192f, 40)]
    public void ScalesIconPixelSizeForDeviceDpi(int logicalSize, float deviceDpi, int expectedPixels)
    {
        using Bitmap bitmap = SvgIconHelper.RenderIcon("lock", Color.Black, logicalSize, deviceDpi);

        Assert.Equal(expectedPixels, bitmap.Width);
        Assert.Equal(expectedPixels, bitmap.Height);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("../mail")]
    [InlineData("sub/mail")]
    [InlineData("nonexistent-icon")]
    public void RejectsInvalidOrMissingIconNames(string iconName)
    {
        Assert.ThrowsAny<Exception>(() => SvgIconHelper.RenderIcon(iconName, Color.Black, 20));
    }

    [Theory]
    [InlineData("mail")]
    [InlineData("lock")]
    [InlineData("eye")]
    [InlineData("eye-off")]
    [InlineData("image")]
    public void FallsBackToEmbeddedSvgWhenDesignerShadowDirectoryLacksContentFiles(string iconName)
    {
        string missingShadowDir = Path.Combine(Path.GetTempPath(), $"vs-designer-shadow-{Guid.NewGuid():N}");

        using Bitmap bitmap = SvgIconHelper.RenderIcon(iconName, Color.FromArgb(0x5E, 0x92, 0xF3), 24, missingShadowDir);

        Assert.Equal(24, bitmap.Width);
        Assert.Equal(24, bitmap.Height);
    }
}
