using client.Application.Contracts;

namespace client.Infrastructure.Http;

public sealed partial class HermesApiClient
{
    public Task<FriendsResponse> GetFriendsAsync(CancellationToken cancellationToken) =>
        SendAsync<FriendsResponse>(
            HttpMethod.Get,
            "api/v1/friends",
            body: null,
            cancellationToken);

    public Task<PresenceResponse> GetFriendsPresenceAsync(CancellationToken cancellationToken) =>
        SendAsync<PresenceResponse>(
            HttpMethod.Get,
            "api/v1/friends/presence",
            body: null,
            cancellationToken);

    public Task<RemovedResponse> RemoveFriendAsync(
        string friendId,
        CancellationToken cancellationToken) =>
        SendAsync<RemovedResponse>(
            HttpMethod.Delete,
            $"api/v1/friends/{Escape(friendId)}",
            body: null,
            cancellationToken);

    public Task<BlocksResponse> GetBlocksAsync(CancellationToken cancellationToken) =>
        SendAsync<BlocksResponse>(
            HttpMethod.Get,
            "api/v1/friends/blocks",
            body: null,
            cancellationToken);

    public Task<BlockResponse> BlockUserAsync(
        BlockUserRequest request,
        CancellationToken cancellationToken) =>
        SendAsync<BlockResponse>(
            HttpMethod.Post,
            "api/v1/friends/blocks",
            request,
            cancellationToken,
            NewIdempotencyKey());

    public Task<UnblockedResponse> UnblockUserAsync(
        string userId,
        CancellationToken cancellationToken) =>
        SendAsync<UnblockedResponse>(
            HttpMethod.Delete,
            $"api/v1/friends/blocks/{Escape(userId)}",
            body: null,
            cancellationToken);

    public Task<ReportsResponse> GetMyReportsAsync(CancellationToken cancellationToken) =>
        SendAsync<ReportsResponse>(
            HttpMethod.Get,
            "api/v1/reports",
            body: null,
            cancellationToken);

    public Task<ReportResponse> CreateReportAsync(
        CreateReportRequest request,
        CancellationToken cancellationToken) =>
        SendAsync<ReportResponse>(
            HttpMethod.Post,
            "api/v1/reports",
            request,
            cancellationToken);
}
