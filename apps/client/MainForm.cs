using MaterialSkin;
using MaterialSkin.Controls;

namespace client;

public enum MainTab
{
    Rooms,
    Chats,
    Friends,
}

public partial class MainForm : MaterialForm
{
    private static readonly Color DefaultTopBarColor = Color.FromArgb(63, 81, 181);
    private static readonly Color DefaultActiveTabColor = Color.FromArgb(83, 100, 198);
    private static readonly Color LovePinkTopBarColor = Color.FromArgb(233, 30, 99);
    private static readonly Color LovePinkActiveTabColor = Color.FromArgb(240, 82, 134);
    private static readonly Color WorkspaceBgColor = Color.FromArgb(248, 250, 252);
    private static readonly Color MenuIconColor = Color.FromArgb(71, 85, 105);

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

    private Font? brandFont;
    private Font? tabFont;
    private Font? tabActiveFont;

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
        ConfigureMaterialTheme(isLoveMode: false);
        LoadSvgIcons();
        SyncFlushTopBarPadding();
        SelectTab(MainTab.Rooms);
    }

    public bool IsLoveModeActive { get; private set; }

    internal bool IsSigningOut { get; private set; }

    protected override void OnLayout(LayoutEventArgs levent)
    {
        SyncFlushTopBarPadding();
        base.OnLayout(levent);
    }

    private void SyncFlushTopBarPadding()
    {
        // Keep pnlTopBar flush directly beneath MaterialForm's header and against left/right edges.
        Padding flushPadding = new(0, UserArea.Top, 0, 0);
        if (Padding != flushPadding)
        {
            Padding = flushPadding;
        }
    }

    private void ConfigureTooltips()
    {
        tipTopBar.SetToolTip(btnNotifications, "Thông báo");
        tipTopBar.SetToolTip(btnProfile, "Hồ sơ");
    }

    public void SelectTab(MainTab tab)
    {
        activeTab = tab;

        roomsView.Visible = tab == MainTab.Rooms;
        chatsView.Visible = tab == MainTab.Chats;
        friendsView.Visible = tab == MainTab.Friends;

        pnlTabRoomsIndicator.Visible = tab == MainTab.Rooms;
        pnlTabChatsIndicator.Visible = tab == MainTab.Chats;
        pnlTabFriendsIndicator.Visible = tab == MainTab.Friends;

        ApplyCustomLayoutStyles();
    }

    public void SignOutToLogin()
    {
        IsSigningOut = true;

        // Restore default Indigo/Blue MaterialSkin theme before returning to LoginForm.
        if (IsLoveModeActive)
        {
            ConfigureMaterialTheme(isLoveMode: false);
        }

        if (loginForm is not null && !loginForm.IsDisposed)
        {
            loginForm.RestoreWindowFrom(this);
            loginForm.Show();
        }

        Close();
    }

    private void ConfigureMaterialTheme(bool isLoveMode)
    {
        IsLoveModeActive = isLoveMode;

        MaterialSkinManager skinManager = MaterialSkinManager.Instance;
        skinManager.AddFormToManage(this);
        skinManager.Theme = MaterialSkinManager.Themes.LIGHT;
        skinManager.ColorScheme = isLoveMode
            ? new ColorScheme(
                Primary.Pink500,
                Primary.Pink700,
                Primary.Pink100,
                Accent.Pink200,
                TextShade.WHITE)
            : new ColorScheme(
                Primary.Indigo500,
                Primary.Indigo700,
                Primary.Indigo100,
                Accent.Indigo200,
                TextShade.WHITE);

        ApplyCustomLayoutStyles();
    }

    private void ApplyCustomLayoutStyles()
    {
        Color barColor = IsLoveModeActive ? LovePinkTopBarColor : DefaultTopBarColor;
        Color activeTabColor = IsLoveModeActive ? LovePinkActiveTabColor : DefaultActiveTabColor;

        BackColor = WorkspaceBgColor;
        pnlWorkspace.BackColor = WorkspaceBgColor;

        pnlTopBar.BackColor = barColor;
        tblTopBar.BackColor = barColor;
        flpBrand.BackColor = barColor;
        picLogo.BackColor = barColor;
        lblBrand.BackColor = barColor;
        flpNavTabs.BackColor = barColor;
        flpActions.BackColor = barColor;

        btnNotifications.BackColor = barColor;
        btnNotifications.FlatAppearance.MouseOverBackColor = activeTabColor;
        btnProfile.BackColor = barColor;
        btnProfile.FlatAppearance.MouseOverBackColor = activeTabColor;

        brandFont ??= new Font("Segoe UI Semibold", 14F, FontStyle.Bold);
        tabFont ??= new Font("Segoe UI", 9F, FontStyle.Regular);
        tabActiveFont ??= new Font("Segoe UI Semibold", 9F, FontStyle.Bold);

        lblBrand.Font = brandFont;
        lblBrand.ForeColor = Color.White;

        StyleNavTab(pnlTabRooms, picTabRooms, lblTabRooms, activeTab == MainTab.Rooms, barColor, activeTabColor);
        StyleNavTab(pnlTabChats, picTabChats, lblTabChats, activeTab == MainTab.Chats, barColor, activeTabColor);
        StyleNavTab(pnlTabFriends, picTabFriends, lblTabFriends, activeTab == MainTab.Friends, barColor, activeTabColor);

        roomsView.ApplyCustomLayoutStyles();
        chatsView.ApplyCustomLayoutStyles();
        friendsView.ApplyCustomLayoutStyles();
    }

    private void StyleNavTab(
        Panel tabPanel,
        PictureBox iconBox,
        Label textLabel,
        bool isActive,
        Color barColor,
        Color activeColor)
    {
        Color background = isActive ? activeColor : barColor;
        tabPanel.BackColor = background;
        iconBox.BackColor = background;
        textLabel.BackColor = background;
        textLabel.Font = isActive ? tabActiveFont : tabFont;
        textLabel.ForeColor = Color.White;
    }

    private void LoadSvgIcons()
    {
        // Developer logo slot: replace this SVG with your final Hermes logo image later.
        // Example: picLogo.Image = Image.FromFile(Path.Combine(AppContext.BaseDirectory, "Assets", "logo.png"));
        logoIcon = SvgIconHelper.LoadIcon("video.svg", 24, Color.White);
        roomsTabIcon = SvgIconHelper.LoadIcon("video.svg", 20, Color.White);
        chatsTabIcon = SvgIconHelper.LoadIcon("message-circle.svg", 20, Color.White);
        friendsTabIcon = SvgIconHelper.LoadIcon("users.svg", 20, Color.White);
        bellIcon = SvgIconHelper.LoadIcon("bell.svg", 20, Color.White);
        profileIcon = SvgIconHelper.LoadIcon("circle-user.svg", 24, Color.White);
        menuUserIcon = SvgIconHelper.LoadIcon("user.svg", 16, MenuIconColor);
        menuSettingsIcon = SvgIconHelper.LoadIcon("settings.svg", 16, MenuIconColor);
        menuSignOutIcon = SvgIconHelper.LoadIcon("log-out.svg", 16, MenuIconColor);

        picLogo.Image = logoIcon;
        picTabRooms.Image = roomsTabIcon;
        picTabChats.Image = chatsTabIcon;
        picTabFriends.Image = friendsTabIcon;
        btnNotifications.Image = bellIcon;
        btnProfile.Image = profileIcon;

        mnuProfile.Image = menuUserIcon;
        mnuSettings.Image = menuSettingsIcon;
        mnuSignOut.Image = menuSignOutIcon;
    }

    private void roomsView_LoveModeChanged(object? sender, bool isLoveMode)
    {
        ConfigureMaterialTheme(isLoveMode);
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
        MaterialSkinManager.Instance.RemoveFormToManage(this);

        picLogo.Image = null;
        picTabRooms.Image = null;
        picTabChats.Image = null;
        picTabFriends.Image = null;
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

        brandFont?.Dispose();
        tabFont?.Dispose();
        tabActiveFont?.Dispose();
    }
}
