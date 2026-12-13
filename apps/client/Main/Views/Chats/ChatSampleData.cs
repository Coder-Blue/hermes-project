using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using client.Core.Theme;

namespace client.Main.Views.Chats;

internal sealed class ChatMember
{
    public required string Name { get; init; }

    public required string Handle { get; init; }

    public required string Subtitle { get; set; }

    public required string Initials { get; init; }

    public required Color AvatarColor { get; init; }
}

internal sealed class ChatConversation
{
    public required string Id { get; init; }

    public string PartnerUserId { get; init; } = string.Empty;

    public required string Name { get; set; }

    public required string UsernameHandle { get; init; }

    public required string Initials { get; init; }

    public required Color AvatarColor { get; init; }

    public required bool IsGroup { get; init; }

    public bool IsOnline { get; set; }

    public required string StatusText { get; set; }

    public required string Bio { get; init; }

    public required string Interests { get; init; }

    public required string LastPreview { get; set; }

    public required string Timestamp { get; set; }

    public string? PinnedSender { get; set; }

    public string? PinnedContent { get; set; }

    public bool IsMuted { get; set; }

    public bool RequiresAdminApproval { get; set; }

    public bool ReadReceiptsEnabled { get; set; } = true;

    public List<ChatMember> Members { get; init; } = [];

    public List<ChatMessage> Messages { get; init; } = [];
}

internal sealed class ChatMessage
{
    public string Id { get; init; } = Guid.NewGuid().ToString("N");

    public string? TimeSeparator { get; init; }

    public string SearchTimestamp { get; init; } = "Hôm nay";

    public required string SenderName { get; init; }

    public required string SenderInitials { get; init; }

    public required Color SenderAvatarColor { get; init; }

    public required bool IsOutgoing { get; init; }

    public string? ReplyLabel { get; init; }

    public string? ReplyQuoteText { get; init; }

    public required string Text { get; set; }

    public string? DeliveryStatus { get; set; }

    public string? Reaction { get; set; }

    public bool IsEdited { get; set; }

    public bool IsRecalled { get; set; }

    public bool IsVoiceMessage { get; init; }

    public string? VoiceDuration { get; init; }
}

