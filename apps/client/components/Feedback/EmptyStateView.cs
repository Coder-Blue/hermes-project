using client.Components.Layouts;
using client.Core;
using client.Core.Theme;

namespace client.Components.Feedback;

public partial class EmptyStateView : UserControl
{
    private readonly AppFonts fonts = new();
    private Bitmap? icon;
    private bool resourcesDisposed;

    public EmptyStateView()
    {
        InitializeComponent();
        ApplyPalette();
    }

    public void Configure(string iconFileName, string heading, string description)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(iconFileName);

        picEmptyIcon.Image = null;
        icon?.Dispose();

        icon = SvgIconHelper.LoadIcon(iconFileName, 48, AppPalette.Primary);
        picEmptyIcon.Image = icon;
        lblEmptyHeading.Text = heading;
        lblEmptyDescription.Text = description;
        lblEmptyHeading.AccessibleName = heading;
        lblEmptyDescription.AccessibleName = description;
    }

    protected override void OnLoad(EventArgs e)
    {
        base.OnLoad(e);
        ApplyPalette();
    }

    internal void ApplyPalette()
    {
        BackColor = AppPalette.Workspace;
        tblEmptyState.BackColor = AppPalette.Workspace;
        pnlEmptyContent.BackColor = AppPalette.Workspace;
        pnlEmptyIconHolder.BackColor = AppPalette.PrimarySoft;
        picEmptyIcon.BackColor = AppPalette.PrimarySoft;
        lblEmptyHeading.BackColor = AppPalette.Workspace;
        lblEmptyDescription.BackColor = AppPalette.Workspace;

        ControlLayout.KeepRoundedCorners(pnlEmptyIconHolder, 24);

        lblEmptyHeading.Font = fonts.Heading;
        lblEmptyHeading.ForeColor = AppPalette.TextPrimary;
        lblEmptyDescription.Font = fonts.Placeholder;
        lblEmptyDescription.ForeColor = AppPalette.TextMuted;
    }

    private void DisposeManagedResources()
    {
        if (resourcesDisposed)
        {
            return;
        }

        resourcesDisposed = true;
        picEmptyIcon.Image = null;
        icon?.Dispose();
    }

    private void DisposeFonts()
    {
        fonts.Dispose();
    }
}
