using System.ComponentModel;

using client.Views;

namespace client;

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
    private PictureBox picTabRooms;
    private Label lblTabRooms;
    private Panel pnlTabRoomsIndicator;

    private Panel pnlTabChats;
    private PictureBox picTabChats;
    private Label lblTabChats;
    private Panel pnlTabChatsIndicator;

    private Panel pnlTabFriends;
    private PictureBox picTabFriends;
    private Label lblTabFriends;
    private Panel pnlTabFriendsIndicator;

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
        picTabRooms = new PictureBox();
        lblTabRooms = new Label();
        pnlTabRoomsIndicator = new Panel();
        pnlTabChats = new Panel();
        picTabChats = new PictureBox();
        lblTabChats = new Label();
        pnlTabChatsIndicator = new Panel();
        pnlTabFriends = new Panel();
        picTabFriends = new PictureBox();
        lblTabFriends = new Label();
        pnlTabFriendsIndicator = new Panel();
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
        ((ISupportInitialize)picTabRooms).BeginInit();
        pnlTabChats.SuspendLayout();
        ((ISupportInitialize)picTabChats).BeginInit();
        pnlTabFriends.SuspendLayout();
        ((ISupportInitialize)picTabFriends).BeginInit();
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
        pnlTabRooms.Controls.Add(lblTabRooms);
        pnlTabRooms.Controls.Add(picTabRooms);
        pnlTabRooms.Controls.Add(pnlTabRoomsIndicator);
        pnlTabRooms.Cursor = Cursors.Hand;
        pnlTabRooms.Margin = new Padding(0);
        pnlTabRooms.Name = "pnlTabRooms";
        pnlTabRooms.Size = new Size(110, 64);
        pnlTabRooms.Click += TabRooms_Click;

        picTabRooms.Cursor = Cursors.Hand;
        picTabRooms.Dock = DockStyle.Top;
        picTabRooms.Height = 34;
        picTabRooms.Name = "picTabRooms";
        picTabRooms.Padding = new Padding(0, 8, 0, 0);
        picTabRooms.SizeMode = PictureBoxSizeMode.CenterImage;
        picTabRooms.TabStop = false;
        picTabRooms.Click += TabRooms_Click;

        lblTabRooms.Cursor = Cursors.Hand;
        lblTabRooms.Dock = DockStyle.Fill;
        lblTabRooms.ForeColor = Color.White;
        lblTabRooms.Name = "lblTabRooms";
        lblTabRooms.Text = "Phòng";
        lblTabRooms.TextAlign = ContentAlignment.TopCenter;
        lblTabRooms.Click += TabRooms_Click;

        pnlTabRoomsIndicator.BackColor = Color.White;
        pnlTabRoomsIndicator.Dock = DockStyle.Bottom;
        pnlTabRoomsIndicator.Height = 3;
        pnlTabRoomsIndicator.Name = "pnlTabRoomsIndicator";

        // pnlTabChats
        pnlTabChats.Controls.Add(lblTabChats);
        pnlTabChats.Controls.Add(picTabChats);
        pnlTabChats.Controls.Add(pnlTabChatsIndicator);
        pnlTabChats.Cursor = Cursors.Hand;
        pnlTabChats.Margin = new Padding(0);
        pnlTabChats.Name = "pnlTabChats";
        pnlTabChats.Size = new Size(110, 64);
        pnlTabChats.Click += TabChats_Click;

        picTabChats.Cursor = Cursors.Hand;
        picTabChats.Dock = DockStyle.Top;
        picTabChats.Height = 34;
        picTabChats.Name = "picTabChats";
        picTabChats.Padding = new Padding(0, 8, 0, 0);
        picTabChats.SizeMode = PictureBoxSizeMode.CenterImage;
        picTabChats.TabStop = false;
        picTabChats.Click += TabChats_Click;

        lblTabChats.Cursor = Cursors.Hand;
        lblTabChats.Dock = DockStyle.Fill;
        lblTabChats.ForeColor = Color.White;
        lblTabChats.Name = "lblTabChats";
        lblTabChats.Text = "Trò chuyện";
        lblTabChats.TextAlign = ContentAlignment.TopCenter;
        lblTabChats.Click += TabChats_Click;

        pnlTabChatsIndicator.BackColor = Color.White;
        pnlTabChatsIndicator.Dock = DockStyle.Bottom;
        pnlTabChatsIndicator.Height = 3;
        pnlTabChatsIndicator.Name = "pnlTabChatsIndicator";
        pnlTabChatsIndicator.Visible = false;

        // pnlTabFriends
        pnlTabFriends.Controls.Add(lblTabFriends);
        pnlTabFriends.Controls.Add(picTabFriends);
        pnlTabFriends.Controls.Add(pnlTabFriendsIndicator);
        pnlTabFriends.Cursor = Cursors.Hand;
        pnlTabFriends.Margin = new Padding(0);
        pnlTabFriends.Name = "pnlTabFriends";
        pnlTabFriends.Size = new Size(110, 64);
        pnlTabFriends.Click += TabFriends_Click;

        picTabFriends.Cursor = Cursors.Hand;
        picTabFriends.Dock = DockStyle.Top;
        picTabFriends.Height = 34;
        picTabFriends.Name = "picTabFriends";
        picTabFriends.Padding = new Padding(0, 8, 0, 0);
        picTabFriends.SizeMode = PictureBoxSizeMode.CenterImage;
        picTabFriends.TabStop = false;
        picTabFriends.Click += TabFriends_Click;

        lblTabFriends.Cursor = Cursors.Hand;
        lblTabFriends.Dock = DockStyle.Fill;
        lblTabFriends.ForeColor = Color.White;
        lblTabFriends.Name = "lblTabFriends";
        lblTabFriends.Text = "Bạn bè";
        lblTabFriends.TextAlign = ContentAlignment.TopCenter;
        lblTabFriends.Click += TabFriends_Click;

        pnlTabFriendsIndicator.BackColor = Color.White;
        pnlTabFriendsIndicator.Dock = DockStyle.Bottom;
        pnlTabFriendsIndicator.Height = 3;
        pnlTabFriendsIndicator.Name = "pnlTabFriendsIndicator";
        pnlTabFriendsIndicator.Visible = false;

        // flpActions (Right Notifications + Profile buttons)
        flpActions.Anchor = AnchorStyles.Right;
        flpActions.AutoSize = true;
        flpActions.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        flpActions.Controls.Add(btnNotifications);
        flpActions.Controls.Add(btnProfile);
        flpActions.Margin = new Padding(0);
        flpActions.Name = "flpActions";
        flpActions.WrapContents = false;

        btnNotifications.Cursor = Cursors.Hand;
        btnNotifications.FlatAppearance.BorderSize = 0;
        btnNotifications.FlatStyle = FlatStyle.Flat;
        btnNotifications.Margin = new Padding(0, 0, 6, 0);
        btnNotifications.Name = "btnNotifications";
        btnNotifications.Size = new Size(40, 40);
        btnNotifications.TabIndex = 0;
        btnNotifications.UseVisualStyleBackColor = false;
        btnNotifications.Click += btnNotifications_Click;

        btnProfile.Cursor = Cursors.Hand;
        btnProfile.FlatAppearance.BorderSize = 0;
        btnProfile.FlatStyle = FlatStyle.Flat;
        btnProfile.Margin = new Padding(0);
        btnProfile.Name = "btnProfile";
        btnProfile.Size = new Size(40, 40);
        btnProfile.TabIndex = 1;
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
        roomsView.LoveModeChanged += roomsView_LoveModeChanged;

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
        ((ISupportInitialize)picTabRooms).EndInit();
        pnlTabChats.ResumeLayout(false);
        ((ISupportInitialize)picTabChats).EndInit();
        pnlTabFriends.ResumeLayout(false);
        ((ISupportInitialize)picTabFriends).EndInit();
        flpActions.ResumeLayout(false);
        ctxNotifications.ResumeLayout(false);
        ctxProfile.ResumeLayout(false);
        pnlWorkspace.ResumeLayout(false);
        ResumeLayout(false);
    }
}
