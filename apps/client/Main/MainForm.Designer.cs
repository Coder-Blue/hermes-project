using System.ComponentModel;

using client.Main.Views.Chats;
using client.Main.Views.Friends;
using client.Main.Views.Rooms;

namespace client.Main;

partial class MainForm
{
    private IContainer components = null;

    private Panel pnlTopBar;
    private TableLayoutPanel tblTopBar;
    private FlowLayoutPanel flpBrand;
    private PictureBox picLogo;
    private Label lblBrand;

    private FlowLayoutPanel flpNavTabs;
    private Panel pnlTabRooms;
    private Button btnTabRooms;

    private Panel pnlTabChats;
    private Button btnTabChats;

    private Panel pnlTabFriends;
    private Button btnTabFriends;

    private FlowLayoutPanel flpActions;
    private Button btnNotifications;
    private Button btnProfile;

    private ToolTip tipTopBar;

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
        pnlTopBar = new Panel();
        tblTopBar = new TableLayoutPanel();
        flpBrand = new FlowLayoutPanel();
        picLogo = new PictureBox();
        lblBrand = new Label();
        flpNavTabs = new FlowLayoutPanel();
        pnlTabRooms = new Panel();
        btnTabRooms = new Button();
        pnlTabChats = new Panel();
        btnTabChats = new Button();
        pnlTabFriends = new Panel();
        btnTabFriends = new Button();
        flpActions = new FlowLayoutPanel();
        btnNotifications = new Button();
        btnProfile = new Button();
        tipTopBar = new ToolTip(components);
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

        pnlTopBar.SuspendLayout();
        tblTopBar.SuspendLayout();
        flpBrand.SuspendLayout();
        ((ISupportInitialize)picLogo).BeginInit();
        flpNavTabs.SuspendLayout();
        pnlTabRooms.SuspendLayout();
        pnlTabChats.SuspendLayout();
        pnlTabFriends.SuspendLayout();
        flpActions.SuspendLayout();
        ctxNotifications.SuspendLayout();
        ctxProfile.SuspendLayout();
        pnlWorkspace.SuspendLayout();
        SuspendLayout();

        // pnlTopBar (Flush top navigation bar, height 64px)
        pnlTopBar.BackColor = Color.FromArgb(63, 81, 181);
        pnlTopBar.Controls.Add(tblTopBar);
        pnlTopBar.Dock = DockStyle.Top;
        pnlTopBar.Height = 64;
        pnlTopBar.Margin = Padding.Empty;
        pnlTopBar.Name = "pnlTopBar";
        pnlTopBar.Padding = new Padding(16, 0, 16, 0);

