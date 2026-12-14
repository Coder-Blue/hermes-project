using System.ComponentModel;
using client.Application.Contracts;
using client.Application.Ports;
using client.Components.Dialogs;
using client.Core.Theme;
using client.Infrastructure.Http;

namespace client.Main.Views.Chats;

public partial class ChatsView
{
    private IHermesApi? api;
    private string currentUserId = string.Empty;
    private IRealtimeClient? realtime;
    private System.Windows.Forms.Timer? typingIndicatorTimer;
    private string? typingConversationId;
    private string? lastTypingConversationId;
    private DateTimeOffset lastTypingSentAt;

    internal bool IsLoadedFromServer { get; private set; }

    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    internal IRealtimeClient? Realtime
    {
        get => realtime;
        set => realtime = value;
    }

    internal string ActiveConversationId => activeConversation.Id;

    internal void ShowTyping(string conversationId, string fromUserId)
    {
        if (IsDisposed ||
            string.IsNullOrWhiteSpace(conversationId) ||
            !string.Equals(conversationId, activeConversation.Id, StringComparison.Ordinal) ||
            string.Equals(fromUserId, currentUserId, StringComparison.Ordinal))
        {
            return;
        }

        typingConversationId = conversationId;
        typingIndicatorTimer ??= CreateTypingIndicatorTimer();
        typingIndicatorTimer.Stop();
        typingIndicatorTimer.Start();
        UpdateActiveChatStatus();
    }

    private System.Windows.Forms.Timer CreateTypingIndicatorTimer()
    {
        var timer = new System.Windows.Forms.Timer { Interval = 4_000 };
        timer.Tick += (_, _) =>
        {
            timer.Stop();
            typingConversationId = null;
            if (!IsDisposed)
            {
                UpdateActiveChatStatus();
            }
        };

        return timer;
    }

    private void UpdateActiveChatStatus()
    {
        lblActiveChatStatus.Text =
            typingConversationId is not null &&
            string.Equals(typingConversationId, activeConversation.Id, StringComparison.Ordinal)
                ? "Đang nhập..."
                : activeConversation.StatusText;
    }

    private async void txtMessage_TextChanged(object? sender, EventArgs e)
    {
        UpdateComposerPlaceholder();

        if (realtime is null || activeConversation.Id.Length == 0 || txtMessage.TextLength == 0)
        {
            return;
        }

        string conversationId = activeConversation.Id;
        DateTimeOffset now = DateTimeOffset.UtcNow;

        if (string.Equals(lastTypingConversationId, conversationId, StringComparison.Ordinal) &&
            now - lastTypingSentAt < TimeSpan.FromSeconds(2))
        {
            return;
        }

        lastTypingConversationId = conversationId;
        lastTypingSentAt = now;

        try
        {
            await realtime.SendTypingAsync(conversationId, CancellationToken.None);
        }
        catch (HermesApiException)
        {
            // Typing is best-effort and must never interrupt composing a message.
        }
        catch (HttpRequestException)
        {
            // Typing is best-effort while the realtime socket reconnects.
        }
        catch (ObjectDisposedException)
        {
            // The view closed while the typing frame was in flight.
        }
    }

    internal void ClearServerData()
    {
        conversations.Clear();
        activeConversation = CreateEmptyConversation();
        IsLoadedFromServer = false;
        RenderConversationList();
        LoadActiveConversation();
    }

    public async Task LoadAsync(
        IHermesApi hermesApi,
        string userId,
        CancellationToken cancellationToken)
    {
        api = hermesApi;
        currentUserId = userId;

        ConversationsResponse response = await hermesApi.GetConversationsAsync(cancellationToken);

        conversations.Clear();

        foreach (ConversationSummaryDto summary in response.Conversations)
        {
            string name = string.IsNullOrWhiteSpace(summary.Partner.DisplayName)
                ? "Người dùng Hermes"
                : summary.Partner.DisplayName;

            conversations.Add(
                new ChatConversation
                {
                    Id = summary.Id,
                    PartnerUserId = summary.Partner.Id,
                    Name = name,
                    UsernameHandle = $"@{summary.Partner.Id}",
                    Initials = BuildInitials(name),
                    AvatarColor = AvatarColorFor(summary.Partner.Id),
                    IsGroup = false,
                    IsOnline = false,
                    StatusText = "Bạn bè",
                    Bio = "Kết nối từ một Spark.",
                    Interests = string.Empty,
                    LastPreview = "Bắt đầu trò chuyện",
                    Timestamp = FormatTimestamp(summary.LastMessageAt),
                });
        }

        activeConversation = conversations.Count > 0
            ? conversations[0]
            : CreateEmptyConversation();

        IsLoadedFromServer = true;
        RenderConversationList();
        LoadActiveConversation();

        if (conversations.Count > 0)
        {
            await LoadMessagesAsync(activeConversation, cancellationToken);
        }
    }