internal static class ChatSampleData
{
    public static List<ChatConversation> CreateSampleConversations() =>
    [
        new ChatConversation
        {
            Id = "group-nt106",
            Name = "NT106",
            UsernameHandle = "@nhom_nt106",
            Initials = "NT",
            AvatarColor = Color.FromArgb(63, 81, 181),
            IsGroup = true,
            IsOnline = true,
            StatusText = "Đang hoạt động",
            Bio = "Nhóm đồ án môn Lập trình mạng căn bản - UIT.",
            Interests = "WinForms, WebRTC, Hono, Socket",
            LastPreview = "Minh Anh: Nhớ nộp slide trước 8h nhé",
            Timestamp = "8 phút",
            PinnedSender = "Minh Anh",
            PinnedContent = "Tài liệu đồ án NT106 - https://docs.hermes.app/nt106",
            RequiresAdminApproval = true,
            ReadReceiptsEnabled = true,
            Members =
            [
                new ChatMember
                {
                    Name = "Minh Anh",
                    Handle = "@minhanh",
                    Subtitle = "Người tạo nhóm · @minhanh",
                    Initials = "MA",
                    AvatarColor = Color.FromArgb(236, 72, 153),
                },
                new ChatMember
                {
                    Name = "Gia Huy",
                    Handle = "@giahuy",
                    Subtitle = "Do bạn thêm · @giahuy",
                    Initials = "GH",
                    AvatarColor = Color.FromArgb(14, 165, 233),
                },
                new ChatMember
                {
                    Name = "Thảo Vy",
                    Handle = "@thaovy",
                    Subtitle = "Do bạn thêm · @thaovy",
                    Initials = "TV",
                    AvatarColor = Color.FromArgb(16, 185, 129),
                },
            ],
            Messages =
            [
                new ChatMessage
                {
                    TimeSeparator = "09:32",
                    SearchTimestamp = "1 giờ",
                    SenderName = "Gia Huy",
                    SenderInitials = "GH",
                    SenderAvatarColor = Color.FromArgb(14, 165, 233),
                    IsOutgoing = false,
                    Text = "Mọi người kiểm tra lại phần socket server giúp mình nhé.",
                },
                new ChatMessage
                {
                    SearchTimestamp = "50 phút",
                    SenderName = "Bạn",
                    SenderInitials = "BN",
                    SenderAvatarColor = Color.FromArgb(63, 81, 181),
                    IsOutgoing = true,
                    Text = "Mình vừa test xong phần kết nối, chạy ổn định rồi đó!",
                },
                new ChatMessage
                {
                    TimeSeparator = "10:31",
                    SearchTimestamp = "10 phút",
                    SenderName = "Minh Anh",
                    SenderInitials = "MA",
                    SenderAvatarColor = Color.FromArgb(236, 72, 153),
                    IsOutgoing = false,
                    ReplyLabel = "Minh Anh đã trả lời bạn",
                    ReplyQuoteText = "Mình vừa test xong phần kết nối, chạy ổn định rồi đó!",
                    Text = "Tuyệt quá! Nhớ nộp slide trước 8h nhé mọi người.",
                },
                new ChatMessage
                {
                    SearchTimestamp = "8 phút",
                    SenderName = "Bạn",
                    SenderInitials = "BN",
                    SenderAvatarColor = Color.FromArgb(63, 81, 181),
                    IsOutgoing = true,
                    ReplyLabel = "Bạn đã trả lời chính mình",
                    ReplyQuoteText = "Mình vừa test xong phần kết nối, chạy ổn định rồi đó!",
                    Text = "Ok mình cập nhật bản mới lên GitHub ngay.",
                    DeliveryStatus = "Đã xem",
                },
            ],
        },
        new ChatConversation
        {
            Id = "dm-minh-anh",
            Name = "Minh Anh",
            UsernameHandle = "@minhanh",
            Initials = "MA",
            AvatarColor = Color.FromArgb(236, 72, 153),
            IsGroup = false,
            IsOnline = true,
            StatusText = "Đang hoạt động",
            Bio = "Sinh viên năm 2 CNTT, thích thiết kế giao diện và cà phê sữa đá.",
            Interests = "UI/UX, Âm nhạc, Nhiếp ảnh",
            LastPreview = "Hẹn bạn 7 giờ tối gọi video ôn bài nha",
            Timestamp = "15 phút",
            ReadReceiptsEnabled = true,
            Messages =
            [
                new ChatMessage
                {
                    TimeSeparator = "10:15",
                    SearchTimestamp = "25 phút",
                    SenderName = "Minh Anh",
                    SenderInitials = "MA",
                    SenderAvatarColor = Color.FromArgb(236, 72, 153),
                    IsOutgoing = false,
                    Text = "Chào bạn, tối nay rảnh không?",
                },
                new ChatMessage
                {
                    SearchTimestamp = "20 phút",
                    SenderName = "Bạn",
                    SenderInitials = "BN",
                    SenderAvatarColor = Color.FromArgb(63, 81, 181),
                    IsOutgoing = true,
                    Text = "Mình rảnh sau 7 giờ tối á.",
                },
                new ChatMessage
                {
                    SearchTimestamp = "15 phút",
                    SenderName = "Minh Anh",
                    SenderInitials = "MA",
                    SenderAvatarColor = Color.FromArgb(236, 72, 153),
                    IsOutgoing = false,
                    ReplyLabel = "Minh Anh đã trả lời bạn",
                    ReplyQuoteText = "Mình rảnh sau 7 giờ tối á.",
                    Text = "Hẹn bạn 7 giờ tối gọi video ôn bài nha!",
                },
            ],
        },
        new ChatConversation
        {
            Id = "dm-gia-huy",
            Name = "Gia Huy",
            UsernameHandle = "@giahuy",
            Initials = "GH",
            AvatarColor = Color.FromArgb(14, 165, 233),
            IsGroup = false,
            IsOnline = false,
            StatusText = "Hoạt động 49 phút trước",
            Bio = "Thích lập trình mạng và bóng đá cuối tuần.",
            Interests = "C#, Networking, Bóng đá",
            LastPreview = "Bạn: Cảm ơn Huy nhiều nhé",
            Timestamp = "1 giờ",
            PinnedSender = "Gia Huy",
            PinnedContent = "Ghi chú cài đặt WebView2 trên Windows 11",
            ReadReceiptsEnabled = false,
            Messages =
            [
                new ChatMessage
                {
                    TimeSeparator = "08:40",
                    SearchTimestamp = "2 giờ",
                    SenderName = "Gia Huy",
                    SenderInitials = "GH",
                    SenderAvatarColor = Color.FromArgb(14, 165, 233),
                    IsOutgoing = false,
                    Text = "Mình vừa gửi ghi chú cài đặt rồi đó.",
                },
                new ChatMessage
                {
                    SearchTimestamp = "1 giờ",
                    SenderName = "Bạn",
                    SenderInitials = "BN",
                    SenderAvatarColor = Color.FromArgb(63, 81, 181),
                    IsOutgoing = true,
                    Text = "Cảm ơn Huy nhiều nhé!",
                    DeliveryStatus = "Đã gửi",
                },
            ],
        },
        new ChatConversation
        {
            Id = "dm-thao-vy",
            Name = "Thảo Vy",
            UsernameHandle = "@thaovy",
            Initials = "TV",
            AvatarColor = Color.FromArgb(16, 185, 129),
            IsGroup = false,
            IsOnline = true,
            StatusText = "Đang hoạt động",
            Bio = "Yêu mèo, thích đọc sách và học ngoại ngữ.",
            Interests = "Đọc sách, Du lịch, Thiết kế",
            LastPreview = "Để mình xem lại phần giao diện",
            Timestamp = "2 giờ",
            ReadReceiptsEnabled = true,
            Messages =
            [
                new ChatMessage
                {
                    TimeSeparator = "07:50",
                    SearchTimestamp = "4 ngày",
                    SenderName = "Thảo Vy",
                    SenderInitials = "TV",
                    SenderAvatarColor = Color.FromArgb(16, 185, 129),
                    IsOutgoing = false,
                    Text = "Để mình xem lại phần giao diện rồi nhắn bạn nhé.",
                },
            ],
        },
    ];

