using client.Application.Contracts;

namespace client.Application.Session;

public enum AuthStatus
{
    Ready,
    NeedsAgeVerification,
}

public sealed record AuthResult(AuthStatus Status, PublicUserDto User, HermesSession? Session);

public sealed record HermesSession(string UserId, PublicUserDto User, ProfileDto? Profile)
{
    public string DisplayName =>
        string.IsNullOrWhiteSpace(User.DisplayName)
            ? (User.Email ?? User.PhoneNumber ?? User.Id)
            : User.DisplayName;
}

public interface ISessionService
{
    HermesSession? Current { get; }

    bool HasSavedSession { get; }

    Task<HermesSession?> TryRestoreSessionAsync(CancellationToken cancellationToken);

    Task<AuthResult> SignInAsync(string email, string password, CancellationToken cancellationToken);

    Task<AuthResult> SignUpAsync(
        string email,
        string password,
        string birthDate,
        string displayName,
        string? gender,
        CancellationToken cancellationToken);

    Task<AuthResult> CompleteAgeVerificationAsync(
        string birthDate,
        string displayName,
        CancellationToken cancellationToken);

    Task<HermesSession> ReloadAsync(CancellationToken cancellationToken);

    Task SendPasswordResetAsync(string email, CancellationToken cancellationToken);

    void SignOut();
}
