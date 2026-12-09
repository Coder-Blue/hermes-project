using System.ComponentModel;
using client.Components.Dialogs;
using client.Components.Layouts;
using client.Core;
using client.Core.Theme;

namespace client.Main.Views.Friends;

public partial class FriendsView : UserControl
{
    private static readonly Color DividerColor = AppPalette.Border;
    private static readonly Color CanvasBgColor = AppPalette.Workspace;
    private static readonly Color SearchBgColor = AppPalette.SurfaceMuted;
    private static readonly Color ActiveNavBgColor = AppPalette.PrimarySoft;
    private static readonly Color HoverRowBgColor = AppPalette.Workspace;
    private static readonly Color ActiveNavTextColor = AppPalette.PrimaryDark;
    private static readonly Color PrimaryButtonColor = AppPalette.Primary;
    private static readonly Color HeadingColor = AppPalette.TextPrimary;
    private static readonly Color MutedTextColor = AppPalette.TextMuted;
    private static readonly Color DangerColor = AppPalette.Danger;

    private static readonly (FriendsSection Section, string Title, string IconKey)[] NavDefinitions =
    [
        (FriendsSection.FriendsList, "Danh sách bạn bè", "contact"),
        (FriendsSection.FriendRequests, "Lời mời kết bạn", "user-plus"),
    ];

    private readonly List<FriendItem> friends;
    private readonly List<FriendRequestItem> receivedRequests;
    private readonly List<FriendRequestItem> sentRequests;

    private readonly Dictionary<string, Bitmap> icons = new(StringComparer.OrdinalIgnoreCase);
    private readonly Dictionary<FriendsSection, (Panel Row, PictureBox Icon, Label Text)> navItems = [];
    private readonly List<Image> dynamicImages = [];
    private readonly List<string> visibleGroupHeaders = [];

    private FriendsSection activeSection = FriendsSection.FriendsList;
    private bool isSyncingControls;
    private bool isRenderingList;
    private bool resourcesDisposed;
    private int visibleItemCount;

    private Font? headerTitleFont;
    private Font? summaryFont;
    private Font? navFont;
    private Font? navActiveFont;
    private Font? groupHeaderFont;
    private Font? itemNameFont;
    private Font? itemSubFont;
    private Font? buttonFont;

    public FriendsView()
    {
        InitializeComponent();

        friends = FriendSampleData.CreateSampleFriends();
        receivedRequests = FriendSampleData.CreateSampleReceivedRequests();
        sentRequests = FriendSampleData.CreateSampleSentRequests();

        EnsureFonts();
        LoadSvgIcons();
        ConfigureTooltips();
        BuildNavigationMenu();
        ConfigureToolbarOptionsForSection(FriendsSection.FriendsList);
        ApplyCustomLayoutStyles();
        SelectSection(FriendsSection.FriendsList);
    }

    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    internal Action<string, string>? ShowDialogOverride { get; set; }

    internal int FriendsCount => friends.Count;

    internal int ReceivedRequestsCount => receivedRequests.Count;

    internal int SentRequestsCount => sentRequests.Count;

    internal int VisibleItemCount => visibleItemCount;

    internal string[] GetNavigationItemTitles() =>
        NavDefinitions.Select(def => def.Title).ToArray();

    internal string[] GetVisibleGroupHeaders() => [.. visibleGroupHeaders];

    internal void SelectSection(FriendsSection section)
    {
        activeSection = section;
        (FriendsSection _, string title, string iconKey) = NavDefinitions.First(d => d.Section == section);
        lblContentTitle.Text = title;
        picContentHeader.Image = GetIcon($"{iconKey}-dark");

        UpdateNavigationHighlight();
        ConfigureToolbarOptionsForSection(section);
        RenderActiveSection();
    }

    internal void RemoveFriendByName(string name)
    {
        FriendItem? target = friends.FirstOrDefault(f => string.Equals(f.Name, name, StringComparison.OrdinalIgnoreCase));
        if (target is not null)
        {
            friends.Remove(target);
            if (activeSection == FriendsSection.FriendsList)
            {
                RenderActiveSection();
            }
        }
    }

    internal void AcceptFirstFriendRequest()
    {
        if (receivedRequests.Count > 0)
        {
            AcceptFriendRequest(receivedRequests[0]);
        }
    }

    internal void RecallFirstSentFriendRequest()
    {
        if (sentRequests.Count > 0)
        {
            RecallSentRequest(sentRequests[0]);
        }
    }

