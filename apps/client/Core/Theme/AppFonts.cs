namespace client.Core.Theme;

internal sealed class AppFonts : IDisposable
{
    private readonly Font[] ownedFonts;

    public AppFonts()
    {
        Display = new Font("Segoe UI", 30F, FontStyle.Bold);
        Brand = new Font("Segoe UI", 14F, FontStyle.Bold);
        Title = new Font("Segoe UI", 22F, FontStyle.Bold);
        Heading = new Font("Segoe UI", 20F, FontStyle.Bold);
        DialogTitle = new Font("Segoe UI", 16F, FontStyle.Bold);
        Lead = new Font("Segoe UI", 12F, FontStyle.Regular);
        Subtitle = new Font("Segoe UI", 10F, FontStyle.Regular);
        Placeholder = new Font("Segoe UI", 10.5F, FontStyle.Regular);
        Body = new Font("Segoe UI", 9.5F, FontStyle.Regular);
        BodyStrong = new Font("Segoe UI", 9.5F, FontStyle.Bold);
        Caption = new Font("Segoe UI", 9F, FontStyle.Regular);
        Footnote = new Font("Segoe UI", 8.5F, FontStyle.Regular);
        LinkStrong = new Font("Segoe UI", 9.5F, FontStyle.Bold);
        Button = new Font("Segoe UI", 10.5F, FontStyle.Bold);
        NavTab = new Font("Segoe UI", 9F, FontStyle.Regular);
        NavTabActive = new Font("Segoe UI", 9F, FontStyle.Bold);
        CameraLabel = new Font("Segoe UI", 11F, FontStyle.Regular);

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
