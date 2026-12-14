using client.Application.Contracts;
using client.Application.Session;

namespace client.Tests.Helpers;

internal sealed class TestSessionService : ISessionService
{
    public HermesSession? Current { get; private set; }

    public string? LastResetEmail { get; private set; }

    public HermesSession? RestoredSession { get; private set; }

    public bool HasSavedSession => RestoredSession is not null;

    public HermesSession SeedRestoredSession()
    {
        AuthResult result = CreateResult("minh@example.com");
        RestoredSession = result.Session;
        Current = null;

        return result.Session ?? throw new InvalidOperationException("Restored session missing.");
    }

    public Task<HermesSession?> TryRestoreSessionAsync(CancellationToken cancellationToken)
    {
        Current = RestoredSession;

        return Task.FromResult(RestoredSession);
    }

    public Task<AuthResult> SignInAsync(
        string email,
        string password,
        CancellationToken cancellationToken) =>
        Task.FromResult(CreateResult(email));

    public Task<AuthResult> SignUpAsync(
        string email,
        string password,
        string birthDate,
        string displayName,
        string? gender,
        CancellationToken cancellationToken) =>
        Task.FromResult(CreateResult(email, displayName));

    public Task<AuthResult> CompleteAgeVerificationAsync(
        string birthDate,
        string displayName,
        CancellationToken cancellationToken) =>
        Task.FromResult(CreateResult("minh@example.com", displayName));

    public Task<HermesSession> ReloadAsync(CancellationToken cancellationToken) =>
        Task.FromResult(Current ?? throw new InvalidOperationException("No session"));

    public Task SendPasswordResetAsync(string email, CancellationToken cancellationToken)
    {
        LastResetEmail = email;

        return Task.CompletedTask;
    }

    public void SignOut() => Current = null;

    private AuthResult CreateResult(string email, string displayName = "Minh Anh")
    {
        var user = new PublicUserDto(
            "u-test",
            email,
            null,
            "dev",
            displayName,
            true,
            false,
            "2026-01-01T00:00:00.000Z",
            "2026-01-01T00:00:00.000Z");
        var profile = new ProfileDto(
            "u-test",
            null,
            null,
            null,
            [],
            [],
            null,
            new DateModeDto(
                false,
                [],
                new DatePreferencesDto(null, [], [], [], null)),
            "2026-01-01T00:00:00.000Z",
            "2026-01-01T00:00:00.000Z");
        var session = new HermesSession("u-test", user, profile);
        Current = session;

        return new AuthResult(AuthStatus.Ready, user, session);
    }
}
