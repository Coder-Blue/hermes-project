namespace client.Application.Contracts;

public sealed record ConversationSummaryDto(
    string Id,
    string FriendshipId,
    FriendUserDto Partner,
    string? PartnerAvatarUrl,
    string CreatedAt,
    string? LastMessageAt);

public sealed record ConversationsResponse(IReadOnlyList<ConversationSummaryDto> Conversations);

public sealed record MessageDto(
    string Id,
    string ConversationId,
    string SenderId,
    string Body,
    string SentAt,
    string? DeliveredAt,
    string? ReadAt);

public sealed record MessagesResponse(IReadOnlyList<MessageDto> Messages, string? NextCursor);

public sealed record MessageResponse(MessageDto Message);

public sealed record SendMessageRequest(string Body);
