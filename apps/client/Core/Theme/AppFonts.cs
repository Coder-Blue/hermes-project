namespace client.Core.Theme;

internal sealed class AppFonts : IDisposable
{
    private readonly Font[] ownedFonts;

    public AppFonts()
    {
        Display = AppTypeface.Create(30F, FontStyle.Bold);
        Brand = AppTypeface.Create(14F, FontStyle.Bold);
        Title = AppTypeface.Create(22F, FontStyle.Bold);
        Heading = AppTypeface.Create(20F, FontStyle.Bold);
        DialogTitle = AppTypeface.Create(16F, FontStyle.Bold);
        Lead = AppTypeface.Create(12F, FontStyle.Regular);
        Subtitle = AppTypeface.Create(10F, FontStyle.Regular);
        Placeholder = AppTypeface.Create(10.5F, FontStyle.Regular);
        Body = AppTypeface.Create(9.5F, FontStyle.Regular);
        BodyStrong = AppTypeface.Create(9.5F, FontStyle.Bold);
        Caption = AppTypeface.Create(9F, FontStyle.Regular);
        Footnote = AppTypeface.Create(8.5F, FontStyle.Regular);
        LinkStrong = AppTypeface.Create(9.5F, FontStyle.Bold);
        Button = AppTypeface.Create(10.5F, FontStyle.Bold);
        NavTab = AppTypeface.Create(9F, FontStyle.Regular);
        NavTabActive = AppTypeface.Create(9F, FontStyle.Bold);
        CameraLabel = AppTypeface.Create(11F, FontStyle.Regular);

        ownedFonts =
        [
            Display,
            Brand,
            Title,
            Heading,
            DialogTitle,
            Lead,
            Subtitle,
            Placeholder,
            Body,
            BodyStrong,
            Caption,
            Footnote,
            LinkStrong,
            Button,
            NavTab,
            NavTabActive,
            CameraLabel,
        ];
    }

    public Font Display { get; }

    public Font Brand { get; }

    public Font Title { get; }

    public Font Heading { get; }

    public Font DialogTitle { get; }

    public Font Lead { get; }

    public Font Subtitle { get; }

    public Font Placeholder { get; }

    public Font Body { get; }

    public Font BodyStrong { get; }

    public Font Caption { get; }

    public Font Footnote { get; }

    public Font LinkStrong { get; }

    public Font Button { get; }

    public Font NavTab { get; }

    public Font NavTabActive { get; }

    public Font CameraLabel { get; }

    public void Dispose()
    {
        foreach (Font font in ownedFonts)
        {
            font.Dispose();
        }
    }
}
