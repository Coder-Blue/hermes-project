using System.ComponentModel;

using client.Components.Navigation;
using client.Main.Views.Chats;
using client.Main.Views.Friends;
using client.Main.Views.Rooms;

namespace client.Main;

partial class MainForm
{
    private IContainer components = null;

    private MainNavBar navBar;

    private ContextMenuStrip ctxNotifications;
    private ToolStripMenuItem mnuNoNotifications;
    private ToolStripMenuItem mnuViewAllNotifications;

    private ContextMenuStrip ctxProfile;
    private ToolStripMenuItem mnuProfile;
    private ToolStripMenuItem mnuSettings;
    private ToolStripSeparator mnuProfileSeparator;
    private ToolStripMenuItem mnuSignOut;

    private Panel pnlWorkspace;
    private RoomsView roomsView;
    private ChatsView chatsView;
    private FriendsView friendsView;

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            DisposeManagedResources();
            if (components != null)
            {
                components.Dispose();
            }
        }

        base.Dispose(disposing);
    }

    private void InitializeComponent()
    {
        components = new Container();
        navBar = new MainNavBar();
        ctxNotifications = new ContextMenuStrip(components);
        mnuNoNotifications = new ToolStripMenuItem();
        mnuViewAllNotifications = new ToolStripMenuItem();
        ctxProfile = new ContextMenuStrip(components);
        mnuProfile = new ToolStripMenuItem();
        mnuSettings = new ToolStripMenuItem();
        mnuProfileSeparator = new ToolStripSeparator();
        mnuSignOut = new ToolStripMenuItem();
        pnlWorkspace = new Panel();
        roomsView = new RoomsView();
        chatsView = new ChatsView();
        friendsView = new FriendsView();

        ctxNotifications.SuspendLayout();
        ctxProfile.SuspendLayout();
        pnlWorkspace.SuspendLayout();
        SuspendLayout();

        // navBar (Brand, icon tabs, notifications, profile)
        navBar.Dock = DockStyle.Top;
        navBar.Name = "mainNavBar";
        navBar.Size = new Size(1200, 64);
        navBar.TabIndex = 0;
        navBar.TabSelected += navBar_TabSelected;
        navBar.NotificationsRequested += navBar_NotificationsRequested;
        navBar.ProfileRequested += navBar_ProfileRequested;

        // ctxNotifications
        ctxNotifications.Items.AddRange([mnuNoNotifications, mnuViewAllNotifications]);
        ctxNotifications.Name = "ctxNotifications";

        mnuNoNotifications.Enabled = false;
        mnuNoNotifications.Name = "mnuNoNotifications";
        mnuNoNotifications.Text = "Chưa có thông báo mới";

        mnuViewAllNotifications.Name = "mnuViewAllNotifications";
        mnuViewAllNotifications.Text = "Xem tất cả thông báo...";
        mnuViewAllNotifications.Click += mnuViewAllNotifications_Click;

        // ctxProfile
        ctxProfile.Items.AddRange([mnuProfile, mnuSettings, mnuProfileSeparator, mnuSignOut]);
        ctxProfile.Name = "ctxProfile";

        mnuProfile.Name = "mnuProfile";
        mnuProfile.Text = "Hồ sơ";
        mnuProfile.Click += mnuProfile_Click;

        mnuSettings.Name = "mnuSettings";
        mnuSettings.Text = "Cài đặt";
        mnuSettings.Click += mnuSettings_Click;

        mnuProfileSeparator.Name = "mnuProfileSeparator";

        mnuSignOut.Name = "mnuSignOut";
        mnuSignOut.Text = "Đăng xuất";
        mnuSignOut.Click += mnuSignOut_Click;

        // pnlWorkspace (Hosts RoomsView, ChatsView, FriendsView)
        pnlWorkspace.Controls.Add(roomsView);
        pnlWorkspace.Controls.Add(chatsView);
        pnlWorkspace.Controls.Add(friendsView);
        pnlWorkspace.Dock = DockStyle.Fill;
        pnlWorkspace.Margin = Padding.Empty;
        pnlWorkspace.Name = "pnlWorkspace";

        roomsView.Dock = DockStyle.Fill;
        roomsView.Name = "roomsView";
        roomsView.DateModeChanged += roomsView_DateModeChanged;

        chatsView.Dock = DockStyle.Fill;
        chatsView.Name = "chatsView";
        chatsView.Visible = false;

        friendsView.Dock = DockStyle.Fill;
        friendsView.Name = "friendsView";
        friendsView.Visible = false;

        // MainForm (Add pnlWorkspace before navBar so Top docks above Fill)
        AutoScaleDimensions = new SizeF(96F, 96F);
        AutoScaleMode = AutoScaleMode.Dpi;
        ClientSize = new Size(1200, 740);
        Controls.Add(pnlWorkspace);
        Controls.Add(navBar);
        MaximizeBox = true;
        MinimizeBox = true;
        MinimumSize = new Size(1000, 620);
        Name = "MainForm";
        Sizable = true;
        StartPosition = FormStartPosition.CenterScreen;
        Text = "Hermes";

        ctxNotifications.ResumeLayout(false);
        ctxProfile.ResumeLayout(false);
        pnlWorkspace.ResumeLayout(false);
        ResumeLayout(false);
    }
}
