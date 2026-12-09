namespace client.Main.Views.Chats;

internal static class ChatSampleData
{
    public static List<ChatConversation> CreateSampleConversations() =>
    [
        new ChatConversation
        {
            Id = "group-nt106",
            Name = "NT106",
            Initials = "NT",
            AvatarColor = Color.FromArgb(63, 81, 181),
            IsGroup = true,
            IsOnline = true,
            StatusText = "Đang hoạt động",
            LastPreview = "Minh Anh: Nhớ nộp slide trước 8h nhé",
            Timestamp = "8 phút",
            PinnedSender = "Minh Anh",
            PinnedContent = "Tài liệu đồ án NT106 - https://docs.hermes.app/nt106",
            Members = ["Minh Anh (Quản trị viên)", "Gia Huy", "Thảo Vy", "Bạn"],
            Messages =
            [
                new ChatMessage
                {
                    TimeSeparator = "09:32",
                    SenderName = "Gia Huy",
                    SenderInitials = "GH",
                    SenderAvatarColor = Color.FromArgb(14, 165, 233),
                    IsOutgoing = false,
                    Text = "Mọi người kiểm tra lại phần socket server giúp mình nhé.",
                },
                new ChatMessage
                {
                    SenderName = "Bạn",
                    SenderInitials = "BN",
                    SenderAvatarColor = Color.FromArgb(63, 81, 181),
                    IsOutgoing = true,
                    Text = "Mình vừa test xong phần kết nối, chạy ổn định rồi đó!",
                },
                new ChatMessage
                {
                    TimeSeparator = "10:31",
                    SenderName = "Minh Anh",
                    SenderInitials = "MA",
                    SenderAvatarColor = Color.FromArgb(236, 72, 153),
                    IsOutgoing = false,
                    ReplyLabel = "Minh Anh đã trả lời bạn",
                    Text = "Tuyệt quá! Nhớ nộp slide trước 8h nhé mọi người.",
                },
                new ChatMessage
                {
                    SenderName = "Bạn",
                    SenderInitials = "BN",
                    SenderAvatarColor = Color.FromArgb(63, 81, 181),
                    IsOutgoing = true,
                    ReplyLabel = "Bạn đã trả lời chính mình",
                    Text = "Ok mình cập nhật bản mới lên GitHub ngay.",
                    DeliveryStatus = "Đã xem",
                },
            ],
        },
        new ChatConversation
        {
            Id = "dm-minh-anh",
            Name = "Minh Anh",
            Initials = "MA",
            AvatarColor = Color.FromArgb(236, 72, 153),
            IsGroup = false,
            IsOnline = true,
            StatusText = "Đang hoạt động",
            LastPreview = "Hẹn bạn 7 giờ tối gọi video ôn bài nha",
            Timestamp = "15 phút",
            Messages =
            [
                new ChatMessage
                {
                    TimeSeparator = "10:15",
                    SenderName = "Minh Anh",
                    SenderInitials = "MA",
                    SenderAvatarColor = Color.FromArgb(236, 72, 153),
                    IsOutgoing = false,
                    Text = "Chào bạn, tối nay rảnh không?",
                },
                new ChatMessage
                {
                    SenderName = "Bạn",
                    SenderInitials = "BN",
                    SenderAvatarColor = Color.FromArgb(63, 81, 181),
                    IsOutgoing = true,
                    Text = "Mình rảnh sau 7 giờ tối á.",
                },
                new ChatMessage
                {
                    SenderName = "Minh Anh",
                    SenderInitials = "MA",
                    SenderAvatarColor = Color.FromArgb(236, 72, 153),
                    IsOutgoing = false,
                    ReplyLabel = "Minh Anh đã trả lời bạn",
                    Text = "Hẹn bạn 7 giờ tối gọi video ôn bài nha!",
                },
            ],
        },
        new ChatConversation
        {
            Id = "dm-gia-huy",
            Name = "Gia Huy",
            Initials = "GH",
            AvatarColor = Color.FromArgb(14, 165, 233),
            IsGroup = false,
            IsOnline = false,
            StatusText = "Hoạt động 49 phút trước",
            LastPreview = "Bạn: Cảm ơn Huy nhiều nhé",
            Timestamp = "1 giờ",
            PinnedSender = "Gia Huy",
            PinnedContent = "Ghi chú cài đặt WebView2 trên Windows 11",
            Messages =
            [
                new ChatMessage
                {
                    TimeSeparator = "08:40",
                    SenderName = "Gia Huy",
                    SenderInitials = "GH",
                    SenderAvatarColor = Color.FromArgb(14, 165, 233),
                    IsOutgoing = false,
                    Text = "Mình vừa gửi ghi chú cài đặt rồi đó.",
                },
                new ChatMessage
                {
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
            Initials = "TV",
            AvatarColor = Color.FromArgb(16, 185, 129),
            IsGroup = false,
            IsOnline = true,
            StatusText = "Đang hoạt động",
            LastPreview = "Để mình xem lại phần giao diện",
            Timestamp = "2 giờ",
            Messages =
            [
                new ChatMessage
                {
                    TimeSeparator = "07:50",
                    SenderName = "Thảo Vy",
                    SenderInitials = "TV",
                    SenderAvatarColor = Color.FromArgb(16, 185, 129),
                    IsOutgoing = false,
                    Text = "Để mình xem lại phần giao diện rồi nhắn bạn nhé.",
                },
            ],
        },
    ];
}
