using System.ComponentModel;
using client.Application.Contracts;
using client.Application.Ports;
using client.Components.Dialogs;
using client.Components.Layouts;
using client.Core;
using client.Core.Theme;
using client.Infrastructure.Http;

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

    private IHermesApi? api;
    private FriendsSection activeSection = FriendsSection.FriendsList;
    private bool isSyncingControls;
    private bool isRenderingList;
    private bool resourcesDisposed;
    private int visibleItemCount;

    private Label? lblGlobalSearchPlaceholder;
    private Label? lblSearchFriendPlaceholder;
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
        DoubleBuffered = true;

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

    internal bool IsLoadedFromServer { get; private set; }

    internal int FriendsCount => friends.Count;

    internal int ReceivedRequestsCount => receivedRequests.Count;

    internal int SentRequestsCount => sentRequests.Count;

    internal int VisibleItemCount => visibleItemCount;

    internal string[] GetNavigationItemTitles() =>
        NavDefinitions.Select(def => def.Title).ToArray();

    internal string[] GetVisibleGroupHeaders() => [.. visibleGroupHeaders];

    internal void ClearServerData()
    {
        friends.Clear();
        receivedRequests.Clear();
        sentRequests.Clear();
        IsLoadedFromServer = false;
        RenderActiveSection();
    }

    public async Task LoadAsync(IHermesApi hermesApi, CancellationToken cancellationToken)
    {
        api = hermesApi;

        Task<FriendsResponse> friendsTask = hermesApi.GetFriendsAsync(cancellationToken);
        Task<PresenceResponse> presenceTask = hermesApi.GetFriendsPresenceAsync(cancellationToken);

        await Task.WhenAll(friendsTask, presenceTask);

        FriendsResponse friendsResponse = await friendsTask;
        PresenceResponse presenceResponse = await presenceTask;
        HashSet<string> onlineUserIds = presenceResponse.Presences
            .Where(presence => presence.Online)
            .Select(presence => presence.UserId)
            .ToHashSet(StringComparer.Ordinal);

        friends.Clear();

        foreach (FriendSummaryDto friend in friendsResponse.Friends)
        {
            string name = string.IsNullOrWhiteSpace(friend.User.DisplayName)
                ? "Người dùng Hermes"
                : friend.User.DisplayName;

            friends.Add(
                new FriendItem
                {
                    UserId = friend.User.Id,
                    Name = name,
                    Initials = FriendSampleData.BuildInitials(name),
                    Handle = $"@{friend.User.Id}",
                    AvatarColor = AvatarColorFor(friend.User.Id),
                    IsOnline = onlineUserIds.Contains(friend.User.Id),
                    IsNewFriend = false,
                    StatusText = onlineUserIds.Contains(friend.User.Id)
                        ? "Đang hoạt động"
                        : "Ngoại tuyến",
                });
        }
        receivedRequests.Clear();
        sentRequests.Clear();
        IsLoadedFromServer = true;
        RenderActiveSection();
    }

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

        btnAddFriend.BackColor = AppPalette.SurfaceMuted;
        btnAddFriend.FlatAppearance.MouseOverBackColor = AppPalette.PrimarySoft;
        btnAddFriend.FlatAppearance.MouseDownBackColor = AppPalette.PrimarySoft;
        ControlLayout.KeepRoundedCorners(btnAddFriend, 10);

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
        pnlSearchFriendBox.BackColor = AppPalette.SurfaceMuted;
        picSearchFriend.BackColor = AppPalette.SurfaceMuted;
        txtSearchFriend.BackColor = AppPalette.SurfaceMuted;
        txtSearchFriend.Font = itemSubFont;
        txtSearchFriend.ForeColor = HeadingColor;

        pnlSortHost.BackColor = AppPalette.SurfaceMuted;
        picSortIcon.BackColor = AppPalette.SurfaceMuted;
        cmbSortFriends.BackColor = AppPalette.SurfaceMuted;
        cmbSortFriends.Font = itemSubFont;

        pnlFilterHost.BackColor = AppPalette.SurfaceMuted;
        picFilterIcon.BackColor = AppPalette.SurfaceMuted;
        cmbFilterFriends.BackColor = AppPalette.SurfaceMuted;
        cmbFilterFriends.Font = itemSubFont;

        pnlListContainer.BackColor = Color.White;
        EnableVerticalOnlyScroll(pnlListContainer);

        pnlFriendsSidebar.Paint -= DrawRightBorder;
        pnlFriendsSidebar.Paint += DrawRightBorder;
        pnlContentHeader.Paint -= DrawBottomBorder;
        pnlContentHeader.Paint += DrawBottomBorder;

        ControlLayout.KeepRoundedCorners(pnlFriendsCard, 16);
        ControlLayout.KeepRoundedCorners(pnlSearchFriendBox, 12);
        ControlLayout.KeepRoundedCorners(pnlSortHost, 12);
        ControlLayout.KeepRoundedCorners(pnlFilterHost, 12);
        ControlLayout.KeepRoundedCorners(pnlGlobalSearchBox, 14);
        pnlTopGap.BackColor = Color.White;

        EnsureSearchPlaceholders();
        pnlGlobalSearchBox.SizeChanged -= SearchHost_Resize;
        pnlGlobalSearchBox.SizeChanged += SearchHost_Resize;
        pnlSearchFriendBox.SizeChanged -= SearchHost_Resize;
        pnlSearchFriendBox.SizeChanged += SearchHost_Resize;
        LayoutSearchInputs();
        UpdateNavigationHighlight();
    }

    private void EnsureFonts()
    {
        headerTitleFont ??= AppTypeface.Create(11.5F, FontStyle.Bold);
        summaryFont ??= AppTypeface.Create(10F, FontStyle.Bold);
        navFont ??= AppTypeface.Create(9.5F, FontStyle.Regular);
        navActiveFont ??= AppTypeface.Create(9.5F, FontStyle.Bold);
        groupHeaderFont ??= AppTypeface.Create(9.2F, FontStyle.Bold);
        itemNameFont ??= AppTypeface.Create(9.8F, FontStyle.Bold);
        itemSubFont ??= AppTypeface.Create(8.8F, FontStyle.Regular);
        buttonFont ??= AppTypeface.Create(8.8F, FontStyle.Bold);
    }

    private void LoadSvgIcons()
    {
        AddIcon("search", "search.svg", 20, MutedTextColor);
        AddIcon("user-plus-top", "user-plus.svg", 22, HeadingColor);
        AddIcon("contact-dark", "contact.svg", 24, HeadingColor);
        AddIcon("contact-active", "contact.svg", 24, ActiveNavTextColor);
        AddIcon("user-plus-dark", "user-plus.svg", 24, HeadingColor);
        AddIcon("user-plus-active", "user-plus.svg", 24, ActiveNavTextColor);
        AddIcon("arrow-up-down", "arrow-up-down.svg", 20, MutedTextColor);
        AddIcon("filter", "filter.svg", 20, MutedTextColor);
        AddIcon("more-vert", "more-vertical.svg", 24, MutedTextColor);
        AddIcon("check-white", "check.svg", 18, Color.White);
        AddIcon("x-dark", "x.svg", 18, HeadingColor);
        AddIcon("user", "user.svg", 18, HeadingColor);
        AddIcon("message", "message-circle.svg", 18, HeadingColor);
        AddIcon("video", "video.svg", 18, HeadingColor);
        AddIcon("block", "minus-circle.svg", 18, DangerColor);
        AddIcon("unfriend", "user-minus.svg", 18, DangerColor);

        picGlobalSearch.Image = GetIcon("search");
        btnAddFriend.Image = GetIcon("user-plus-top");
        picSearchFriend.Image = GetIcon("search");
        picSortIcon.Image = GetIcon("arrow-up-down");
        picFilterIcon.Image = GetIcon("filter");
    }

    private void AddIcon(string key, string fileName, int size, Color color) =>
        icons[key] = SvgIconHelper.LoadIcon(fileName, Scale(size), color);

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

    private async Task RemoveFriendAsync(FriendItem friend)
    {
        bool confirmed = AppDialog.ShowConfirm(
            this,
            "Xóa kết bạn",
            $"Bạn có chắc chắn muốn xóa kết bạn với {friend.Name}?");

        if (!confirmed)
        {
            return;
        }

        if (api is not null && friend.UserId.Length > 0)
        {
            try
            {
                await api.RemoveFriendAsync(friend.UserId, CancellationToken.None);
            }
            catch (HermesApiException error)
            {
                ShowInfoDialog(error.Message, "Không thể xóa kết bạn");
                return;
            }
            catch (HttpRequestException)
            {
                ShowInfoDialog(
                    "Không thể kết nối máy chủ Hermes. Vui lòng thử lại.",
                    "Không thể xóa kết bạn");
                return;
            }
        }

        friends.Remove(friend);
        RenderActiveSection();
    }

    private async Task BlockFriendAsync(FriendItem friend)
    {
        bool confirmed = AppDialog.ShowConfirm(
            this,
            "Chặn người dùng",
            $"Bạn có chắc chắn muốn chặn {friend.Name}? Hành động này cũng xóa kết bạn.");

        if (!confirmed)
        {
            return;
        }

        if (api is not null && friend.UserId.Length > 0)
        {
            try
            {
                await api.BlockUserAsync(
                    new BlockUserRequest(friend.UserId),
                    CancellationToken.None);
            }
            catch (HermesApiException error)
            {
                ShowInfoDialog(error.Message, "Không thể chặn");
                return;
            }
            catch (HttpRequestException)
            {
                ShowInfoDialog(
                    "Không thể kết nối máy chủ Hermes. Vui lòng thử lại.",
                    "Không thể chặn");
                return;
            }
        }

        friends.Remove(friend);
        RenderActiveSection();
        ShowInfoDialog($"Đã chặn {friend.Name}.", "Chặn");
    }

    private static Color AvatarColorFor(string userId)
    {
        Color[] palette =
        [
            Color.FromArgb(63, 81, 181),
            Color.FromArgb(236, 72, 153),
            Color.FromArgb(14, 165, 233),
            Color.FromArgb(16, 185, 129),
            Color.FromArgb(245, 158, 11),
            Color.FromArgb(168, 85, 247),
        ];

        int hash = 17;

        foreach (char character in userId)
        {
            hash = unchecked((hash * 31) + character);
        }

        return palette[(hash & 0x7FFFFFFF) % palette.Length];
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