    private async Task SelectConversationAsync(ChatConversation conversation)
    {
        SelectConversation(conversation);

        if (api is null || conversation.Id.Length == 0)
        {
            return;
        }

        await LoadMessagesAsync(conversation, CancellationToken.None);
    }

    private async Task LoadMessagesAsync(
        ChatConversation conversation,
        CancellationToken cancellationToken)
    {
        if (api is null || conversation.Id.Length == 0)
        {
            return;
        }

        try
        {
            MessagesResponse response = await api.GetMessagesAsync(
                conversation.Id,
                cursor: null,
                limit: 30,
                cancellationToken);

            conversation.Messages.Clear();

            foreach (MessageDto message in response.Messages.Reverse())
            {
                conversation.Messages.Add(ToChatMessage(message, conversation));
            }

            if (response.Messages.Count > 0)
            {
                MessageDto latest = response.Messages[0];
                conversation.LastPreview = latest.SenderId == currentUserId
                    ? $"Bạn: {latest.Body}"
                    : latest.Body;
                conversation.Timestamp = FormatTimestamp(latest.SentAt);
            }

            List<string> unreadIds = response.Messages
                .Where(message => message.SenderId != currentUserId && message.ReadAt is null)
                .Select(message => message.Id)
                .ToList();

            if (unreadIds.Count > 0)
            {
                await api.MarkReadAsync(
                    conversation.Id,
                    new MessageIdsRequest(unreadIds),
                    cancellationToken);
            }

            if (ReferenceEquals(conversation, activeConversation))
            {
                LoadActiveConversation();
            }

            RenderConversationList();
        }
        catch (HermesApiException error)
        {
            ShowInfoDialog(error.Message, "Không thể tải tin nhắn");
        }
        catch (HttpRequestException)
        {
            ShowInfoDialog(
                "Không thể kết nối máy chủ Hermes. Vui lòng thử lại.",
                "Không thể tải tin nhắn");
        }
    }

    private ChatMessage ToChatMessage(MessageDto message, ChatConversation conversation) =>
        new()
        {
            Id = message.Id,
            TimeSeparator = FormatClock(message.SentAt),
            SearchTimestamp = FormatTimestamp(message.SentAt),
            SenderName = message.SenderId == currentUserId ? "Bạn" : conversation.Name,
            SenderInitials = message.SenderId == currentUserId
                ? "BN"
                : conversation.Initials,
            SenderAvatarColor = message.SenderId == currentUserId
                ? PrimaryAccentColor
                : conversation.AvatarColor,
            IsOutgoing = message.SenderId == currentUserId,
            Text = message.Body,
            DeliveryStatus = message.ReadAt is not null
                ? "Đã xem"
                : message.DeliveredAt is not null
                    ? "Đã nhận"
                    : "Đã gửi",
        };

    private async Task BlockActiveConversationAsync()
    {
        if (api is null || activeConversation.PartnerUserId.Length == 0)
        {
            ShowInfoDialog($"Đã chặn {activeConversation.Name} (bản thử nghiệm).", "Chặn");
            return;
        }

        bool confirmed = AppDialog.ShowConfirm(
            this,
            "Chặn người dùng",
            $"Bạn có chắc chắn muốn chặn {activeConversation.Name}? Hành động này cũng xóa kết bạn.");

        if (!confirmed)
        {
            return;
        }

        string blockedName = activeConversation.Name;

        try
        {
            await api.BlockUserAsync(
                new BlockUserRequest(activeConversation.PartnerUserId),
                CancellationToken.None);

            conversations.Remove(activeConversation);
            activeConversation = conversations.Count > 0
                ? conversations[0]
                : CreateEmptyConversation();
            RenderConversationList();
            LoadActiveConversation();
            ShowInfoDialog($"Đã chặn {blockedName}.", "Chặn");
        }
        catch (HermesApiException error)
        {
            ShowInfoDialog(error.Message, "Không thể chặn");
        }
        catch (HttpRequestException)
        {
            ShowInfoDialog(
                "Không thể kết nối máy chủ Hermes. Vui lòng thử lại.",
                "Không thể chặn");
        }
    }