    public static Bitmap CreateAvatarBitmap(string initials, Color backgroundColor, int size, bool isOnline)
    {
        var bitmap = new Bitmap(size, size, PixelFormat.Format32bppArgb);
        using Graphics g = Graphics.FromImage(bitmap);
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.Clear(Color.Transparent);

        using var bgBrush = new SolidBrush(backgroundColor);
        g.FillEllipse(bgBrush, 1, 1, size - 2, size - 2);

        float fontSize = Math.Max(8f, size * 0.34f);
        using var font = AppTypeface.Create(fontSize, FontStyle.Bold, GraphicsUnit.Pixel);
        using var textBrush = new SolidBrush(Color.White);
        using var format = new StringFormat
        {
            Alignment = StringAlignment.Center,
            LineAlignment = StringAlignment.Center,
        };
        g.DrawString(initials, font, textBrush, new RectangleF(0, 0, size, size), format);

        if (isOnline)
        {
            int dotSize = Math.Max(8, size / 4);
            int dotX = size - dotSize - 1;
            int dotY = size - dotSize - 1;
            using var ringBrush = new SolidBrush(Color.White);
            using var onlineBrush = new SolidBrush(Color.FromArgb(34, 197, 94));
            g.FillEllipse(ringBrush, dotX - 2, dotY - 2, dotSize + 4, dotSize + 4);
            g.FillEllipse(onlineBrush, dotX, dotY, dotSize, dotSize);
        }

        return bitmap;
    }
}
