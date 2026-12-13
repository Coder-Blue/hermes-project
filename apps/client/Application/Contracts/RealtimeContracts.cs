namespace client.Application.Contracts;

public sealed record RealtimeDomainEvent(
    string Type,
    string? ConversationId,
    string? SenderId,
    IReadOnlyList<string> UserIds,
    string? RemovedBy,
    string? Reason);
