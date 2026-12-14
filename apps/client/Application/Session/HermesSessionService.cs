using client.Application.Contracts;
using client.Application.Ports;
using client.Infrastructure.Http;

namespace client.Application.Session;

public sealed class HermesSessionService(
    IAuthGateway authGateway,
    ISessionTokenStore tokenStore,
    IHermesApi api) : ISessionService
{
    public HermesSession? Current { get; private set; }

    public bool HasSavedSession => tokenStore.Current is not null;

    public async Task<HermesSession?> TryRestoreSessionAsync(CancellationToken cancellationToken)
    {
        if (tokenStore.Current is null)
        {
            return null;
        }

        try
        {
            AuthSessionResponse response = await api.GetSessionAsync(cancellationToken);

            if (response.NeedsAgeVerification)
            {
                tokenStore.Clear();

                return null;
            }

            ProfileResponse profile = await api.GetProfileAsync(cancellationToken);
            var restored = new HermesSession(response.User.Id, response.User, profile.Profile);
            Current = restored;

            return restored;
        }
        catch (HermesApiException error) when (error.StatusCode is 400 or 401 or 403)
        {
            tokenStore.Clear();

            return null;
        }
    }

    public async Task<AuthResult> SignInAsync(
        string email,
        string password,
        CancellationToken cancellationToken)
    {
        AuthCredential credential = await authGateway.SignInAsync(email, password, cancellationToken);
        tokenStore.Set(credential);

        return await ResolveAsync(cancellationToken);
    }

    public async Task<AuthResult> SignUpAsync(
        string email,
        string password,
        string birthDate,
        string displayName,
        string? gender,
        CancellationToken cancellationToken)
    {
        AuthCredential credential = await authGateway.SignUpAsync(email, password, cancellationToken);
        tokenStore.Set(credential);

        AuthResult result = await CompleteAgeVerificationAsync(
            birthDate,
            displayName,
            cancellationToken);

        if (result.Session is not null && !string.IsNullOrWhiteSpace(gender))
        {
            await api.PatchProfileAsync(
                new PatchProfileRequest(
                    Bio: null,
                    AvatarUrl: null,
                    Gender: gender,
                    Languages: null,
                    Interests: null,
                    Smoking: null,
                    DateMode: null),
                cancellationToken);
        }

        return result;
    }

    public async Task<AuthResult> CompleteAgeVerificationAsync(
        string birthDate,
        string displayName,
        CancellationToken cancellationToken)
    {
        AuthSessionResponse response = await api.VerifyAgeAsync(
            new VerifyAgeRequest(birthDate, displayName),
            cancellationToken);

        return await CompleteAsync(response, cancellationToken);
    }

    public async Task<HermesSession> ReloadAsync(CancellationToken cancellationToken)
    {
        AuthSessionResponse response = await api.GetSessionAsync(cancellationToken);

        if (response.NeedsAgeVerification)
        {
            throw new InvalidOperationException("Tài khoản chưa hoàn tất xác minh độ tuổi.");
        }

        return await CompleteAsync(response, cancellationToken) switch
        {
            { Session: not null } result => result.Session,
            _ => throw new InvalidOperationException("Không thể tải phiên đăng nhập."),
        };
    }

    public Task SendPasswordResetAsync(string email, CancellationToken cancellationToken) =>
        authGateway.SendPasswordResetAsync(email, cancellationToken);

    public void SignOut()
    {
        Current = null;
        tokenStore.Clear();
    }

    private async Task<AuthResult> ResolveAsync(CancellationToken cancellationToken)
    {
        AuthSessionResponse response = await api.GetSessionAsync(cancellationToken);

        return await CompleteAsync(response, cancellationToken);
    }

    private async Task<AuthResult> CompleteAsync(
        AuthSessionResponse response,
        CancellationToken cancellationToken)
    {
        if (response.NeedsAgeVerification)
        {
            return new AuthResult(AuthStatus.NeedsAgeVerification, response.User, null);
        }

        ProfileResponse profile = await api.GetProfileAsync(cancellationToken);
        var session = new HermesSession(response.User.Id, response.User, profile.Profile);
        Current = session;

        return new AuthResult(AuthStatus.Ready, response.User, session);
    }
}
