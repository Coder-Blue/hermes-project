using client.Core.Theme;

using MaterialSkin;
using MaterialSkin.Controls;

namespace client.Core.Ui;

public abstract class HermesForm : MaterialForm
{
    protected HermesForm()
    {
        Fonts = new AppFonts();
        MaterialSkinManager.Instance.AddFormToManage(this);
    }

    private protected AppFonts Fonts { get; }

    protected void ApplyMaterialTheme(bool isDateMode)
    {
        MaterialSkinManager skinManager = MaterialSkinManager.Instance;
        skinManager.Theme = MaterialSkinManager.Themes.LIGHT;
        skinManager.ColorScheme = isDateMode
            ? new ColorScheme(
                AppPalette.DateMode,
                AppPalette.DateModeDark,
                AppPalette.DateModeSoft,
                AppPalette.DateAccent,
                TextShade.WHITE)
            : new ColorScheme(
                AppPalette.Primary,
                AppPalette.PrimaryDark,
                AppPalette.PrimarySoft,
                AppPalette.Accent,
                TextShade.WHITE);
    }

    protected override void OnLayout(LayoutEventArgs levent)
    {
        SyncFlushContentPadding();
        base.OnLayout(levent);
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            MaterialSkinManager.Instance.RemoveFormToManage(this);
        }

        base.Dispose(disposing);

        if (disposing)
        {
            Fonts.Dispose();
        }
    }

    private void SyncFlushContentPadding()
    {
        Padding flushPadding = new(0, UserArea.Top, 0, 0);
        if (Padding != flushPadding)
        {
            Padding = flushPadding;
        }
    }
}
