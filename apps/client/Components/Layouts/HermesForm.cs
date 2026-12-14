using System.Runtime.InteropServices;

using client.Core.Theme;

using MaterialSkin;
using MaterialSkin.Controls;

namespace client.Components.Layouts;

public abstract class HermesForm : MaterialForm
{
    private const int WmNcCalcSize = 0x0083;
    private const int DwmwaBorderColor = 34;
    private const int DwmwaCaptionColor = 35;
    private const int DwmwaTextColor = 36;
    private const int DwmwaUseImmersiveDarkMode = 20;
    private const int DwmwaUseImmersiveDarkModeLegacy = 19;

    private Color titleBarColor = AppPalette.Primary;
    private Icon? windowIcon;

    protected HermesForm()
    {
        Fonts = new AppFonts();

        // Keep the native Windows frame for standard window controls and accessibility.
        FormStyle = FormStyles.StatusAndActionBar_None;
        FormBorderStyle = FormBorderStyle.Sizable;
        windowIcon = LoadWindowIcon();
        if (windowIcon is not null)
        {
            Icon = windowIcon;
        }

        MaterialSkinManager.Instance.AddFormToManage(this);
    }

    private protected AppFonts Fonts { get; }

    protected void EnableDpiScaling()
    {
        // Programmatic forms must apply DPI scaling after their controls are added so every child scales once.
        AutoScaleDimensions = new SizeF(96F, 96F);
        AutoScaleMode = AutoScaleMode.Dpi;
    }

    protected void ReapplyBrandFonts() => ApplyBrandControlFonts(this);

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

        titleBarColor = isDateMode ? AppPalette.DateMode : AppPalette.Primary;
        ApplyBrandControlFonts(this);
        if (IsHandleCreated)
        {
            ApplyTitleBarColor();
        }
    }

    private static void ApplyBrandControlFonts(Control parent)
    {
        foreach (Control child in parent.Controls)
        {
            switch (child)
            {
                case MaterialComboBox:
                    child.Font = AppTypeface.Create(10.5F, FontStyle.Regular);
                    break;
                case MaterialTextBox2:
                    child.Font = AppTypeface.Create(10.5F, FontStyle.Regular);
                    break;
                case MaterialCheckbox:
                case MaterialSwitch:
                    child.Font = AppTypeface.Create(9.5F, FontStyle.Regular);
                    break;
                case client.Components.Inputs.RoundedSelect:
                    child.Font = AppTypeface.Create(10.5F, FontStyle.Regular);
                    break;
            }

            ApplyBrandControlFonts(child);
        }
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        ApplyTitleBarColor();
    }

    protected override void OnLoad(EventArgs e)
    {
        base.OnLoad(e);

        if (StartPosition != FormStartPosition.CenterScreen ||
            WindowState != FormWindowState.Normal ||
            FormBorderStyle != FormBorderStyle.Sizable)
        {
            return;
        }

        Rectangle workingArea = Screen.FromControl(this).WorkingArea;
        Size fitted = WindowPlacement.FitInitialSize(Size, MinimumSize, workingArea, DeviceDpi);

        if (fitted == Size)
        {
            return;
        }

        StartPosition = FormStartPosition.Manual;
        Bounds = new Rectangle(
            workingArea.Left + ((workingArea.Width - fitted.Width) / 2),
            workingArea.Top + ((workingArea.Height - fitted.Height) / 2),
            fitted.Width,
            fitted.Height);
    }

    protected override void WndProc(ref Message message)
    {
        if (message.Msg == WmNcCalcSize)
        {
            // MaterialForm suppresses non-client layout; let Windows produce the native frame instead.
            message.Result = DefWindowProc(message.HWnd, message.Msg, message.WParam, message.LParam);
            return;
        }

        base.WndProc(ref message);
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
            windowIcon?.Dispose();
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

    private void ApplyTitleBarColor()
    {
        int darkMode = 1;
        if (DwmSetWindowAttribute(Handle, DwmwaUseImmersiveDarkMode, ref darkMode, sizeof(int)) != 0)
        {
            DwmSetWindowAttribute(Handle, DwmwaUseImmersiveDarkModeLegacy, ref darkMode, sizeof(int));
        }

        int captionColor = ToColorRef(titleBarColor);
        int borderColor = ToColorRef(AppPalette.PrimaryDark);
        int textColor = ToColorRef(AppPalette.TextInverse);

        DwmSetWindowAttribute(Handle, DwmwaCaptionColor, ref captionColor, sizeof(int));
        DwmSetWindowAttribute(Handle, DwmwaBorderColor, ref borderColor, sizeof(int));
        DwmSetWindowAttribute(Handle, DwmwaTextColor, ref textColor, sizeof(int));
    }

    private static Icon? LoadWindowIcon()
    {
        using Stream? iconStream = typeof(HermesForm).Assembly.GetManifestResourceStream("client.Assets.Favicons.hermes-multi.ico");
        return iconStream is null ? null : new Icon(iconStream, SystemInformation.SmallIconSize);
    }

    private static int ToColorRef(Color color) => color.R | (color.G << 8) | (color.B << 16);

    [DllImport("user32.dll")]
    private static extern IntPtr DefWindowProc(IntPtr windowHandle, int message, IntPtr wParam, IntPtr lParam);

    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(IntPtr windowHandle, int attribute, ref int value, int size);
}
