using client.Application.Contracts;

namespace client.Infrastructure.Http;

public sealed partial class HermesApiClient
{
    public Task<AuthSessionResponse> GetSessionAsync(CancellationToken cancellationToken) =>
        SendAsync<AuthSessionResponse>(
            HttpMethod.Get,
            "api/v1/auth/session",
            body: null,
            cancellationToken);

    public Task<AuthSessionResponse> VerifyAgeAsync(
        VerifyAgeRequest request,
        CancellationToken cancellationToken) =>
        SendAsync<AuthSessionResponse>(
            HttpMethod.Post,
            "api/v1/auth/verify-age",
            request,
            cancellationToken);

    public Task<ProfileResponse> GetProfileAsync(CancellationToken cancellationToken) =>
        SendAsync<ProfileResponse>(
            HttpMethod.Get,
            "api/v1/profile",
            body: null,
            cancellationToken);

    public Task<ProfileResponse> PatchProfileAsync(
        PatchProfileRequest request,
        CancellationToken cancellationToken) =>
        SendAsync<ProfileResponse>(
            HttpMethod.Patch,
            "api/v1/profile",
            request,
            cancellationToken);
}