    internal void ApplyCustomLayoutStyles()
    {
        EnsureFonts();

        BackColor = CanvasBgColor;
        pnlFriendsSidebar.BackColor = Color.White;
        pnlSidebarTop.BackColor = Color.White;
        pnlSidebarMenu.BackColor = Color.White;
        pnlGlobalSearchBox.BackColor = SearchBgColor;
        picGlobalSearch.BackColor = SearchBgColor;
        txtGlobalSearch.BackColor = SearchBgColor;
        txtGlobalSearch.Font = itemSubFont;
        txtGlobalSearch.ForeColor = HeadingColor;

        btnAddFriend.BackColor = Color.White;
        btnAddFriend.FlatAppearance.MouseOverBackColor = HoverRowBgColor;

        pnlFriendsContent.BackColor = CanvasBgColor;
        pnlContentHeader.BackColor = Color.White;
        picContentHeader.BackColor = Color.White;
        lblContentTitle.BackColor = Color.White;
        lblContentTitle.Font = headerTitleFont;
        lblContentTitle.ForeColor = HeadingColor;

        pnlContentBody.BackColor = CanvasBgColor;
        lblListSummary.BackColor = CanvasBgColor;
        lblListSummary.Font = summaryFont;
        lblListSummary.ForeColor = HeadingColor;

        pnlFriendsCard.BackColor = Color.White;
        tblFilterToolbar.BackColor = Color.White;
        pnlSearchFriendBox.BackColor = Color.White;
        picSearchFriend.BackColor = Color.White;
        txtSearchFriend.BackColor = Color.White;
        txtSearchFriend.Font = itemSubFont;
        txtSearchFriend.ForeColor = HeadingColor;

        pnlSortHost.BackColor = Color.White;
        picSortIcon.BackColor = Color.White;
        cmbSortFriends.BackColor = Color.White;
        cmbSortFriends.Font = itemSubFont;
        cmbSortFriends.ForeColor = HeadingColor;

        pnlFilterHost.BackColor = Color.White;
        picFilterIcon.BackColor = Color.White;
        cmbFilterFriends.BackColor = Color.White;
        cmbFilterFriends.Font = itemSubFont;
        cmbFilterFriends.ForeColor = HeadingColor;

        pnlListContainer.BackColor = Color.White;
        EnableVerticalOnlyScroll(pnlListContainer);

        pnlFriendsSidebar.Paint -= DrawRightBorder;
        pnlFriendsSidebar.Paint += DrawRightBorder;
        pnlContentHeader.Paint -= DrawBottomBorder;
        pnlContentHeader.Paint += DrawBottomBorder;
        pnlFriendsCard.Paint -= DrawCardBorder;
        pnlFriendsCard.Paint += DrawCardBorder;
        pnlSearchFriendBox.Paint -= DrawInputBorder;
        pnlSearchFriendBox.Paint += DrawInputBorder;
        pnlSortHost.Paint -= DrawInputBorder;
        pnlSortHost.Paint += DrawInputBorder;
        pnlFilterHost.Paint -= DrawInputBorder;
        pnlFilterHost.Paint += DrawInputBorder;

        pnlGlobalSearchBox.SizeChanged -= GlobalSearch_SizeChanged;
        pnlGlobalSearchBox.SizeChanged += GlobalSearch_SizeChanged;
        ControlLayout.ApplyRoundedCorners(pnlGlobalSearchBox, Scale(8));

        UpdateNavigationHighlight();
        RenderActiveSection();
    }

    private void EnsureFonts()
    {
        headerTitleFont ??= new Font("Segoe UI Semibold", 11.5F, FontStyle.Bold);
        summaryFont ??= new Font("Segoe UI Semibold", 10F, FontStyle.Bold);
        navFont ??= new Font("Segoe UI", 9.5F, FontStyle.Regular);
        navActiveFont ??= new Font("Segoe UI Semibold", 9.5F, FontStyle.Bold);
        groupHeaderFont ??= new Font("Segoe UI Semibold", 9.2F, FontStyle.Bold);
        itemNameFont ??= new Font("Segoe UI Semibold", 9.8F, FontStyle.Bold);
        itemSubFont ??= new Font("Segoe UI", 8.8F, FontStyle.Regular);
        buttonFont ??= new Font("Segoe UI Semibold", 8.8F, FontStyle.Bold);
    }

