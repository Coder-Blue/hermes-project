using client.Components.Layouts;
using Xunit;

namespace client.Tests;

public sealed class WindowPlacementTests
{
    [Theory]
    [InlineData(3840, 2120, 96, 1440, 900)]
    [InlineData(2560, 1400, 96, 1440, 900)]
    [InlineData(1920, 1040, 96, 1440, 884)]
    public void HighResolutionScreensUseAFullSizedWindow(
        int screenWidth,
        int screenHeight,
        int dpi,
        int expectedWidth,
        int expectedHeight)
    {
        Size fitted = WindowPlacement.FitInitialSize(
            new Size(1216, 779),
            new Size(1000, 620),
            new Rectangle(0, 0, screenWidth, screenHeight),
            dpi);

        Assert.Equal(new Size(expectedWidth, expectedHeight), fitted);
    }

    [Fact]
    public void DefaultWindowFitsInsideSmallerScreens()
    {
        Size fitted = WindowPlacement.FitInitialSize(
            new Size(1216, 779),
            new Size(1000, 620),
            new Rectangle(0, 0, 1366, 728),
            96);

        Assert.True(fitted.Width <= 1318);
        Assert.True(fitted.Height <= 680);
        Assert.True(fitted.Width >= 1000);
        Assert.True(fitted.Height >= 620);
    }

    [Fact]
    public void ScaledDisplayKeepsLogicalTargetSize()
    {
        Size fitted = WindowPlacement.FitInitialSize(
            new Size(2426, 1551),
            new Size(2000, 1240),
            new Rectangle(0, 0, 2880, 1704),
            192);

        Assert.Equal(new Size(2448, 1551), fitted);
    }
}
