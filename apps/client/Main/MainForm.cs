using client.Application.Contracts;
using client.Application.Ports;
using client.Application.Session;
using client.Auth.Login;
using client.Components.Dialogs;
using client.Components.Layouts;
using client.Components.Navigation;
using client.Core;
using client.Core.Theme;
using client.Infrastructure.Http;
using client.Main.Views.Rooms;

namespace client.Main;

public partial class MainForm : HermesForm
{
    private readonly LoginForm? loginForm;
    private readonly string currentUser;
    private readonly HermesSession? session;
    private readonly ISessionService? sessionService;
    private readonly IHermesApi? api;
    private readonly IRealtimeClient? realtime;

    private Bitmap? menuUserIcon;
    private Bitmap? menuSettingsIcon;
    private Bitmap? menuSignOutIcon;

    private bool resourcesDisposed;

    public MainForm()
        : this(null, "demo@hermes.app")
    {
    }

    public MainForm(LoginForm? parentLoginForm, string signedInUser)
        : this(parentLoginForm, signedInUser, null, null, null, null)
    {
    }

    public MainForm(
        LoginForm? parentLoginForm,
        HermesSession session,
        ISessionService? sessionService,
        IHermesApi? api,
        IRealtimeClient? realtime)
        : this(parentLoginForm, session.DisplayName, session, sessionService, api, realtime)
    {
    }

    private MainForm(
        LoginForm? parentLoginForm,
        string signedInUser,
        HermesSession? session,
        ISessionService? sessionService,
        IHermesApi? api,
        IRealtimeClient? realtime)
    {
        loginForm = parentLoginForm;
        this.session = session;
        this.sessionService = sessionService;
        this.api = api;
        this.realtime = realtime;
        currentUser = string.IsNullOrWhiteSpace(signedInUser) ? "demo@hermes.app" : signedInUser;

        InitializeComponent();
        DoubleBuffered = true;
        ApplyMaterialTheme(isDateMode: false);
        LoadSvgIcons();
        ApplyCustomLayoutStyles();

        if (this.api is not null && this.session is not null)
        {
            friendsView.ClearServerData();
            chatsView.ClearServerData();
            roomsView.JoinRequested += roomsView_JoinRequested;
        }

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
    }

    protected override async void OnShown(EventArgs e)
    {
        base.OnShown(e);

        if (session is null || api is null)
        {
            return;
        }

        await LoadServerDataAsync();
        await ConnectRealtimeAsync();
    }

    protected override void OnFormClosed(FormClosedEventArgs e)
    {
        if (realtime is not null)
        {
            realtime.DomainEventReceived -= RealtimeDomainEventReceived;
            _ = realtime.DisposeAsync();
        }

        base.OnFormClosed(e);
    }

    public void SignOutToLogin()
    {
        IsSigningOut = true;
        sessionService?.SignOut();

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
        if (session is null)
        {
            AppDialog.ShowInfo(this, "Hồ sơ", $"Đang đăng nhập với tài khoản: {currentUser}");
            return;
        }

        string languages = session.Profile?.Languages.Count > 0
            ? string.Join(", ", session.Profile.Languages)
            : "Chưa cập nhật";
        string bio = string.IsNullOrWhiteSpace(session.Profile?.Bio)
            ? "Chưa cập nhật"
            : session.Profile.Bio;

        AppDialog.ShowInfo(
            this,
            "Hồ sơ",
            $"Tên hiển thị: {session.DisplayName}\n" +
            $"Email: {session.User.Email ?? "Chưa cập nhật"}\n" +
            $"Giới thiệu: {bio}\n" +
            $"Ngôn ngữ: {languages}\n" +
            $"Xác minh độ tuổi: {(session.User.IsAgeVerified ? "Đã xác minh" : "Chưa xác minh")}");
    }

    private void mnuSettings_Click(object? sender, EventArgs e)
    {
        AppDialog.ShowInfo(this, "Cài đặt", "Trang cài đặt sẽ được cập nhật sau.");
    }

    private void mnuSignOut_Click(object? sender, EventArgs e)
    {
        SignOutToLogin();
    }

    private async void roomsView_JoinRequested(object? sender, RoomsJoinRequest request)
    {
        if (api is null || session is null)
        {
            AppDialog.ShowInfo(
                this,
                "Tham gia phòng",
                "Máy chủ Hermes chưa được cấu hình. Không thể tham gia hàng đợi.");
            return;
        }

        try
        {
            switch (request.Mode)
            {
                case RoomsMatchMode.Group when request.RoomCode.Length > 0:
                    RoomResponse joined = await api.JoinRoomAsync(
                        request.RoomCode,
                        CancellationToken.None);
                    ShowRoom(joined.Room);
                    break;
                case RoomsMatchMode.Group:
                    RoomResponse created = await api.CreateRoomAsync(
                        new CreateRoomRequest(
                            $"Phòng của {session.DisplayName}",
                            request.MaxParticipants),
                        CancellationToken.None);
                    ShowRoom(created.Room);
                    break;
                case RoomsMatchMode.Date:
                    await EnableDateModeAsync(request.DatePreference);
                    await OpenSparkAsync(dateMode: true);
                    break;
                default:
                    await OpenSparkAsync(dateMode: false);
                    break;
            }
        }
        catch (HermesApiException error)
        {
            AppDialog.ShowInfo(this, "Không thể tham gia", error.Message);
        }
        catch (HttpRequestException)
        {
            AppDialog.ShowInfo(
                this,
                "Không thể tham gia",
                "Không thể kết nối máy chủ Hermes. Vui lòng kiểm tra kết nối mạng.");
        }
    }

