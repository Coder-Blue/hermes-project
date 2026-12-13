namespace client.Application.Contracts;

public sealed record FriendUserDto(string Id, string? DisplayName);

public sealed record FriendSummaryDto(
    string FriendshipId,
    FriendUserDto User,
    string? Bio,
    string? AvatarUrl,
    string ConnectedAt);

public sealed record FriendsResponse(IReadOnlyList<FriendSummaryDto> Friends);

public sealed record UserPresenceDto(string UserId, bool Online, string UpdatedAt, string ExpiresAt);

public sealed record PresenceResponse(IReadOnlyList<UserPresenceDto> Presences);

public sealed record BlockRecordDto(string BlockerId, string BlockedId, string CreatedAt);

public sealed record BlocksResponse(IReadOnlyList<BlockRecordDto> Blocks);

public sealed record BlockUserRequest(string UserId);

public sealed record BlockResponse(BlockRecordDto Block);

public sealed record CreateReportRequest(
    string ReportedUserId,
    string Category,
    string Description,
    string? SparkId);

public sealed record ReportDto(
    string Id,
    string ReporterId,
    string ReportedUserId,
    string? SparkId,
    string Category,
    string Description,
    string Status,
    string CreatedAt);

public sealed record ReportResponse(ReportDto Report);

public sealed record ReportsResponse(IReadOnlyList<ReportDto> Reports);
