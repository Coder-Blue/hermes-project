namespace client.Application.Contracts;

public sealed record CallDto(
    string Id,
    string CallerId,
    string CalleeId,
    string State,
    string CreatedAt,
    string RingExpiresAt,
    string? AcceptedAt,
    string? EndedAt,
    string? EndedBy,
    string? EndReason);

public sealed record CallResponse(CallDto? Call);

public sealed record InviteCallRequest(string CalleeId);
