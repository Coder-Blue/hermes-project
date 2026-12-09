using client.Core.Theme;
using System.ComponentModel;

using client.Components.Inputs;

namespace client.Main.Views.Friends;

partial class FriendsView
{
    private IContainer components = null;
    private ToolTip tipFriends = null;

    // Left sidebar
    private Panel pnlFriendsSidebar = null;
    private Panel pnlSidebarTop = null;
    private Panel pnlGlobalSearchBox = null;
    private PictureBox picGlobalSearch = null;
    private TextBox txtGlobalSearch = null;
    private Panel pnlTopGap = null;
    private Button btnAddFriend = null;
    private Panel pnlSidebarMenu = null;

    // Right main content area
    private Panel pnlFriendsContent = null;
    private Panel pnlContentHeader = null;
    private PictureBox picContentHeader = null;
    private Label lblContentTitle = null;
    private Panel pnlContentBody = null;
    private Label lblListSummary = null;
    private Panel pnlFriendsCard = null;
    private TableLayoutPanel tblFilterToolbar = null;
    private Panel pnlSearchFriendBox = null;
    private PictureBox picSearchFriend = null;
    private TextBox txtSearchFriend = null;
    private Panel pnlSortHost = null;
    private PictureBox picSortIcon = null;
    private RoundedSelect cmbSortFriends = null;
    private Panel pnlFilterHost = null;
    private PictureBox picFilterIcon = null;
    private RoundedSelect cmbFilterFriends = null;
    private Panel pnlListContainer = null;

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
        tipFriends = new ToolTip(components);

        pnlFriendsSidebar = new Panel();
        pnlSidebarTop = new Panel();
        pnlGlobalSearchBox = new Panel();
        picGlobalSearch = new PictureBox();
        txtGlobalSearch = new TextBox();
        pnlTopGap = new Panel();
        btnAddFriend = new Button();
        pnlSidebarMenu = new Panel();

        pnlFriendsContent = new Panel();
        pnlContentHeader = new Panel();
        picContentHeader = new PictureBox();
        lblContentTitle = new Label();
        pnlContentBody = new Panel();
        lblListSummary = new Label();
        pnlFriendsCard = new Panel();
        tblFilterToolbar = new TableLayoutPanel();
        pnlSearchFriendBox = new Panel();
        picSearchFriend = new PictureBox();
        txtSearchFriend = new TextBox();
        pnlSortHost = new Panel();
        picSortIcon = new PictureBox();
        cmbSortFriends = new RoundedSelect();
        pnlFilterHost = new Panel();
        picFilterIcon = new PictureBox();
        cmbFilterFriends = new RoundedSelect();
        pnlListContainer = new Panel();

        pnlFriendsSidebar.SuspendLayout();
        pnlSidebarTop.SuspendLayout();
        pnlGlobalSearchBox.SuspendLayout();
        ((ISupportInitialize)picGlobalSearch).BeginInit();
        pnlFriendsContent.SuspendLayout();
        pnlContentHeader.SuspendLayout();
        ((ISupportInitialize)picContentHeader).BeginInit();
        pnlContentBody.SuspendLayout();
        pnlFriendsCard.SuspendLayout();
        tblFilterToolbar.SuspendLayout();
        pnlSearchFriendBox.SuspendLayout();
        ((ISupportInitialize)picSearchFriend).BeginInit();
        pnlSortHost.SuspendLayout();
        ((ISupportInitialize)picSortIcon).BeginInit();
        pnlFilterHost.SuspendLayout();
        ((ISupportInitialize)picFilterIcon).BeginInit();
        SuspendLayout();

        // Left navigation sidebar (268px)
        pnlFriendsSidebar.BackColor = Color.White;
        pnlFriendsSidebar.Controls.Add(pnlSidebarMenu);
        pnlFriendsSidebar.Controls.Add(pnlSidebarTop);
        pnlFriendsSidebar.Dock = DockStyle.Left;
        pnlFriendsSidebar.Name = "pnlFriendsSidebar";
        pnlFriendsSidebar.Padding = new Padding(0, 0, 1, 0);
        pnlFriendsSidebar.Width = 268;

