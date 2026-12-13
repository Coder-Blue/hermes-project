namespace client.Application.Contracts;

public sealed record QueueEntryDto(string UserId, string JoinedAt, bool DateMode);

public sealed record SparkSessionDto(
    string Id,
    string UserA,
    string UserB,
    bool DateMode,
    string State,
    string CreatedAt,
    string? EndedAt);

public sealed record JoinQueueRequest(bool DateMode);

public sealed record QueueOutcome(string Status, QueueEntryDto? Entry, SparkSessionDto? Session);

public sealed record SparkStatusResponse(
    SparkSessionDto? ActiveSession,
    QueueEntryDto? QueueEntry,
    string? CooldownUntil);

public sealed record SparkSessionResponse(SparkSessionDto Session);

public sealed record DecisionRequest(string Decision);

public sealed record DecisionReceiptDto(string SparkId, string Decision, string DecidedAt);

public sealed record DecisionResponse(DecisionReceiptDto Decision);
