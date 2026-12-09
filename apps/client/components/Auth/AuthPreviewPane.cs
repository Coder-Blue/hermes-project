using client.Components.Layouts;
using client.Core;
using client.Core.Theme;

namespace client.Components.Auth;

public partial class AuthPreviewPane : UserControl
{
    private readonly AppFonts fonts = new();
    private Bitmap? brandIcon;
    private bool resourcesDisposed;

    public AuthPreviewPane()
    {
        InitializeComponent();
        ApplyPalette();
        LoadBrandIcon();
    }

    public void SetPreviewImage(Image? image)
    {
        picAppPreview.Image = image;
        bool hasImage = image is not null;
        picAppPreview.Visible = hasImage;
        pnlBrandContentHost.Visible = !hasImage;
    }

    protected override void OnLoad(EventArgs e)
    {
        base.OnLoad(e);
        ApplyPalette();
    }

    internal void ApplyPalette()
    {
        BackColor = AppPalette.Primary;
        picAppPreview.BackColor = AppPalette.Primary;
        pnlBrandContentHost.BackColor = AppPalette.Primary;
        pnlBrandContent.BackColor = AppPalette.Primary;
        pnlBrandMark.BackColor = AppPalette.Surface;
        picBrandMark.BackColor = AppPalette.Surface;
        lblBrandName.BackColor = AppPalette.Primary;
        lblBrandTagline.BackColor = AppPalette.Primary;
        lblAgeNote.BackColor = AppPalette.Primary;

        lblBrandName.Font = fonts.Display;
        lblBrandName.ForeColor = AppPalette.TextInverse;
        lblBrandTagline.Font = fonts.Lead;
        lblBrandTagline.ForeColor = Color.FromArgb(224, 231, 255);
        lblAgeNote.Font = fonts.Caption;
        lblAgeNote.ForeColor = Color.FromArgb(199, 210, 254);

        ControlLayout.KeepRoundedCorners(pnlBrandMark, 24);
    }

    private void LoadBrandIcon()
    {
        brandIcon = SvgIconHelper.LoadIcon("video.svg", 56, AppPalette.Primary);
        picBrandMark.Image = brandIcon;
    }

    private void DisposeManagedResources()
    {
        if (resourcesDisposed)
        {
            return;
        }

        resourcesDisposed = true;
        picBrandMark.Image = null;
        brandIcon?.Dispose();
    }

    private void DisposeFonts()
    {
        fonts.Dispose();
    }
}
