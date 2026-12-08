using MaterialSkin;
using MaterialSkin.Controls;

namespace client.Theme;

public static class HermesPalette
{
    public static readonly Color PrimaryBlue = Color.FromArgb(0x5E, 0x92, 0xF3);
    public static readonly Color PrimaryBlueHover = Color.FromArgb(0x4A, 0x80, 0xE8);
    public static readonly Color PrimaryBluePressed = Color.FromArgb(0x3B, 0x71, 0xDB);
    public static readonly Color PrimaryBlueDisabled = Color.FromArgb(0xB8, 0xCE, 0xF7);
    public static readonly Color PrimaryBlueSoftFill = Color.FromArgb(0xF0, 0xF6, 0xFF);
    public static readonly Color PrimaryBlueSoftPressed = Color.FromArgb(0xE1, 0xED, 0xFF);
    public static readonly Color FocusRing = Color.FromArgb(140, 0x4A, 0x80, 0xE8);

    public static readonly Color SurfaceWhite = Color.White;
    public static readonly Color DividerGray = Color.FromArgb(0xD9, 0xD9, 0xD9);
    public static readonly Color InputBorder = Color.FromArgb(0xC4, 0xC4, 0xC4);
    public static readonly Color InputBorderHover = Color.FromArgb(0x9C, 0xA3, 0xAF);

    public static readonly Color HeadingText = Color.FromArgb(0x11, 0x18, 0x27);
    public static readonly Color LinkText = Color.FromArgb(0x1F, 0x29, 0x37);
    public static readonly Color PlaceholderText = Color.FromArgb(0x8A, 0x94, 0xA6);
    public static readonly Color ValidationErrorText = Color.FromArgb(0xC6, 0x28, 0x28);
    public static readonly Color IconMuted = Color.FromArgb(0x7B, 0x87, 0x94);

    public static readonly Color ShowcasePrimaryFill = Color.FromArgb(0x60, 0x94, 0xEC);
    public static readonly Color ShowcaseSecondaryFill = Color.FromArgb(0xC5, 0xEA, 0xFF);
    public static readonly Color ShowcaseAccentFill = Color.FromArgb(0x35, 0x7E, 0xC7);
    public static readonly Color ShowcaseShadow = Color.FromArgb(20, 15, 23, 42);
    public static readonly Color ShowcaseDarkPlaceholderText = Color.FromArgb(0x1F, 0x45, 0x6E);
    public static readonly Color ShowcaseLightPlaceholderText = Color.FromArgb(0xF8, 0xFA, 0xFC);

    public const string FontFamilyName = "Segoe UI";

    public static void ApplyMaterialTheme(MaterialForm form)
    {
        ArgumentNullException.ThrowIfNull(form);

        MaterialSkinManager skinManager = MaterialSkinManager.Instance;
        skinManager.AddFormToManage(form);
        skinManager.Theme = MaterialSkinManager.Themes.LIGHT;
        skinManager.ColorScheme = new ColorScheme(
            PrimaryBlue,
            PrimaryBlueHover,
            ShowcaseSecondaryFill,
            PrimaryBlue,
            TextShade.WHITE);

        // MaterialSkin.2 LIGHT defaults to off-white (#F2F2F2); enforce pure #FFFFFF surface.
        form.BackColor = SurfaceWhite;
    }

    public static void DetachMaterialTheme(MaterialForm form)
    {
        ArgumentNullException.ThrowIfNull(form);
        MaterialSkinManager.Instance.RemoveFormToManage(form);
    }

    public static float Scale(float logicalPixels, float deviceDpi)
    {
        float factor = deviceDpi > 0f ? deviceDpi / 96f : 1f;
        return logicalPixels * factor;
    }

    public static int ScaleInt(int logicalPixels, float deviceDpi)
    {
        return Math.Max(1, (int)Math.Round(Scale(logicalPixels, deviceDpi)));
    }
}