        pnlSidebarTop.BackColor = Color.White;
        pnlSidebarTop.Controls.Add(pnlGlobalSearchBox);
        pnlSidebarTop.Controls.Add(pnlTopGap);
        pnlSidebarTop.Controls.Add(btnAddFriend);
        pnlSidebarTop.Dock = DockStyle.Top;
        pnlSidebarTop.Height = 56;
        pnlSidebarTop.Name = "pnlSidebarTop";
        pnlSidebarTop.Padding = new Padding(12, 11, 10, 11);

        pnlGlobalSearchBox.BackColor = AppPalette.SurfaceMuted;
        pnlGlobalSearchBox.Controls.Add(txtGlobalSearch);
        pnlGlobalSearchBox.Controls.Add(picGlobalSearch);
        pnlGlobalSearchBox.Dock = DockStyle.Fill;
        pnlGlobalSearchBox.Name = "pnlGlobalSearchBox";
        pnlGlobalSearchBox.Padding = new Padding(12, 8, 10, 8);

        picGlobalSearch.BackColor = AppPalette.SurfaceMuted;
        picGlobalSearch.Dock = DockStyle.Left;
        picGlobalSearch.Name = "picGlobalSearch";
        picGlobalSearch.SizeMode = PictureBoxSizeMode.CenterImage;
        picGlobalSearch.TabStop = false;
        picGlobalSearch.Width = 32;

        txtGlobalSearch.BackColor = AppPalette.SurfaceMuted;
        txtGlobalSearch.BorderStyle = BorderStyle.None;
        txtGlobalSearch.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
        txtGlobalSearch.Dock = DockStyle.None;
        txtGlobalSearch.Name = "txtGlobalSearch";
        txtGlobalSearch.PlaceholderText = string.Empty;
        txtGlobalSearch.TextChanged += txtGlobalSearch_TextChanged;

        pnlTopGap.BackColor = Color.White;
        pnlTopGap.Dock = DockStyle.Right;
        pnlTopGap.Name = "pnlTopGap";
        pnlTopGap.Width = 10;

        btnAddFriend.BackColor = Color.White;
        btnAddFriend.Cursor = Cursors.Hand;
        btnAddFriend.Dock = DockStyle.Right;
        btnAddFriend.FlatAppearance.BorderSize = 0;
        btnAddFriend.FlatStyle = FlatStyle.Flat;
        btnAddFriend.Name = "btnAddFriend";
        btnAddFriend.Width = 48;
        btnAddFriend.Click += btnAddFriend_Click;

        pnlSidebarMenu.BackColor = Color.White;
        pnlSidebarMenu.Dock = DockStyle.Fill;
        pnlSidebarMenu.Name = "pnlSidebarMenu";
        pnlSidebarMenu.Padding = new Padding(8, 8, 8, 8);

        // Right main content area
        pnlFriendsContent.BackColor = AppPalette.Workspace;
        pnlFriendsContent.Controls.Add(pnlContentBody);
        pnlFriendsContent.Controls.Add(pnlContentHeader);
        pnlFriendsContent.Dock = DockStyle.Fill;
        pnlFriendsContent.Name = "pnlFriendsContent";

        pnlContentHeader.BackColor = Color.White;
        pnlContentHeader.Controls.Add(lblContentTitle);
        pnlContentHeader.Controls.Add(picContentHeader);
        pnlContentHeader.Dock = DockStyle.Top;
        pnlContentHeader.Height = 56;
        pnlContentHeader.Name = "pnlContentHeader";
        pnlContentHeader.Padding = new Padding(18, 12, 18, 12);

