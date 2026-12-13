using client.Application.Contracts;

namespace client.Infrastructure.Http;

public sealed partial class HermesApiClient
{
    public Task<QueueOutcome> JoinQueueAsync(
        JoinQueueRequest request,
        CancellationToken cancellationToken) =>
        SendAsync<QueueOutcome>(
            HttpMethod.Post,
            "api/v1/spark/queue",
            request,
            cancellationToken);

    public Task<LeftQueueResponse> LeaveQueueAsync(CancellationToken cancellationToken) =>
        SendAsync<LeftQueueResponse>(
            HttpMethod.Delete,
            "api/v1/spark/queue",
            body: null,
            cancellationToken);

    public Task<SparkStatusResponse> GetSparkStatusAsync(CancellationToken cancellationToken) =>
        SendAsync<SparkStatusResponse>(
            HttpMethod.Get,
            "api/v1/spark/session",
            body: null,
            cancellationToken);

    public Task<SparkSessionResponse> EndSparkAsync(
        string sessionId,
        CancellationToken cancellationToken) =>
        SendAsync<SparkSessionResponse>(
            HttpMethod.Post,
            $"api/v1/spark/sessions/{Escape(sessionId)}/end",
            body: null,
            cancellationToken);

    public Task<SparkSessionResponse> SkipSparkAsync(
        string sessionId,
        CancellationToken cancellationToken) =>
        SendAsync<SparkSessionResponse>(
            HttpMethod.Post,
            $"api/v1/spark/sessions/{Escape(sessionId)}/skip",
            body: null,
            cancellationToken);

    public Task<DecisionResponse> SubmitDecisionAsync(
        string sessionId,
        DecisionRequest request,
        CancellationToken cancellationToken) =>
        SendAsync<DecisionResponse>(
            HttpMethod.Post,
            $"api/v1/spark/sessions/{Escape(sessionId)}/decision",
            request,
            cancellationToken,
            NewIdempotencyKey());
}
