using client.Core;

using Xunit;

namespace client.Tests;

public sealed class SvgIconHelperTests
{
    [Theory]
    [InlineData("mail.svg")]
    [InlineData("lock.svg")]
    [InlineData("eye.svg")]
    [InlineData("eye-off.svg")]
    [InlineData("log-in.svg")]
    [InlineData("image.svg")]
    [InlineData("phone.svg")]
    [InlineData("user.svg")]
    [InlineData("user-plus.svg")]
    [InlineData("calendar.svg")]
    [InlineData("send.svg")]
    [InlineData("arrow-left.svg")]
    [InlineData("key-round.svg")]
    [InlineData("shield-check.svg")]
    [InlineData("video.svg")]
    [InlineData("message-circle.svg")]
    [InlineData("users.svg")]
    [InlineData("bell.svg")]
    [InlineData("circle-user.svg")]
    [InlineData("more-vertical.svg")]
    [InlineData("camera.svg")]
    [InlineData("search.svg")]
    [InlineData("paperclip.svg")]
    [InlineData("log-out.svg")]
    [InlineData("settings.svg")]
    [InlineData("mic.svg")]
    [InlineData("volume-2.svg")]
    [InlineData("info.svg")]
    [InlineData("pin.svg")]
    [InlineData("smile.svg")]
    [InlineData("bell-off.svg")]
    [InlineData("chevron-down.svg")]
    [InlineData("reply.svg")]
    [InlineData("corner-up-left.svg")]
    [InlineData("more-horizontal.svg")]
    [InlineData("play.svg")]
    [InlineData("x.svg")]
    [InlineData("chevron-up.svg")]
    [InlineData("pencil.svg")]
    [InlineData("palette.svg")]
    [InlineData("type.svg")]
    [InlineData("file-text.svg")]
    [InlineData("link.svg")]
    [InlineData("shield.svg")]
    [InlineData("circle-slash.svg")]
    [InlineData("minus-circle.svg")]
    [InlineData("alert-octagon.svg")]
    [InlineData("contact.svg")]
    [InlineData("user-check.svg")]
    [InlineData("arrow-up-down.svg")]
    [InlineData("filter.svg")]
    [InlineData("check.svg")]
    [InlineData("user-minus.svg")]
    public void LoadsAllRequiredLucideSvgIconsAtRequestedSize(string iconFileName)
    {
        using Bitmap bitmap = SvgIconHelper.LoadIcon(iconFileName, 24, Color.FromArgb(63, 81, 181));

        Assert.Equal(24, bitmap.Width);
        Assert.Equal(24, bitmap.Height);
    }

    [Fact]
    public void RecolorsStrokeWithoutFillingTransparentInterior()
    {
        Color targetStroke = Color.FromArgb(63, 81, 181);
        using Bitmap bitmap = SvgIconHelper.LoadIcon("mail.svg", 48, targetStroke);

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
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("../mail.svg")]
    [InlineData("sub/mail.svg")]
    [InlineData("missing-icon.svg")]
    public void RejectsInvalidOrMissingIconFileNames(string iconFileName)
    {
        Assert.ThrowsAny<Exception>(() => SvgIconHelper.LoadIcon(iconFileName, 24, Color.Black));
    }

    [Fact]
    public void RejectsNonPositiveIconSize()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => SvgIconHelper.LoadIcon("mail.svg", 0, Color.Black));
        Assert.Throws<ArgumentOutOfRangeException>(() => SvgIconHelper.LoadIcon("mail.svg", -16, Color.Black));
    }
}
