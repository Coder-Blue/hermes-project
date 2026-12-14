namespace client.Application.Contracts;

public sealed record RealtimeDomainEvent(
    string Type,
    string? ConversationId,
    string? SenderId,
    IReadOnlyList<string> UserIds,
    string? RemovedBy,
    string? Reason,
    string? CallId,
    string? CallerId,
    string? CalleeId,
    string? SparkId);

public sealed record RealtimeErrorFrame(string Code, string Message);

public sealed record RealtimeSignalFrame(
    string Type,
    string FromUserId,
    string TargetType,
    string TargetId,
    string? Sdp,
    string? Candidate,
    string? SdpMid,
    int? SdpMLineIndex);