        // tblTopBar (3 columns: Left Brand, Center Tabs, Right Actions)
        tblTopBar.ColumnCount = 3;
        tblTopBar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 25F));
        tblTopBar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50F));
        tblTopBar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 25F));
        tblTopBar.Controls.Add(flpBrand, 0, 0);
        tblTopBar.Controls.Add(flpNavTabs, 1, 0);
        tblTopBar.Controls.Add(flpActions, 2, 0);
        tblTopBar.Dock = DockStyle.Fill;
        tblTopBar.Margin = new Padding(0);
        tblTopBar.Name = "tblTopBar";
        tblTopBar.RowCount = 1;
        tblTopBar.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

        // flpBrand (Left app logo + name)
        flpBrand.Anchor = AnchorStyles.Left;
        flpBrand.AutoSize = true;
        flpBrand.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        flpBrand.Controls.Add(picLogo);
        flpBrand.Controls.Add(lblBrand);
        flpBrand.Margin = new Padding(0);
        flpBrand.Name = "flpBrand";
        flpBrand.WrapContents = false;

        // picLogo (App logo slot)
        picLogo.Margin = new Padding(0, 2, 8, 0);
        picLogo.Name = "picLogo";
        picLogo.Size = new Size(28, 28);
        picLogo.SizeMode = PictureBoxSizeMode.Zoom;
        picLogo.TabStop = false;

        // lblBrand
        lblBrand.AutoSize = true;
        lblBrand.ForeColor = Color.White;
        lblBrand.Margin = new Padding(0, 3, 0, 0);
        lblBrand.Name = "lblBrand";
        lblBrand.Text = "Hermes";

        // flpNavTabs (Center 3 main tabs: Rooms, Chats, Friends)
        flpNavTabs.Anchor = AnchorStyles.None;
        flpNavTabs.AutoSize = true;
        flpNavTabs.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        flpNavTabs.Controls.Add(pnlTabRooms);
        flpNavTabs.Controls.Add(pnlTabChats);
        flpNavTabs.Controls.Add(pnlTabFriends);
        flpNavTabs.Margin = new Padding(0);
        flpNavTabs.Name = "flpNavTabs";
        flpNavTabs.WrapContents = false;

        // pnlTabRooms
        pnlTabRooms.Controls.Add(btnTabRooms);
        pnlTabRooms.Margin = new Padding(0);
        pnlTabRooms.Name = "pnlTabRooms";
        pnlTabRooms.Padding = new Padding(6, 8, 6, 8);
        pnlTabRooms.Size = new Size(110, 64);

        btnTabRooms.AccessibleDescription = "Chuyển đến khu vực phòng";
        btnTabRooms.AccessibleName = "Phòng";
        btnTabRooms.Cursor = Cursors.Hand;
        btnTabRooms.Dock = DockStyle.Fill;
        btnTabRooms.FlatAppearance.BorderSize = 0;
        btnTabRooms.FlatStyle = FlatStyle.Flat;
        btnTabRooms.Font = new Font("Segoe UI", 9F, FontStyle.Regular);
        btnTabRooms.ForeColor = Color.White;
        btnTabRooms.ImageAlign = ContentAlignment.TopCenter;
        btnTabRooms.Margin = new Padding(0);
        btnTabRooms.Name = "btnTabRooms";
        btnTabRooms.Padding = new Padding(0, 6, 0, 0);
        btnTabRooms.Size = new Size(98, 48);
        btnTabRooms.TabIndex = 0;
        btnTabRooms.Text = "Phòng";
        btnTabRooms.TextAlign = ContentAlignment.MiddleCenter;
        btnTabRooms.TextImageRelation = TextImageRelation.ImageAboveText;
        btnTabRooms.UseVisualStyleBackColor = false;
        btnTabRooms.Click += TabRooms_Click;

        // pnlTabChats
        pnlTabChats.Controls.Add(btnTabChats);
        pnlTabChats.Margin = new Padding(0);
        pnlTabChats.Name = "pnlTabChats";
        pnlTabChats.Padding = new Padding(6, 8, 6, 8);
        pnlTabChats.Size = new Size(110, 64);

        btnTabChats.AccessibleDescription = "Chuyển đến khu vực trò chuyện";
        btnTabChats.AccessibleName = "Trò chuyện";
        btnTabChats.Cursor = Cursors.Hand;
        btnTabChats.Dock = DockStyle.Fill;
        btnTabChats.FlatAppearance.BorderSize = 0;
        btnTabChats.FlatStyle = FlatStyle.Flat;
        btnTabChats.Font = new Font("Segoe UI", 9F, FontStyle.Regular);
        btnTabChats.ForeColor = Color.White;
        btnTabChats.ImageAlign = ContentAlignment.TopCenter;
        btnTabChats.Margin = new Padding(0);
        btnTabChats.Name = "btnTabChats";
        btnTabChats.Padding = new Padding(0, 6, 0, 0);
        btnTabChats.Size = new Size(98, 48);
        btnTabChats.TabIndex = 1;
        btnTabChats.Text = "Trò chuyện";
        btnTabChats.TextAlign = ContentAlignment.MiddleCenter;
        btnTabChats.TextImageRelation = TextImageRelation.ImageAboveText;
        btnTabChats.UseVisualStyleBackColor = false;
        btnTabChats.Click += TabChats_Click;

        // pnlTabFriends
        pnlTabFriends.Controls.Add(btnTabFriends);
        pnlTabFriends.Margin = new Padding(0);
        pnlTabFriends.Name = "pnlTabFriends";
        pnlTabFriends.Padding = new Padding(6, 8, 6, 8);
        pnlTabFriends.Size = new Size(110, 64);

        btnTabFriends.AccessibleDescription = "Chuyển đến khu vực bạn bè";
        btnTabFriends.AccessibleName = "Bạn bè";
        btnTabFriends.Cursor = Cursors.Hand;
        btnTabFriends.Dock = DockStyle.Fill;
        btnTabFriends.FlatAppearance.BorderSize = 0;
        btnTabFriends.FlatStyle = FlatStyle.Flat;
        btnTabFriends.Font = new Font("Segoe UI", 9F, FontStyle.Regular);
        btnTabFriends.ForeColor = Color.White;
        btnTabFriends.ImageAlign = ContentAlignment.TopCenter;
        btnTabFriends.Margin = new Padding(0);
        btnTabFriends.Name = "btnTabFriends";
        btnTabFriends.Padding = new Padding(0, 6, 0, 0);
        btnTabFriends.Size = new Size(98, 48);
        btnTabFriends.TabIndex = 2;
        btnTabFriends.Text = "Bạn bè";
        btnTabFriends.TextAlign = ContentAlignment.MiddleCenter;
        btnTabFriends.TextImageRelation = TextImageRelation.ImageAboveText;
        btnTabFriends.UseVisualStyleBackColor = false;
        btnTabFriends.Click += TabFriends_Click;

        // flpActions (Right Notifications + Profile buttons)
        flpActions.Anchor = AnchorStyles.Right;
        flpActions.AutoSize = true;
        flpActions.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        flpActions.Controls.Add(btnNotifications);
        flpActions.Controls.Add(btnProfile);
        flpActions.Margin = new Padding(0);
        flpActions.Name = "flpActions";
        flpActions.WrapContents = false;

        btnNotifications.AccessibleName = "Thông báo";
        btnNotifications.Cursor = Cursors.Hand;
        btnNotifications.FlatAppearance.BorderSize = 0;
        btnNotifications.FlatStyle = FlatStyle.Flat;
        btnNotifications.Margin = new Padding(0, 0, 6, 0);
        btnNotifications.Name = "btnNotifications";
        btnNotifications.Size = new Size(40, 40);
        btnNotifications.TabIndex = 3;
        btnNotifications.UseVisualStyleBackColor = false;
        btnNotifications.Click += btnNotifications_Click;

        btnProfile.AccessibleName = "Hồ sơ";
        btnProfile.Cursor = Cursors.Hand;
        btnProfile.FlatAppearance.BorderSize = 0;
        btnProfile.FlatStyle = FlatStyle.Flat;
        btnProfile.Margin = new Padding(0);
        btnProfile.Name = "btnProfile";
        btnProfile.Size = new Size(40, 40);
        btnProfile.TabIndex = 4;
        btnProfile.UseVisualStyleBackColor = false;
        btnProfile.Click += btnProfile_Click;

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

        // MainForm (Add pnlWorkspace before pnlTopBar so Top docks above Fill)
        AutoScaleDimensions = new SizeF(96F, 96F);
        AutoScaleMode = AutoScaleMode.Dpi;
        ClientSize = new Size(1200, 740);
        Controls.Add(pnlWorkspace);
        Controls.Add(pnlTopBar);
        MaximizeBox = true;
        MinimizeBox = true;
        MinimumSize = new Size(1000, 620);
        Name = "MainForm";
        Sizable = true;
        StartPosition = FormStartPosition.CenterScreen;
        Text = "Hermes";

        pnlTopBar.ResumeLayout(false);
        tblTopBar.ResumeLayout(false);
        tblTopBar.PerformLayout();
        flpBrand.ResumeLayout(false);
        flpBrand.PerformLayout();
        ((ISupportInitialize)picLogo).EndInit();
        flpNavTabs.ResumeLayout(false);
        flpNavTabs.PerformLayout();
        pnlTabRooms.ResumeLayout(false);
        pnlTabChats.ResumeLayout(false);
        pnlTabFriends.ResumeLayout(false);
        flpActions.ResumeLayout(false);
        ctxNotifications.ResumeLayout(false);
        ctxProfile.ResumeLayout(false);
        pnlWorkspace.ResumeLayout(false);
        ResumeLayout(false);
    }
}
