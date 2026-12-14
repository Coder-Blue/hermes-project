using client.Main.Media;
using Xunit;

namespace client.Tests;

public sealed class MediaQualityTests
{
    [Theory]
    [InlineData(0.0, 50, 10, 1)]
    [InlineData(0.019, 199, 39, 1)]
    [InlineData(0.02, 50, 10, 2)]
    [InlineData(0.0, 200, 10, 2)]
    [InlineData(0.0, 50, 40, 2)]
    [InlineData(0.08, 50, 10, 3)]
    [InlineData(0.0, 400, 10, 3)]
    [InlineData(0.0, 50, 80, 3)]
    public void EvaluatesConnectionQuality(
        double lossRatio,
        double rttMs,
        double jitterMs,
        int expected)
    {
        MediaQualityLevel level = ConnectionQualityEvaluator.Evaluate(
            new MediaQualitySample(lossRatio, rttMs, jitterMs));

        Assert.Equal((MediaQualityLevel)expected, level);
    }

    [Fact]
    public void DowngradesOnceAfterThreePoorSamples()
    {
        var monitor = new ConnectionQualityMonitor();

        Assert.True(monitor.Observe(MediaQualityLevel.Poor, out bool firstDowngrade));
        Assert.False(firstDowngrade);
        Assert.False(monitor.Observe(MediaQualityLevel.Poor, out bool secondDowngrade));
        Assert.False(secondDowngrade);
        Assert.True(monitor.Observe(MediaQualityLevel.Poor, out bool thirdDowngrade));
        Assert.True(thirdDowngrade);
        Assert.False(monitor.Observe(MediaQualityLevel.Poor, out bool fourthDowngrade));
        Assert.False(fourthDowngrade);
    }

    [Fact]
    public void ResetsThePoorStreakAfterRecovery()
    {
        var monitor = new ConnectionQualityMonitor();

        monitor.Observe(MediaQualityLevel.Poor, out _);
        monitor.Observe(MediaQualityLevel.Poor, out _);
        monitor.Observe(MediaQualityLevel.Good, out _);
        Assert.True(monitor.Observe(MediaQualityLevel.Poor, out bool firstAfterRecovery));
        Assert.False(firstAfterRecovery);
        Assert.False(monitor.Observe(MediaQualityLevel.Poor, out bool secondAfterRecovery));
        Assert.False(secondAfterRecovery);
        Assert.True(monitor.Observe(MediaQualityLevel.Poor, out bool downgrade));
        Assert.True(downgrade);
    }

    [Fact]
    public void DowngradesImmediatelyWhenTheThresholdIsOne()
    {
        var monitor = new ConnectionQualityMonitor(poorSamplesBeforeDowngrade: 1);

        Assert.True(monitor.Observe(MediaQualityLevel.Poor, out bool downgrade));
        Assert.True(downgrade);
    }

    [Fact]
    public void ReportsNoChangeWhileTheLevelStaysTheSame()
    {
        var monitor = new ConnectionQualityMonitor();

        Assert.True(monitor.Observe(MediaQualityLevel.Good, out bool firstChange));
        Assert.False(firstChange);
        Assert.False(monitor.Observe(MediaQualityLevel.Good, out bool secondChange));
        Assert.False(secondChange);
        Assert.True(monitor.Observe(MediaQualityLevel.Fair, out bool thirdChange));
        Assert.False(thirdChange);
    }
}
