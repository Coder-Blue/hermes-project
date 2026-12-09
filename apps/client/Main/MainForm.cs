using client.Auth.Login;
using client.Core;
using client.Core.Theme;
using client.Core.Ui;

namespace client.Main;

public enum MainTab
{
    Rooms,
    Chats,
    Friends,
}

public partial class MainForm : HermesForm
{
    private readonly LoginForm? loginForm;
    private readonly string currentUser;

    private Bitmap? logoIcon;
    private Bitmap? roomsTabIcon;
    private Bitmap? chatsTabIcon;
    private Bitmap? friendsTabIcon;
    private Bitmap? bellIcon;
    private Bitmap? profileIcon;
    private Bitmap? menuUserIcon;
    private Bitmap? menuSettingsIcon;
    private Bitmap? menuSignOutIcon;

    private MainTab activeTab = MainTab.Rooms;
    private bool resourcesDisposed;

    public MainForm()
        : this(null, "demo@hermes.app")
    {
    }

    public MainForm(LoginForm? parentLoginForm, string signedInUser)
    {
        loginForm = parentLoginForm;
        currentUser = string.IsNullOrWhiteSpace(signedInUser) ? "demo@hermes.app" : signedInUser;

        InitializeComponent();
        ConfigureTooltips();
        ApplyMaterialTheme(isDateMode: false);
        LoadSvgIcons();
        ApplyCustomLayoutStyles();
        SelectTab(MainTab.Rooms);
    }

    public bool IsDateModeActive { get; private set; }

    internal bool IsSigningOut { get; private set; }

    public void SelectTab(MainTab tab)
    {
        activeTab = tab;

        roomsView.Visible = tab == MainTab.Rooms;
        chatsView.Visible = tab == MainTab.Chats;
        friendsView.Visible = tab == MainTab.Friends;

        ApplyCustomLayoutStyles();
    }

    public void SignOutToLogin()
    {
        IsSigningOut = true;

        if (IsDateModeActive)
        {
            IsDateModeActive = false;
            ApplyMaterialTheme(isDateMode: false);
        }

        if (loginForm is not null && !loginForm.IsDisposed)
        {
            loginForm.RestoreWindowFrom(this);
            loginForm.Show();
        }

        Close();
    }

    private void ConfigureTooltips()
    {
        tipTopBar.SetToolTip(btnNotifications, "Thông báo");
        tipTopBar.SetToolTip(btnProfile, "Hồ sơ");
        tipTopBar.SetToolTip(btnTabRooms, "Phòng");
        tipTopBar.SetToolTip(btnTabChats, "Trò chuyện");
        tipTopBar.SetToolTip(btnTabFriends, "Bạn bè");
    }

    private void ApplyCustomLayoutStyles()
    {
        Color barColor = IsDateModeActive ? AppPalette.DateMode : AppPalette.Primary;
        Color activeTabColor = IsDateModeActive ? AppPalette.DateModeActive : AppPalette.PrimaryActive;

        BackColor = AppPalette.Workspace;
        pnlWorkspace.BackColor = AppPalette.Workspace;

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

        lblBrand.Font = Fonts.Brand;
        lblBrand.ForeColor = AppPalette.TextInverse;

        btnNotifications.BackColor = barColor;
        btnNotifications.FlatAppearance.MouseOverBackColor = activeTabColor;
        btnProfile.BackColor = barColor;
        btnProfile.FlatAppearance.MouseOverBackColor = activeTabColor;
        ControlLayout.KeepRoundedCorners(btnNotifications, 20);
        ControlLayout.KeepRoundedCorners(btnProfile, 20);

        StyleNavTab(btnTabRooms, activeTab == MainTab.Rooms, barColor, activeTabColor);
        StyleNavTab(btnTabChats, activeTab == MainTab.Chats, barColor, activeTabColor);
        StyleNavTab(btnTabFriends, activeTab == MainTab.Friends, barColor, activeTabColor);

        roomsView.ApplyCustomLayoutStyles();
        chatsView.ApplyCustomLayoutStyles();
        friendsView.ApplyCustomLayoutStyles();
    }

