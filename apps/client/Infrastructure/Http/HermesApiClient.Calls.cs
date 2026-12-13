using client.Application.Contracts;

namespace client.Infrastructure.Http;

public sealed partial class HermesApiClient
{
    public Task<CallResponse> GetActiveCallAsync(CancellationToken cancellationToken) =>
        SendAsync<CallResponse>(
            HttpMethod.Get,
            "api/v1/calls/active",
            body: null,
            cancellationToken);

    public Task<CallResponse> InviteCallAsync(
        InviteCallRequest request,
        CancellationToken cancellationToken) =>
        SendAsync<CallResponse>(
            HttpMethod.Post,
            "api/v1/calls",
            request,
            cancellationToken,
            NewIdempotencyKey());

    public Task<CallResponse> GetCallAsync(string callId, CancellationToken cancellationToken) =>
        SendAsync<CallResponse>(
            HttpMethod.Get,
            $"api/v1/calls/{Escape(callId)}",
            body: null,
            cancellationToken);

    public Task<CallResponse> AcceptCallAsync(
        string callId,
        CancellationToken cancellationToken) =>
        SendAsync<CallResponse>(
            HttpMethod.Post,
            $"api/v1/calls/{Escape(callId)}/accept",
            body: null,
            cancellationToken);

    public Task<CallResponse> DeclineCallAsync(
        string callId,
        CancellationToken cancellationToken) =>
        SendAsync<CallResponse>(
            HttpMethod.Post,
            $"api/v1/calls/{Escape(callId)}/decline",
            body: null,
            cancellationToken);

    public Task<CallResponse> EndCallAsync(string callId, CancellationToken cancellationToken) =>
        SendAsync<CallResponse>(
            HttpMethod.Post,
            $"api/v1/calls/{Escape(callId)}/end",
            body: null,
            cancellationToken);
}
