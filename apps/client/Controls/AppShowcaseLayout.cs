namespace client.Controls;

public readonly record struct AppShowcaseGeometry(
    RectangleF StageBounds,
    RectangleF SecondaryCard,
    RectangleF PrimaryCard,
    RectangleF AccentCard,
    float CornerRadius);

public static class AppShowcaseLayout
{
    private const float VirtualStageSize = 460f;
    private const float OuterPaddingRatio = 0.10f;
    private const float BaseCornerRadius = 24f;

    private static readonly RectangleF VirtualSecondary = new(18f, 26f, 200f, 228f);
    private static readonly RectangleF VirtualPrimary = new(148f, 68f, 294f, 344f);
    private static readonly RectangleF VirtualAccent = new(46f, 220f, 166f, 216f);

    public static AppShowcaseGeometry Calculate(Size clientSize)
    {
        if (clientSize.Width <= 0 || clientSize.Height <= 0)
        {
            return new AppShowcaseGeometry(
                RectangleF.Empty,
                RectangleF.Empty,
                RectangleF.Empty,
                RectangleF.Empty,
                0f);
        }

        float minSide = Math.Min(clientSize.Width, clientSize.Height);
        float padding = minSide * OuterPaddingRatio;
        float stageSide = Math.Max(1f, minSide - (padding * 2f));

        float stageX = (clientSize.Width - stageSide) / 2f;
        float stageY = (clientSize.Height - stageSide) / 2f;
        RectangleF stageBounds = new(stageX, stageY, stageSide, stageSide);

        float scale = stageSide / VirtualStageSize;

        RectangleF secondaryCard = Project(VirtualSecondary, stageBounds, scale);
        RectangleF primaryCard = Project(VirtualPrimary, stageBounds, scale);
        RectangleF accentCard = Project(VirtualAccent, stageBounds, scale);
        float cornerRadius = Math.Clamp(BaseCornerRadius * scale, 8f, 36f);

        return new AppShowcaseGeometry(stageBounds, secondaryCard, primaryCard, accentCard, cornerRadius);
    }

    private static RectangleF Project(RectangleF virtualRect, RectangleF stageBounds, float scale)
    {
        return new RectangleF(
            stageBounds.X + (virtualRect.X * scale),
            stageBounds.Y + (virtualRect.Y * scale),
            virtualRect.Width * scale,
            virtualRect.Height * scale);
    }
}
