namespace client.Application.Ports;

public sealed record AuthCredential(
    string IdToken,
    string RefreshToken,
    DateTimeOffset ExpiresAt,
    string UserId,
    string? Email);

public interface IAuthGateway
{
    Task<AuthCredential> SignInAsync(string email, string password, CancellationToken cancellationToken);

    Task<AuthCredential> SignUpAsync(string email, string password, CancellationToken cancellationToken);

    Task<AuthCredential> RefreshAsync(string refreshToken, CancellationToken cancellationToken);

    Task SendPasswordResetAsync(string email, CancellationToken cancellationToken);
}

public interface ISessionTokenSource
{
    Task<string> GetIdTokenAsync(bool forceRefresh, CancellationToken cancellationToken);

    void Clear();
}

public interface ISessionTokenStore : ISessionTokenSource
{
    AuthCredential? Current { get; }

    string? UserId { get; }

    void Set(AuthCredential credential);
}

public interface ISessionStorage
{
    AuthCredential? Load();

    void Save(AuthCredential credential);

    void Clear();
}