    private void LoadSvgIcons()
    {
        AddIcon("search", "search.svg", 16, MutedTextColor);
        AddIcon("user-plus-top", "user-plus.svg", 18, HeadingColor);
        AddIcon("contact-dark", "contact.svg", 18, HeadingColor);
        AddIcon("contact-active", "contact.svg", 18, ActiveNavTextColor);
        AddIcon("user-plus-dark", "user-plus.svg", 18, HeadingColor);
        AddIcon("user-plus-active", "user-plus.svg", 18, ActiveNavTextColor);
        AddIcon("arrow-up-down", "arrow-up-down.svg", 16, MutedTextColor);
        AddIcon("filter", "filter.svg", 16, MutedTextColor);
        AddIcon("more-horiz", "more-horizontal.svg", 18, MutedTextColor);
        AddIcon("check-white", "check.svg", 14, Color.White);
        AddIcon("x-dark", "x.svg", 14, HeadingColor);
        AddIcon("user", "user.svg", 15, HeadingColor);
        AddIcon("message", "message-circle.svg", 15, HeadingColor);
        AddIcon("video", "video.svg", 15, HeadingColor);
        AddIcon("block", "minus-circle.svg", 15, DangerColor);
        AddIcon("unfriend", "user-minus.svg", 15, DangerColor);

        picGlobalSearch.Image = GetIcon("search");
        btnAddFriend.Image = GetIcon("user-plus-top");
        picSearchFriend.Image = GetIcon("search");
        picSortIcon.Image = GetIcon("arrow-up-down");
        picFilterIcon.Image = GetIcon("filter");
    }

    private void AddIcon(string key, string fileName, int size, Color color) =>
        icons[key] = SvgIconHelper.LoadIcon(fileName, size, color);

    private Bitmap? GetIcon(string key) => icons.TryGetValue(key, out Bitmap? bmp) ? bmp : null;

    private void ConfigureTooltips()
    {
        tipFriends.SetToolTip(btnAddFriend, "Thêm bạn");
    }

    private void DrawRightBorder(object? sender, PaintEventArgs e)
    {
        if (sender is Control c)
        {
            using var pen = new Pen(DividerColor);
            e.Graphics.DrawLine(pen, c.Width - 1, 0, c.Width - 1, c.Height);
        }
    }

    private void DrawBottomBorder(object? sender, PaintEventArgs e)
    {
        if (sender is Control c)
        {
            using var pen = new Pen(DividerColor);
            e.Graphics.DrawLine(pen, 0, c.Height - 1, c.Width, c.Height - 1);
        }
    }

    private void DrawCardBorder(object? sender, PaintEventArgs e)
    {
        if (sender is Control c)
        {
            using var pen = new Pen(DividerColor);
            e.Graphics.DrawRectangle(pen, 0, 0, c.Width - 1, c.Height - 1);
        }
    }

    private void DrawInputBorder(object? sender, PaintEventArgs e)
    {
        if (sender is Control c)
        {
            using var pen = new Pen(DividerColor);
            e.Graphics.DrawRectangle(pen, 0, 0, c.Width - 1, c.Height - 1);
        }
    }

    private static void EnableVerticalOnlyScroll(Panel panel)
    {
        panel.AutoScroll = false;
        panel.HorizontalScroll.Enabled = false;
        panel.HorizontalScroll.Visible = false;
        panel.HorizontalScroll.Maximum = 0;
        panel.AutoScroll = true;
    }

    private static void ClearPanelControls(Control container)
    {
        while (container.Controls.Count > 0)
        {
            Control child = container.Controls[0];
            container.Controls.RemoveAt(0);
            child.Dispose();
        }
    }

    private Bitmap TrackImage(Bitmap bitmap)
    {
        dynamicImages.Add(bitmap);
        return bitmap;
    }

    private int Scale(int value) => Math.Max(1, (int)Math.Round(value * DeviceDpi / 96d));

    private void ShowInfoDialog(string message, string title)
    {
        if (ShowDialogOverride is not null)
        {
            ShowDialogOverride(message, title);
            return;
        }

        AppDialog.ShowInfo(this, title, message);
    }

    private void DisposeManagedResources()
    {
        if (resourcesDisposed)
        {
            return;
        }

        resourcesDisposed = true;
        picGlobalSearch.Image = null;
        btnAddFriend.Image = null;
        picContentHeader.Image = null;
        picSearchFriend.Image = null;
        picSortIcon.Image = null;
        picFilterIcon.Image = null;

        foreach (Bitmap bmp in icons.Values)
        {
            bmp.Dispose();
        }

        icons.Clear();
        foreach (Image image in dynamicImages)
        {
            image.Dispose();
        }

        dynamicImages.Clear();
        headerTitleFont?.Dispose();
        summaryFont?.Dispose();
        navFont?.Dispose();
        navActiveFont?.Dispose();
        groupHeaderFont?.Dispose();
        itemNameFont?.Dispose();
        itemSubFont?.Dispose();
        buttonFont?.Dispose();
    }
}
