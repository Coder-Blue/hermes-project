using System.Security.Cryptography;
using System.Text;
using client.Application.Ports;

namespace client.Infrastructure.Auth;

public sealed class DevAuthGateway(TimeProvider? timeProvider = null) : IAuthGateway
{
    private readonly TimeProvider clock = timeProvider ?? TimeProvider.System;

    public Task<AuthCredential> SignInAsync(
        string email,
        string password,
        CancellationToken cancellationToken) =>
        Task.FromResult(CreateCredential(email));

    public Task<AuthCredential> SignUpAsync(
        string email,
        string password,
        CancellationToken cancellationToken) =>
        Task.FromResult(CreateCredential(email));

    public Task<AuthCredential> RefreshAsync(
        string refreshToken,
        CancellationToken cancellationToken) =>
        Task.FromResult(
            new AuthCredential(
                refreshToken,
                refreshToken,
                clock.GetUtcNow().AddHours(1),
                UserIdFromToken(refreshToken),
                null));

    public Task SendPasswordResetAsync(string email, CancellationToken cancellationToken) =>
        Task.CompletedTask;

    private AuthCredential CreateCredential(string email)
    {
        string hash = Convert.ToHexStringLower(
            SHA256.HashData(Encoding.UTF8.GetBytes(email.Trim().ToLowerInvariant())))[..16];
        string uid = $"u-{hash}";
        string token = $"dev-{uid}";

        return new AuthCredential(
            token,
            token,
            clock.GetUtcNow().AddHours(1),
            uid,
            email.Trim());
    }

    private static string UserIdFromToken(string token) =>
        token.StartsWith("dev-", StringComparison.Ordinal) ? token[4..] : "u-dev";
}
