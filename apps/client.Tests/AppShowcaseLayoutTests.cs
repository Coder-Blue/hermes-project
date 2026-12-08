using client.Controls;
using client.Helpers;

using Xunit;

namespace client.Tests;

public sealed class AppShowcaseLayoutTests
{
    [Theory]
    [InlineData(440, 520)]
    [InlineData(640, 720)]
    [InlineData(960, 1040)]
    [InlineData(1280, 1400)]
    [InlineData(1920, 2100)]
    [InlineData(1200, 420)]
    [InlineData(320, 900)]
    public void PreservesCardOverlapAndContainmentAcrossViewports(int width, int height)
    {
        AppShowcaseGeometry geometry = AppShowcaseLayout.Calculate(new Size(width, height));

        Assert.True(geometry.StageBounds.Width > 0);
        Assert.True(geometry.StageBounds.Height > 0);
        Assert.InRange(Math.Abs(geometry.StageBounds.Width - geometry.StageBounds.Height), 0f, 0.5f);

        Assert.True(geometry.StageBounds.Contains(geometry.PrimaryCard));
        Assert.True(geometry.StageBounds.Contains(geometry.SecondaryCard));
        Assert.True(geometry.StageBounds.Contains(geometry.AccentCard));

        Assert.True(geometry.SecondaryCard.IntersectsWith(geometry.PrimaryCard));
        Assert.True(geometry.AccentCard.IntersectsWith(geometry.PrimaryCard));
        Assert.True(geometry.AccentCard.IntersectsWith(geometry.SecondaryCard));

        Assert.True(geometry.SecondaryCard.Left < geometry.PrimaryCard.Left);
        Assert.True(geometry.SecondaryCard.Top < geometry.PrimaryCard.Top);
        Assert.True(geometry.AccentCard.Top > geometry.SecondaryCard.Top);
        Assert.True(geometry.AccentCard.Bottom > geometry.PrimaryCard.Bottom);
        Assert.True(geometry.PrimaryCard.Width > geometry.SecondaryCard.Width);
        Assert.True(geometry.PrimaryCard.Width > geometry.AccentCard.Width);
        Assert.True(geometry.CornerRadius > 0);
    }

    [Theory]
    [InlineData(0, 0)]
    [InlineData(-10, 100)]
    [InlineData(100, 0)]
    public void ReturnsEmptyGeometryForDegenerateSizes(int width, int height)
    {
        AppShowcaseGeometry geometry = AppShowcaseLayout.Calculate(new Size(width, height));

        Assert.Equal(RectangleF.Empty, geometry.StageBounds);
        Assert.Equal(RectangleF.Empty, geometry.PrimaryCard);
    }

    [Fact]
    public void CalculatesAspectFillCoverSourceRectCentered()
    {
        RectangleF landscapeIntoPortrait = GraphicsPathHelper.CalculateCoverSourceRect(
            new Size(1600, 900),
            new RectangleF(0, 0, 200, 300));

        Assert.Equal(900f, landscapeIntoPortrait.Height, 1);
        Assert.Equal(600f, landscapeIntoPortrait.Width, 1);
        Assert.Equal(500f, landscapeIntoPortrait.X, 1);
        Assert.Equal(0f, landscapeIntoPortrait.Y, 1);

        RectangleF portraitIntoLandscape = GraphicsPathHelper.CalculateCoverSourceRect(
            new Size(600, 1200),
            new RectangleF(0, 0, 400, 200));

        Assert.Equal(600f, portraitIntoLandscape.Width, 1);
        Assert.Equal(300f, portraitIntoLandscape.Height, 1);
        Assert.Equal(0f, portraitIntoLandscape.X, 1);
        Assert.Equal(450f, portraitIntoLandscape.Y, 1);
    }
}
