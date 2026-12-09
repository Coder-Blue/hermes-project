using client.Auth.Login;
using client.Components.Dialogs;
using client.Components.Layouts;
using client.Components.Navigation;
using client.Core;
using client.Core.Theme;

namespace client.Main;

public partial class MainForm : HermesForm
{
    private readonly LoginForm? loginForm;
    private readonly string currentUser;

    private Bitmap? menuUserIcon;
    private Bitmap? menuSettingsIcon;
    private Bitmap? menuSignOutIcon;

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
        ApplyMaterialTheme(isDateMode: false);
        LoadSvgIcons();
        ApplyCustomLayoutStyles();
        SelectTab(MainTab.Rooms);
    }

    public bool IsDateModeActive { get; private set; }

    internal bool IsSigningOut { get; private set; }

    public void SelectTab(MainTab tab)
    {
        roomsView.Visible = tab == MainTab.Rooms;
        chatsView.Visible = tab == MainTab.Chats;
        friendsView.Visible = tab == MainTab.Friends;
        navBar.SelectTab(tab);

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

    private void ApplyCustomLayoutStyles()
    {
        BackColor = AppPalette.Workspace;
        pnlWorkspace.BackColor = AppPalette.Workspace;

        navBar.ApplyTheme(IsDateModeActive);
        roomsView.ApplyCustomLayoutStyles();
        chatsView.ApplyCustomLayoutStyles();
        friendsView.ApplyCustomLayoutStyles();
    }

    private void LoadSvgIcons()
    {
        menuUserIcon = SvgIconHelper.LoadIcon("user.svg", 16, AppPalette.DeviceIcon);
        menuSettingsIcon = SvgIconHelper.LoadIcon("settings.svg", 16, AppPalette.DeviceIcon);
        menuSignOutIcon = SvgIconHelper.LoadIcon("log-out.svg", 16, AppPalette.DeviceIcon);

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

    private void navBar_TabSelected(MainTab tab)
    {
        SelectTab(tab);
    }

    private void navBar_NotificationsRequested()
    {
        Button anchor = navBar.NotificationButton;
        ctxNotifications.Show(anchor, new Point(0, anchor.Height));
    }

    private void navBar_ProfileRequested()
    {
        Button anchor = navBar.ProfileButton;
        ctxProfile.Show(anchor, new Point(0, anchor.Height));
    }

    private void mnuViewAllNotifications_Click(object? sender, EventArgs e)
    {
        AppDialog.ShowInfo(this, "Thông báo", "Lịch sử thông báo sẽ được kết nối với máy chủ sau.");
    }

    private void mnuProfile_Click(object? sender, EventArgs e)
    {
        AppDialog.ShowInfo(this, "Hồ sơ", $"Đang đăng nhập với tài khoản: {currentUser}");
    }

    private void mnuSettings_Click(object? sender, EventArgs e)
    {
        AppDialog.ShowInfo(this, "Cài đặt", "Trang cài đặt sẽ được cập nhật sau.");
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

        mnuProfile.Image = null;
        mnuSettings.Image = null;
        mnuSignOut.Image = null;

        menuUserIcon?.Dispose();
        menuSettingsIcon?.Dispose();
        menuSignOutIcon?.Dispose();
    }
}