        picContentHeader.BackColor = Color.White;
        picContentHeader.Dock = DockStyle.Left;
        picContentHeader.Name = "picContentHeader";
        picContentHeader.SizeMode = PictureBoxSizeMode.CenterImage;
        picContentHeader.TabStop = false;
        picContentHeader.Width = 34;

        lblContentTitle.AutoEllipsis = true;
        lblContentTitle.BackColor = Color.White;
        lblContentTitle.Dock = DockStyle.Fill;
        lblContentTitle.Name = "lblContentTitle";
        lblContentTitle.Padding = new Padding(6, 0, 0, 0);
        lblContentTitle.Text = "Danh sách bạn bè";
        lblContentTitle.TextAlign = ContentAlignment.MiddleLeft;

        pnlContentBody.BackColor = AppPalette.Workspace;
        pnlContentBody.Controls.Add(pnlFriendsCard);
        pnlContentBody.Controls.Add(lblListSummary);
        pnlContentBody.Dock = DockStyle.Fill;
        pnlContentBody.Name = "pnlContentBody";
        pnlContentBody.Padding = new Padding(20, 14, 20, 18);

        lblListSummary.AutoEllipsis = true;
        lblListSummary.BackColor = AppPalette.Workspace;
        lblListSummary.Dock = DockStyle.Top;
        lblListSummary.Height = 32;
        lblListSummary.Name = "lblListSummary";
        lblListSummary.Padding = new Padding(2, 0, 0, 6);
        lblListSummary.Text = "Bạn bè (0)";
        lblListSummary.TextAlign = ContentAlignment.MiddleLeft;

        pnlFriendsCard.BackColor = Color.White;
        pnlFriendsCard.Controls.Add(pnlListContainer);
        pnlFriendsCard.Controls.Add(tblFilterToolbar);
        pnlFriendsCard.Dock = DockStyle.Fill;
        pnlFriendsCard.Name = "pnlFriendsCard";
        pnlFriendsCard.Padding = new Padding(16, 14, 16, 14);

