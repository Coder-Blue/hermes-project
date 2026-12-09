namespace client.Main.Views.Chats;

internal sealed class ChatConversation
{
    public required string Id { get; init; }

    public required string Name { get; set; }

    public required string Initials { get; init; }

    public required Color AvatarColor { get; init; }

    public required bool IsGroup { get; init; }

    public bool IsOnline { get; set; }

    public required string StatusText { get; set; }

    public required string LastPreview { get; set; }

    public required string Timestamp { get; set; }

    public string? PinnedSender { get; init; }

    public string? PinnedContent { get; init; }

    public bool IsMuted { get; set; }

    public List<string> Members { get; init; } = [];

    public List<ChatMessage> Messages { get; init; } = [];
}

internal sealed class ChatMessage
{
    public string? TimeSeparator { get; init; }

    public required string SenderName { get; init; }

    public required string SenderInitials { get; init; }

    public required Color SenderAvatarColor { get; init; }

    public required bool IsOutgoing { get; init; }

    public string? ReplyLabel { get; init; }

    public required string Text { get; init; }

    public string? DeliveryStatus { get; set; }
}
