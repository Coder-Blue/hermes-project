using System.ComponentModel;

namespace client.Components.Navigation;

partial class MainNavBar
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

        pnlTopBar.SuspendLayout();
        tblTopBar.SuspendLayout();
        flpBrand.SuspendLayout();
        ((ISupportInitialize)picLogo).BeginInit();
        flpNavTabs.SuspendLayout();
        pnlTabRooms.SuspendLayout();
        pnlTabChats.SuspendLayout();
        pnlTabFriends.SuspendLayout();
        flpActions.SuspendLayout();
        SuspendLayout();

        // pnlTopBar
        pnlTopBar.BackColor = Color.FromArgb(67, 56, 202);
        pnlTopBar.Controls.Add(tblTopBar);
        pnlTopBar.Dock = DockStyle.Fill;
        pnlTopBar.Margin = Padding.Empty;
        pnlTopBar.Name = "pnlTopBar";
        pnlTopBar.Padding = new Padding(16, 0, 16, 0);

        // tblTopBar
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

        // flpBrand
        flpBrand.Anchor = AnchorStyles.Left;
        flpBrand.AutoSize = true;
        flpBrand.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        flpBrand.Controls.Add(picLogo);
        flpBrand.Controls.Add(lblBrand);
        flpBrand.Margin = new Padding(0);
        flpBrand.Name = "flpBrand";
        flpBrand.WrapContents = false;

        // picLogo
        picLogo.Margin = new Padding(0, 2, 8, 0);
        picLogo.Name = "picLogo";
        picLogo.Size = new Size(32, 32);
        picLogo.SizeMode = PictureBoxSizeMode.Zoom;
        picLogo.TabStop = false;

        // lblBrand
        lblBrand.AutoSize = true;
        lblBrand.ForeColor = Color.White;
        lblBrand.Margin = new Padding(0, 3, 0, 0);
        lblBrand.Name = "lblBrand";
        lblBrand.Text = "Hermes";

        // flpNavTabs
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
        pnlTabRooms.Padding = new Padding(4);
        pnlTabRooms.Size = new Size(64, 64);

        btnTabRooms.AccessibleDescription = "Chuyển đến khu vực phòng";
        btnTabRooms.AccessibleName = "Phòng";
        btnTabRooms.Cursor = Cursors.Hand;
        btnTabRooms.Dock = DockStyle.Fill;
        btnTabRooms.FlatAppearance.BorderSize = 0;
        btnTabRooms.FlatStyle = FlatStyle.Flat;
        btnTabRooms.ForeColor = Color.White;
        btnTabRooms.ImageAlign = ContentAlignment.MiddleCenter;
        btnTabRooms.Margin = new Padding(0);
        btnTabRooms.Name = "btnTabRooms";
        btnTabRooms.Size = new Size(56, 56);
        btnTabRooms.TabIndex = 0;
        btnTabRooms.Text = string.Empty;
        btnTabRooms.UseVisualStyleBackColor = false;
        btnTabRooms.Click += btnTabRooms_Click;

        // pnlTabChats
        pnlTabChats.Controls.Add(btnTabChats);
        pnlTabChats.Margin = new Padding(0);
        pnlTabChats.Name = "pnlTabChats";
        pnlTabChats.Padding = new Padding(4);
        pnlTabChats.Size = new Size(64, 64);

        btnTabChats.AccessibleDescription = "Chuyển đến khu vực trò chuyện";
        btnTabChats.AccessibleName = "Trò chuyện";
        btnTabChats.Cursor = Cursors.Hand;
        btnTabChats.Dock = DockStyle.Fill;
        btnTabChats.FlatAppearance.BorderSize = 0;
        btnTabChats.FlatStyle = FlatStyle.Flat;
        btnTabChats.ForeColor = Color.White;
        btnTabChats.ImageAlign = ContentAlignment.MiddleCenter;
        btnTabChats.Margin = new Padding(0);
        btnTabChats.Name = "btnTabChats";
        btnTabChats.Size = new Size(56, 56);
        btnTabChats.TabIndex = 1;
        btnTabChats.Text = string.Empty;
        btnTabChats.UseVisualStyleBackColor = false;
        btnTabChats.Click += btnTabChats_Click;

        // pnlTabFriends
        pnlTabFriends.Controls.Add(btnTabFriends);
        pnlTabFriends.Margin = new Padding(0);
        pnlTabFriends.Name = "pnlTabFriends";
        pnlTabFriends.Padding = new Padding(4);
        pnlTabFriends.Size = new Size(64, 64);

        btnTabFriends.AccessibleDescription = "Chuyển đến khu vực bạn bè";
        btnTabFriends.AccessibleName = "Bạn bè";
        btnTabFriends.Cursor = Cursors.Hand;
        btnTabFriends.Dock = DockStyle.Fill;
        btnTabFriends.FlatAppearance.BorderSize = 0;
        btnTabFriends.FlatStyle = FlatStyle.Flat;
        btnTabFriends.ForeColor = Color.White;
        btnTabFriends.ImageAlign = ContentAlignment.MiddleCenter;
        btnTabFriends.Margin = new Padding(0);
        btnTabFriends.Name = "btnTabFriends";
        btnTabFriends.Size = new Size(56, 56);
        btnTabFriends.TabIndex = 2;
        btnTabFriends.Text = string.Empty;
        btnTabFriends.UseVisualStyleBackColor = false;
        btnTabFriends.Click += btnTabFriends_Click;

        // flpActions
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

        // MainNavBar
        AutoScaleDimensions = new SizeF(96F, 96F);
        AutoScaleMode = AutoScaleMode.Dpi;
        BackColor = Color.FromArgb(67, 56, 202);
        Controls.Add(pnlTopBar);
        Name = "mainNavBar";
        Size = new Size(1200, 64);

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
        ResumeLayout(false);
    }
}
