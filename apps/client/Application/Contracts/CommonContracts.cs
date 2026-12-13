namespace client.Application.Contracts;

public sealed record ValidationIssue(string Path, string Message);

public sealed record ApiError(
    string Code,
    string Message,
    string RequestId,
    IReadOnlyList<ValidationIssue>? Details);

public sealed record ErrorEnvelope(ApiError Error);

public sealed record RemovedResponse(bool Removed);

public sealed record UnblockedResponse(bool Unblocked);

public sealed record LeftQueueResponse(bool Left);

public sealed record MessageIdsRequest(IReadOnlyList<string> MessageIds);
