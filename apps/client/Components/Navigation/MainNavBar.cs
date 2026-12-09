using client.Components.Layouts;
using client.Core;
using client.Core.Theme;

namespace client.Components.Navigation;

public partial class MainNavBar : UserControl
{
    private readonly AppFonts fonts = new();
    private Bitmap? logoIcon;
    private Bitmap? roomsTabIcon;
    private Bitmap? chatsTabIcon;
    private Bitmap? friendsTabIcon;
    private Bitmap? bellIcon;
    private Bitmap? profileIcon;
    private bool isDateMode;
    private bool resourcesDisposed;

    public MainNavBar()
    {
        InitializeComponent();
        ConfigureTooltips();
        LoadSvgIcons();
        ApplyTheme(dateMode: false);
        SelectTab(MainTab.Rooms);
    }

    public event Action<MainTab>? TabSelected;

    public event Action? NotificationsRequested;

    public event Action? ProfileRequested;

    public MainTab ActiveTab { get; private set; } = MainTab.Rooms;

    internal Button NotificationButton => btnNotifications;

    internal Button ProfileButton => btnProfile;

    public void ApplyTheme(bool dateMode)
    {
        isDateMode = dateMode;
        Color barColor = dateMode ? AppPalette.DateMode : AppPalette.Primary;
        Color activeTabColor = dateMode ? AppPalette.DateModeActive : AppPalette.PrimaryActive;

        BackColor = barColor;
        pnlTopBar.BackColor = barColor;
        tblTopBar.BackColor = barColor;
        flpBrand.BackColor = barColor;
        picLogo.BackColor = barColor;
        lblBrand.BackColor = barColor;
        flpNavTabs.BackColor = barColor;
        flpActions.BackColor = barColor;
        pnlTabRooms.BackColor = barColor;
        pnlTabChats.BackColor = barColor;
        pnlTabFriends.BackColor = barColor;

        lblBrand.Font = fonts.Brand;
        lblBrand.ForeColor = AppPalette.TextInverse;

        btnNotifications.BackColor = barColor;
        btnNotifications.FlatAppearance.MouseOverBackColor = activeTabColor;
        btnProfile.BackColor = barColor;
        btnProfile.FlatAppearance.MouseOverBackColor = activeTabColor;
        ControlLayout.KeepRoundedCorners(btnNotifications, 20);
        ControlLayout.KeepRoundedCorners(btnProfile, 20);

        ApplyTabStyles(barColor, activeTabColor);
    }

    public void SelectTab(MainTab tab)
    {
        ActiveTab = tab;
        ApplyTabStyles(
            isDateMode ? AppPalette.DateMode : AppPalette.Primary,
            isDateMode ? AppPalette.DateModeActive : AppPalette.PrimaryActive);
    }

    protected override void OnLayout(LayoutEventArgs e)
    {
        base.OnLayout(e);
        AlignBrand();
    }

    private void AlignBrand()
    {
        if (flpBrand is null || picLogo is null || lblBrand is null)
        {
            return;
        }

        int labelHeight = lblBrand.PreferredHeight;
        int logoHeight = picLogo.Height;
        int rowHeight = Math.Max(labelHeight, logoHeight);
        int logoTop = Math.Max(0, (rowHeight - logoHeight) / 2);
        int labelTop = Math.Max(0, (rowHeight - labelHeight) / 2);
        if (picLogo.Margin.Top == logoTop && lblBrand.Margin.Top == labelTop)
        {
            return;
        }

        picLogo.Margin = new Padding(0, logoTop, 8, 0);
        lblBrand.Margin = new Padding(0, labelTop, 0, 0);
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            DisposeManagedResources();
        }

        base.Dispose(disposing);

        if (disposing)
        {
            fonts.Dispose();
        }
    }

    private void ApplyTabStyles(Color barColor, Color activeTabColor)
    {
        StyleNavTab(btnTabRooms, ActiveTab == MainTab.Rooms, barColor, activeTabColor);
        StyleNavTab(btnTabChats, ActiveTab == MainTab.Chats, barColor, activeTabColor);
        StyleNavTab(btnTabFriends, ActiveTab == MainTab.Friends, barColor, activeTabColor);
    }

    private void StyleNavTab(Button button, bool isActive, Color barColor, Color activeTabColor)
    {
        button.BackColor = isActive ? activeTabColor : barColor;
        button.ForeColor = AppPalette.TextInverse;
        button.FlatAppearance.MouseOverBackColor = activeTabColor;
        button.FlatAppearance.MouseDownBackColor = activeTabColor;
        button.Font = isActive ? fonts.NavTabActive : fonts.NavTab;
        ControlLayout.KeepRoundedCorners(button, 10);
    }

    private void ConfigureTooltips()
    {
        tipTopBar.SetToolTip(btnNotifications, "Thông báo");
        tipTopBar.SetToolTip(btnProfile, "Hồ sơ");
        tipTopBar.SetToolTip(btnTabRooms, "Phòng");
        tipTopBar.SetToolTip(btnTabChats, "Trò chuyện");
        tipTopBar.SetToolTip(btnTabFriends, "Bạn bè");
    }

    private void LoadSvgIcons()
    {
        logoIcon = BrandAssets.LoadLogo(128);
        roomsTabIcon = SvgIconHelper.LoadIcon("video.svg", 36, AppPalette.TextInverse);
        chatsTabIcon = SvgIconHelper.LoadIcon("message-circle.svg", 36, AppPalette.TextInverse);
        friendsTabIcon = SvgIconHelper.LoadIcon("users.svg", 36, AppPalette.TextInverse);
        bellIcon = SvgIconHelper.LoadIcon("bell.svg", 28, AppPalette.TextInverse);
        profileIcon = SvgIconHelper.LoadIcon("circle-user.svg", 30, AppPalette.TextInverse);

        picLogo.Image = logoIcon;
        btnTabRooms.Image = roomsTabIcon;
        btnTabChats.Image = chatsTabIcon;
        btnTabFriends.Image = friendsTabIcon;
        btnNotifications.Image = bellIcon;
        btnProfile.Image = profileIcon;
    }

    private void btnTabRooms_Click(object? sender, EventArgs e)
    {
        TabSelected?.Invoke(MainTab.Rooms);
    }

    private void btnTabChats_Click(object? sender, EventArgs e)
    {
        TabSelected?.Invoke(MainTab.Chats);
    }

    private void btnTabFriends_Click(object? sender, EventArgs e)
    {
        TabSelected?.Invoke(MainTab.Friends);
    }

    private void btnNotifications_Click(object? sender, EventArgs e)
    {
        NotificationsRequested?.Invoke();
    }

    private void btnProfile_Click(object? sender, EventArgs e)
    {
        ProfileRequested?.Invoke();
    }

    private void DisposeManagedResources()
    {
        if (resourcesDisposed)
        {
            return;
        }

        resourcesDisposed = true;
        picLogo.Image = null;
        btnTabRooms.Image = null;
        btnTabChats.Image = null;
        btnTabFriends.Image = null;
        btnNotifications.Image = null;
        btnProfile.Image = null;

        logoIcon?.Dispose();
        roomsTabIcon?.Dispose();
        chatsTabIcon?.Dispose();
        friendsTabIcon?.Dispose();
        bellIcon?.Dispose();
        profileIcon?.Dispose();
    }
}