    private async Task ReportActiveConversationAsync()
    {
        if (api is null || activeConversation.PartnerUserId.Length == 0)
        {
            ShowInfoDialog("Đã mở biểu mẫu báo cáo cuộc trò chuyện (bản thử nghiệm).", "Báo cáo");
            return;
        }

        ReportDraft? report = ReportDialog.Show(this, "Báo cáo cuộc trò chuyện");

        if (report is null)
        {
            return;
        }

        try
        {
            await api.CreateReportAsync(
                new CreateReportRequest(
                    activeConversation.PartnerUserId,
                    report.Category,
                    report.Description,
                    SparkId: null),
                CancellationToken.None);
            ShowInfoDialog(
                "Đã gửi báo cáo. Đội ngũ Hermes sẽ xem xét và không công khai thông tin người báo cáo.",
                "Báo cáo");
        }
        catch (HermesApiException error)
        {
            ShowInfoDialog(error.Message, "Không thể báo cáo");
        }
        catch (HttpRequestException)
        {
            ShowInfoDialog(
                "Không thể kết nối máy chủ Hermes. Vui lòng thử lại.",
                "Không thể báo cáo");
        }
    }

    private static ChatConversation CreateEmptyConversation() =>
        new()
        {
            Id = string.Empty,
            Name = "Chưa có cuộc trò chuyện",
            UsernameHandle = string.Empty,
            Initials = "HB",
            AvatarColor = AppPalette.Primary,
            IsGroup = false,
            IsOnline = false,
            StatusText = "Kết nối với ai đó trong Phòng để bắt đầu",
            Bio = "Các cuộc trò chuyện với bạn bè sẽ xuất hiện ở đây.",
            Interests = string.Empty,
            LastPreview = "Chưa có tin nhắn",
            Timestamp = string.Empty,
            Messages =
            [
                new ChatMessage
                {
                    SenderName = "Hermes",
                    SenderInitials = "HB",
                    SenderAvatarColor = AppPalette.Primary,
                    IsOutgoing = false,
                    Text = "Hãy tham gia Phòng, kết bạn sau một Spark và quay lại đây để trò chuyện.",
                    DeliveryStatus = null,
                },
            ],
        };

    private static string FormatClock(string? isoTimestamp)
    {
        if (DateTimeOffset.TryParse(isoTimestamp, out DateTimeOffset value))
        {
            return value.ToLocalTime().ToString("HH:mm");
        }

        return string.Empty;
    }

    private static string FormatTimestamp(string? isoTimestamp)
    {
        if (!DateTimeOffset.TryParse(isoTimestamp, out DateTimeOffset value))
        {
            return string.Empty;
        }

        TimeSpan elapsed = DateTimeOffset.Now - value;

        if (elapsed < TimeSpan.FromMinutes(1))
        {
            return "Vừa xong";
        }

        if (elapsed < TimeSpan.FromHours(1))
        {
            return $"{Math.Max(1, (int)elapsed.TotalMinutes)} phút";
        }

        if (elapsed < TimeSpan.FromDays(1))
        {
            return $"{Math.Max(1, (int)elapsed.TotalHours)} giờ";
        }

        return value.ToLocalTime().ToString("dd/MM/yyyy");
    }

    private static string BuildInitials(string name)
    {
        string[] parts = name.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries);

        return parts.Length switch
        {
            0 => "HB",
            1 => parts[0][..Math.Min(2, parts[0].Length)].ToUpperInvariant(),
            _ => string.Concat(
                char.ToUpperInvariant(parts[0][0]),
                char.ToUpperInvariant(parts[^1][0])),
        };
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
}