    private async Task EnableDateModeAsync(string? datePreference)
    {
        if (api is null)
        {
            return;
        }

        IReadOnlyList<string> genders = datePreference switch
        {
            "Nam" => ["man"],
            "Nữ" => ["woman"],
            "Hũ Diên" => ["non_binary", "other"],
            _ => [],
        };
        DatePreferencesPatch? preferences = genders.Count == 0
            ? null
            : new DatePreferencesPatch(
                AgeRange: null,
                Genders: genders,
                Languages: null,
                Interests: null,
                Smoking: null);

        await api.PatchProfileAsync(
            new PatchProfileRequest(
                Bio: null,
                AvatarUrl: null,
                Gender: null,
                Languages: null,
                Interests: null,
                Smoking: null,
                DateMode: new DateModePatch(
                    Enabled: true,
                    MatchableFields: genders.Count == 0 ? [] : ["gender"],
                    Preferences: preferences)),
            CancellationToken.None);
    }

    private async Task OpenSparkAsync(bool dateMode)
    {
        if (api is null)
        {
            return;
        }

        QueueOutcome outcome = await api.JoinQueueAsync(
            new JoinQueueRequest(dateMode),
            CancellationToken.None);

        using var dialog = new SparkSessionDialog(
            api,
            dateMode,
            outcome.Status == "matched" ? outcome.Session : null);
        dialog.RelationshipMayHaveChanged += async (_, _) => await ReloadFriendsAsync();
        dialog.ShowDialog(this);
    }

    private void ShowRoom(RoomDetailsDto room)
    {
        string participants = room.Participants.Count == 0
            ? "Chưa có ai"
            : string.Join(
                ", ",
                room.Participants.Select(item => item.DisplayName ?? item.UserId));

        AppDialog.ShowInfo(
            this,
            "Phòng trò chuyện",
            $"Mã phòng: {room.Id}\n" +
            $"Trạng thái: {room.State}\n" +
            $"Thành viên: {room.ParticipantCount}/{room.MaxParticipants}\n" +
            $"Người tham gia: {participants}\n\n" +
            "Chia sẻ mã phòng để mời bạn bè tham gia.");
    }

    private async Task ConnectRealtimeAsync()
    {
        if (realtime is null)
        {
            return;
        }

        realtime.DomainEventReceived += RealtimeDomainEventReceived;

        try
        {
            await realtime.ConnectAsync(CancellationToken.None);
        }
        catch (HermesApiException)
        {
            // The HTTP flows still work while the socket is unavailable.
        }
        catch (HttpRequestException)
        {
            // The HTTP flows still work while the socket is unavailable.
        }
        catch (System.Net.WebSockets.WebSocketException)
        {
            // The HTTP flows still work while the socket is unavailable.
        }
    }

    private async void RealtimeDomainEventReceived(object? sender, RealtimeDomainEvent domainEvent)
    {
        if (IsDisposed || !IsHandleCreated)
        {
            return;
        }

        try
        {
            await InvokeAsync(
                async _ => await ApplyRealtimeEventAsync(domainEvent),
                CancellationToken.None);
        }
        catch (InvalidOperationException)
        {
            // The form closed while the event was in flight.
        }
    }

    private async Task ApplyRealtimeEventAsync(RealtimeDomainEvent domainEvent)
    {
        if (api is null || session is null)
        {
            return;
        }

        switch (domainEvent.Type)
        {
            case "chat.message.sent":
                await chatsView.LoadAsync(api, session.UserId, CancellationToken.None);
                break;
            case "friendship.created":
            case "friend.removed":
            case "presence.updated":
                await ReloadFriendsAsync();
                break;
        }
    }

    private async Task ReloadFriendsAsync()
    {
        if (api is null)
        {
            return;
        }

        try
        {
            await friendsView.LoadAsync(api, CancellationToken.None);
        }
        catch (HermesApiException)
        {
            // The relationship event may arrive before the friend list materializes.
        }
        catch (HttpRequestException)
        {
            // A later manual reload still shows the new friend.
        }
    }

    private async Task LoadServerDataAsync()
    {
        if (session is null || api is null)
        {
            return;
        }

        using var cancellation = new CancellationTokenSource(TimeSpan.FromSeconds(30));

        try
        {
            await Task.WhenAll(
                friendsView.LoadAsync(api, cancellation.Token),
                chatsView.LoadAsync(api, session.UserId, cancellation.Token));
        }
        catch (HermesApiException error)
        {
            AppDialog.ShowInfo(this, "Không thể tải dữ liệu", error.Message);
        }
        catch (HttpRequestException)
        {
            AppDialog.ShowInfo(
                this,
                "Không thể tải dữ liệu",
                "Không thể kết nối máy chủ Hermes. Vui lòng kiểm tra kết nối mạng.");
        }
        catch (TaskCanceledException)
        {
            AppDialog.ShowInfo(
                this,
                "Không thể tải dữ liệu",
                "Máy chủ phản hồi quá lâu. Vui lòng thử lại sau.");
        }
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