    private void StyleNavTab(
        Button button,
        bool isActive,
        Color barColor,
        Color activeColor)
    {
        button.BackColor = isActive ? activeColor : barColor;
        button.ForeColor = AppPalette.TextInverse;
        button.FlatAppearance.MouseOverBackColor = activeColor;
        button.FlatAppearance.MouseDownBackColor = activeColor;
        button.Font = isActive ? Fonts.NavTabActive : Fonts.NavTab;
        ControlLayout.KeepRoundedCorners(button, 10);
    }

    private void LoadSvgIcons()
    {
        // Replace the placeholder logo with the final Hermes image when it exists.
        logoIcon = SvgIconHelper.LoadIcon("video.svg", 24, AppPalette.TextInverse);
        roomsTabIcon = SvgIconHelper.LoadIcon("video.svg", 20, AppPalette.TextInverse);
        chatsTabIcon = SvgIconHelper.LoadIcon("message-circle.svg", 20, AppPalette.TextInverse);
        friendsTabIcon = SvgIconHelper.LoadIcon("users.svg", 20, AppPalette.TextInverse);
        bellIcon = SvgIconHelper.LoadIcon("bell.svg", 20, AppPalette.TextInverse);
        profileIcon = SvgIconHelper.LoadIcon("circle-user.svg", 24, AppPalette.TextInverse);
        menuUserIcon = SvgIconHelper.LoadIcon("user.svg", 16, AppPalette.DeviceIcon);
        menuSettingsIcon = SvgIconHelper.LoadIcon("settings.svg", 16, AppPalette.DeviceIcon);
        menuSignOutIcon = SvgIconHelper.LoadIcon("log-out.svg", 16, AppPalette.DeviceIcon);

        picLogo.Image = logoIcon;
        btnTabRooms.Image = roomsTabIcon;
        btnTabChats.Image = chatsTabIcon;
        btnTabFriends.Image = friendsTabIcon;
        btnNotifications.Image = bellIcon;
        btnProfile.Image = profileIcon;

        mnuProfile.Image = menuUserIcon;
        mnuSettings.Image = menuSettingsIcon;
        mnuSignOut.Image = menuSignOutIcon;
    }

    private void roomsView_DateModeChanged(object? sender, bool isDateMode)
    {
        IsDateModeActive = isDateMode;
        ApplyMaterialTheme(isDateMode);
        ApplyCustomLayoutStyles();
    }

    private void TabRooms_Click(object? sender, EventArgs e)
    {
        SelectTab(MainTab.Rooms);
    }

    private void TabChats_Click(object? sender, EventArgs e)
    {
        SelectTab(MainTab.Chats);
    }

    private void TabFriends_Click(object? sender, EventArgs e)
    {
        SelectTab(MainTab.Friends);
    }

    private void btnNotifications_Click(object? sender, EventArgs e)
    {
        ctxNotifications.Show(btnNotifications, new Point(0, btnNotifications.Height));
    }

    private void btnProfile_Click(object? sender, EventArgs e)
    {
        ctxProfile.Show(btnProfile, new Point(0, btnProfile.Height));
    }

    private void mnuViewAllNotifications_Click(object? sender, EventArgs e)
    {
        MessageBox.Show(this, "Lịch sử thông báo sẽ được kết nối với máy chủ sau.", "Thông báo", MessageBoxButtons.OK, MessageBoxIcon.Information);
    }

    private void mnuProfile_Click(object? sender, EventArgs e)
    {
        MessageBox.Show(this, $"Đang đăng nhập với tài khoản: {currentUser}", "Hồ sơ", MessageBoxButtons.OK, MessageBoxIcon.Information);
    }

    private void mnuSettings_Click(object? sender, EventArgs e)
    {
        MessageBox.Show(this, "Trang cài đặt sẽ được cập nhật sau.", "Cài đặt", MessageBoxButtons.OK, MessageBoxIcon.Information);
    }

    private void mnuSignOut_Click(object? sender, EventArgs e)
    {
        SignOutToLogin();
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
        mnuProfile.Image = null;
        mnuSettings.Image = null;
        mnuSignOut.Image = null;

        logoIcon?.Dispose();
        roomsTabIcon?.Dispose();
        chatsTabIcon?.Dispose();
        friendsTabIcon?.Dispose();
        bellIcon?.Dispose();
        profileIcon?.Dispose();
        menuUserIcon?.Dispose();
        menuSettingsIcon?.Dispose();
        menuSignOutIcon?.Dispose();
    }
}