        tblFilterToolbar.BackColor = Color.White;
        tblFilterToolbar.ColumnCount = 3;
        tblFilterToolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 52F));
        tblFilterToolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 24F));
        tblFilterToolbar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 24F));
        tblFilterToolbar.Controls.Add(pnlSearchFriendBox, 0, 0);
        tblFilterToolbar.Controls.Add(pnlSortHost, 1, 0);
        tblFilterToolbar.Controls.Add(pnlFilterHost, 2, 0);
        tblFilterToolbar.Dock = DockStyle.Top;
        tblFilterToolbar.Height = 54;
        tblFilterToolbar.Name = "tblFilterToolbar";
        tblFilterToolbar.Padding = new Padding(0, 0, 0, 10);
        tblFilterToolbar.RowCount = 1;
        tblFilterToolbar.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

        pnlSearchFriendBox.BackColor = AppPalette.Workspace;
        pnlSearchFriendBox.Controls.Add(txtSearchFriend);
        pnlSearchFriendBox.Controls.Add(picSearchFriend);
        pnlSearchFriendBox.Dock = DockStyle.Fill;
        pnlSearchFriendBox.Margin = new Padding(0, 0, 10, 0);
        pnlSearchFriendBox.Name = "pnlSearchFriendBox";
        pnlSearchFriendBox.Padding = new Padding(12, 7, 12, 7);

        picSearchFriend.BackColor = AppPalette.Workspace;
        picSearchFriend.Dock = DockStyle.Left;
        picSearchFriend.Name = "picSearchFriend";
        picSearchFriend.SizeMode = PictureBoxSizeMode.CenterImage;
        picSearchFriend.TabStop = false;
        picSearchFriend.Width = 30;

        txtSearchFriend.BackColor = AppPalette.Workspace;
        txtSearchFriend.BorderStyle = BorderStyle.None;
        txtSearchFriend.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
        txtSearchFriend.Dock = DockStyle.None;
        txtSearchFriend.Name = "txtSearchFriend";
        txtSearchFriend.PlaceholderText = string.Empty;
        txtSearchFriend.TextChanged += txtSearchFriend_TextChanged;

        pnlSortHost.BackColor = AppPalette.Workspace;
        pnlSortHost.Controls.Add(cmbSortFriends);
        pnlSortHost.Controls.Add(picSortIcon);
        pnlSortHost.Dock = DockStyle.Fill;
        pnlSortHost.Margin = new Padding(0, 0, 10, 0);
        pnlSortHost.Name = "pnlSortHost";
        pnlSortHost.Padding = new Padding(12, 6, 12, 6);

        picSortIcon.BackColor = AppPalette.Workspace;
        picSortIcon.Dock = DockStyle.Left;
        picSortIcon.Name = "picSortIcon";
        picSortIcon.SizeMode = PictureBoxSizeMode.CenterImage;
        picSortIcon.TabStop = false;
        picSortIcon.Width = 30;

        cmbSortFriends.Dock = DockStyle.Fill;
        cmbSortFriends.Name = "cmbSortFriends";
        cmbSortFriends.SelectedIndexChanged += FilterOrSort_Changed;

        pnlFilterHost.BackColor = AppPalette.Workspace;
        pnlFilterHost.Controls.Add(cmbFilterFriends);
        pnlFilterHost.Controls.Add(picFilterIcon);
        pnlFilterHost.Dock = DockStyle.Fill;
        pnlFilterHost.Margin = Padding.Empty;
        pnlFilterHost.Name = "pnlFilterHost";
        pnlFilterHost.Padding = new Padding(12, 6, 12, 6);

        picFilterIcon.BackColor = AppPalette.Workspace;
        picFilterIcon.Dock = DockStyle.Left;
        picFilterIcon.Name = "picFilterIcon";
        picFilterIcon.SizeMode = PictureBoxSizeMode.CenterImage;
        picFilterIcon.TabStop = false;
        picFilterIcon.Width = 30;

        cmbFilterFriends.Dock = DockStyle.Fill;
        cmbFilterFriends.Name = "cmbFilterFriends";
        cmbFilterFriends.SelectedIndexChanged += FilterOrSort_Changed;

        pnlListContainer.AutoScroll = true;
        pnlListContainer.BackColor = Color.White;
        pnlListContainer.Dock = DockStyle.Fill;
        pnlListContainer.Name = "pnlListContainer";
        pnlListContainer.Resize += pnlListContainer_Resize;

        // Add Fill content area FIRST so Dock = Left sidebar never overlaps it
        AutoScaleDimensions = new SizeF(96F, 96F);
        AutoScaleMode = AutoScaleMode.Dpi;
        BackColor = AppPalette.Workspace;
        Controls.Add(pnlFriendsContent);
        Controls.Add(pnlFriendsSidebar);
        Name = "FriendsView";
        Size = new Size(1180, 660);

        pnlFriendsSidebar.ResumeLayout(false);
        pnlSidebarTop.ResumeLayout(false);
        pnlGlobalSearchBox.ResumeLayout(false);
        pnlGlobalSearchBox.PerformLayout();
        ((ISupportInitialize)picGlobalSearch).EndInit();
        pnlFriendsContent.ResumeLayout(false);
        pnlContentHeader.ResumeLayout(false);
        ((ISupportInitialize)picContentHeader).EndInit();
        pnlContentBody.ResumeLayout(false);
        pnlFriendsCard.ResumeLayout(false);
        tblFilterToolbar.ResumeLayout(false);
        pnlSearchFriendBox.ResumeLayout(false);
        pnlSearchFriendBox.PerformLayout();
        ((ISupportInitialize)picSearchFriend).EndInit();
        pnlSortHost.ResumeLayout(false);
        ((ISupportInitialize)picSortIcon).EndInit();
        pnlFilterHost.ResumeLayout(false);
        ((ISupportInitialize)picFilterIcon).EndInit();
        ResumeLayout(false);
    }
}
