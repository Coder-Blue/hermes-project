using client.Application.Ports;
using client.Infrastructure.Http;

namespace client.Infrastructure.Auth;

public sealed class SessionTokenStore(
    IAuthGateway authGateway,
    TimeProvider? timeProvider = null,
    ISessionStorage? storage = null) : ISessionTokenStore
{
    private static readonly TimeSpan RefreshWindow = TimeSpan.FromMinutes(5);

    private readonly TimeProvider clock = timeProvider ?? TimeProvider.System;
    private readonly SemaphoreSlim refreshLock = new(1, 1);
    private AuthCredential? credential = storage?.Load();

    public AuthCredential? Current => Volatile.Read(ref credential);

    public string? UserId => Current?.UserId;

    public void Set(AuthCredential value)
    {
        Volatile.Write(ref credential, value);
        storage?.Save(value);
    }

    public void Clear()
    {
        Volatile.Write(ref credential, null);
        storage?.Clear();
    }

    public async Task<string> GetIdTokenAsync(
        bool forceRefresh,
        CancellationToken cancellationToken)
    {
        AuthCredential? current = Current ?? throw new HermesApiException(
            "UNAUTHORIZED",
            "Bạn cần đăng nhập để tiếp tục.",
            401,
            null);

        if (!forceRefresh && current.ExpiresAt - clock.GetUtcNow() > RefreshWindow)
        {
            return current.IdToken;
        }

        await refreshLock.WaitAsync(cancellationToken);

        try
        {
            current = Current ?? throw new HermesApiException(
                "UNAUTHORIZED",
                "Bạn cần đăng nhập để tiếp tục.",
                401,
                null);

            if (!forceRefresh && current.ExpiresAt - clock.GetUtcNow() > RefreshWindow)
            {
                return current.IdToken;
            }

            AuthCredential refreshed;

            try
            {
                refreshed = await authGateway.RefreshAsync(
                    current.RefreshToken,
                    cancellationToken);
            }
            catch (HermesApiException error) when (error.StatusCode is 400 or 401 or 403)
            {
                Clear();

                throw;
            }

            Set(refreshed);

            return refreshed.IdToken;
        }
        finally
        {
            refreshLock.Release();
        }
    }
}
