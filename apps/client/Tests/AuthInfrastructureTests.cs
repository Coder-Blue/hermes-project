using client.Application.Ports;
using client.Infrastructure.Auth;
using client.Infrastructure.Http;
using client.Tests.Helpers;
using Xunit;

namespace client.Tests;

public sealed class AuthInfrastructureTests
{
    private sealed class MutableTimeProvider(DateTimeOffset now) : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = now;

        public override DateTimeOffset GetUtcNow() => Now;
    }

    private sealed class StubAuthGateway : IAuthGateway
    {
        public int RefreshCalls { get; private set; }

        public AuthCredential Credential { get; set; } = new(
            "dev-token",
            "dev-refresh",
            DateTimeOffset.UtcNow.AddHours(1),
            "u-1",
            "minh@example.com");

        public Task<AuthCredential> SignInAsync(
            string email,
            string password,
            CancellationToken cancellationToken) => Task.FromResult(Credential);

        public Task<AuthCredential> SignUpAsync(
            string email,
            string password,
            CancellationToken cancellationToken) => Task.FromResult(Credential);

        public Task<AuthCredential> RefreshAsync(
            string refreshToken,
            CancellationToken cancellationToken)
        {
            RefreshCalls += 1;

            return Task.FromResult(
                Credential with
                {
                    IdToken = "refreshed-token",
                    ExpiresAt = DateTimeOffset.UtcNow.AddHours(1),
                });
        }

        public Task SendPasswordResetAsync(string email, CancellationToken cancellationToken) =>
            Task.CompletedTask;
    }

    [Fact]
    public async Task DevGatewayProducesTokensTheServerDevVerifierAccepts()
    {
        var gateway = new DevAuthGateway();

        AuthCredential first = await gateway.SignInAsync("Minh@Example.com", "secret", CancellationToken.None);
        AuthCredential second = await gateway.SignInAsync("minh@example.com", "another", CancellationToken.None);

        Assert.Matches("^dev-[a-zA-Z0-9_-]{1,64}$", first.IdToken);
        Assert.Equal(first.UserId, second.UserId);
        Assert.Equal(first.IdToken, second.IdToken);
    }

    [Fact]
    public async Task SessionTokenStoreRefreshesAnExpiringTokenOnce()
    {
        var now = new DateTimeOffset(2026, 1, 1, 0, 0, 0, TimeSpan.Zero);
        var clock = new MutableTimeProvider(now);
        var gateway = new StubAuthGateway
        {
            Credential = new AuthCredential(
                "old-token",
                "refresh-token",
                now.AddMinutes(2),
                "u-1",
                null),
        };
        var store = new SessionTokenStore(gateway, clock);
        store.Set(gateway.Credential);

        string token = await store.GetIdTokenAsync(forceRefresh: false, CancellationToken.None);

        Assert.Equal("refreshed-token", token);
        Assert.Equal(1, gateway.RefreshCalls);
        Assert.Equal("refreshed-token", store.Current?.IdToken);
    }

    [Fact]
    public async Task SessionTokenStoreKeepsAValidTokenWithoutRefreshing()
    {
        var now = new DateTimeOffset(2026, 1, 1, 0, 0, 0, TimeSpan.Zero);
        var gateway = new StubAuthGateway
        {
            Credential = new AuthCredential(
                "valid-token",
                "refresh-token",
                now.AddHours(1),
                "u-1",
                null),
        };
        var store = new SessionTokenStore(gateway, new MutableTimeProvider(now));
        store.Set(gateway.Credential);

        Assert.Equal("valid-token", await store.GetIdTokenAsync(false, CancellationToken.None));
        Assert.Equal(0, gateway.RefreshCalls);
    }

    [Fact]
    public async Task FirebaseGatewayParsesSignInAndMapsInvalidCredentials()
    {
        int call = 0;
        var handler = new StubHttpMessageHandler(
            (_, _) =>
            {
                call += 1;

                return Task.FromResult(
                    call == 1
                        ? StubHttpMessageHandler.Json(
                            System.Net.HttpStatusCode.OK,
                            """
                            {
                              "idToken": "firebase-id-token",
                              "refreshToken": "firebase-refresh-token",
                              "expiresIn": "3600",
                              "localId": "firebase-uid",
                              "email": "minh@example.com"
                            }
                            """)
                        : StubHttpMessageHandler.Json(
                            System.Net.HttpStatusCode.BadRequest,
                            """{ "error": { "message": "INVALID_LOGIN_CREDENTIALS" } }"""));
            });
        var http = new HttpClient(handler);
        var gateway = new FirebaseAuthGateway(new StubHttpClientFactory(http), "web-api-key");

        AuthCredential credential = await gateway.SignInAsync(
            "minh@example.com",
            "secret",
            CancellationToken.None);

        Assert.Equal("firebase-id-token", credential.IdToken);
        Assert.Equal("firebase-uid", credential.UserId);
        Assert.Contains("key=web-api-key", handler.Requests[0].RequestUri?.ToString(), StringComparison.Ordinal);

        HermesApiException exception = await Assert.ThrowsAsync<HermesApiException>(
            () => gateway.SignInAsync("minh@example.com", "wrong", CancellationToken.None));

        Assert.Equal("Email hoặc mật khẩu không đúng.", exception.Message);
        Assert.Equal(400, exception.StatusCode);
    }

    [Fact]
    public async Task FirebaseRefreshUsesTheWebApiKey()
    {
        var handler = new StubHttpMessageHandler(
            (_, _) => Task.FromResult(
                StubHttpMessageHandler.Json(
                    System.Net.HttpStatusCode.OK,
                    """
                    {
                      "id_token": "new-id-token",
                      "refresh_token": "new-refresh-token",
                      "expires_in": "3600",
                      "user_id": "firebase-uid"
                    }
                    """)));
        var gateway = new FirebaseAuthGateway(
            new StubHttpClientFactory(new HttpClient(handler)),
            "web-api-key");

        AuthCredential credential = await gateway.RefreshAsync(
            "old-refresh-token",
            CancellationToken.None);

        Assert.Equal("new-id-token", credential.IdToken);
        Assert.Contains(
            "https://securetoken.googleapis.com/v1/token?key=web-api-key",
            handler.Requests[0].RequestUri?.ToString(),
            StringComparison.Ordinal);
    }
}
