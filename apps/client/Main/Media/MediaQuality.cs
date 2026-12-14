namespace client.Main.Media;

internal enum MediaQualityLevel
{
    Unknown,
    Good,
    Fair,
    Poor,
}

internal sealed record MediaQualitySample(double LossRatio, double RttMs, double JitterMs);

internal static class ConnectionQualityEvaluator
{
    internal static MediaQualityLevel Evaluate(MediaQualitySample sample)
    {
        if (sample.LossRatio >= 0.08 || sample.RttMs >= 400 || sample.JitterMs >= 80)
        {
            return MediaQualityLevel.Poor;
        }

        if (sample.LossRatio >= 0.02 || sample.RttMs >= 200 || sample.JitterMs >= 40)
        {
            return MediaQualityLevel.Fair;
        }

        return MediaQualityLevel.Good;
    }
}

internal sealed class ConnectionQualityMonitor
{
    private readonly int poorSamplesBeforeDowngrade;
    private MediaQualityLevel current = MediaQualityLevel.Unknown;
    private int consecutivePoor;

    internal ConnectionQualityMonitor(int poorSamplesBeforeDowngrade = 3)
    {
        this.poorSamplesBeforeDowngrade = Math.Max(1, poorSamplesBeforeDowngrade);
    }

    internal bool Observe(MediaQualityLevel level, out bool shouldDowngrade)
    {
        shouldDowngrade = false;
        bool changed = level != current;
        current = level;
        consecutivePoor = level == MediaQualityLevel.Poor ? consecutivePoor + 1 : 0;
        shouldDowngrade = level == MediaQualityLevel.Poor &&
            consecutivePoor == poorSamplesBeforeDowngrade;

        return changed || shouldDowngrade;
    }
}
