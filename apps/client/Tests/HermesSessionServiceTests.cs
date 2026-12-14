using System.Net;
using client.Application.Ports;
using client.Application.Session;
using client.Infrastructure.Auth;
using client.Infrastructure.Http;
using client.Tests.Helpers;
using Xunit;

namespace client.Tests;

public sealed class HermesSessionServiceTests
{
    private sealed class StubAuthGateway : IAuthGateway
    {
        public Task<AuthCredential> SignInAsync(
            string email,
            string password,
            CancellationToken cancellationToken) =>
            Task.FromResult(
                new AuthCredential(
                    "dev-u-test",
                    "dev-u-test",
                    DateTimeOffset.UtcNow.AddHours(1),
                    "u-test",
                    email));

        public Task<AuthCredential> SignUpAsync(
            string email,
            string password,
            CancellationToken cancellationToken) => SignInAsync(email, password, cancellationToken);

        public Task<AuthCredential> RefreshAsync(
            string refreshToken,
            CancellationToken cancellationToken) =>
            Task.FromResult(
                new AuthCredential(
                    refreshToken,
                    refreshToken,
                    DateTimeOffset.UtcNow.AddHours(1),
                    "u-test",
                    null));

        public Task SendPasswordResetAsync(string email, CancellationToken cancellationToken) =>
            Task.CompletedTask;
    }

    private static (HermesSessionService Service, StubHttpMessageHandler Handler) Create(
        ISessionStorage? storage = null,
        bool ageVerified = false)
    {
        var handler = new StubHttpMessageHandler(
            (request, _) =>
            {
                string path = request.RequestUri?.AbsolutePath ?? string.Empty;

                return Task.FromResult(
                    path switch
                    {
                        "/api/v1/auth/session" => StubHttpMessageHandler.Json(
                            HttpStatusCode.OK,
                            $$"""
                            {
                              "user": {
                                "id": "u-test",
                                "email": "minh@example.com",
                                "phoneNumber": null,
                                "signInProvider": "dev",
                                "displayName": {{(ageVerified ? "\"Minh Anh\"" : "null")}},
                                "isAgeVerified": {{(ageVerified ? "true" : "false")}},
                                "isSuspended": false,
                                "createdAt": "2026-01-01T00:00:00.000Z",
                                "updatedAt": "2026-01-01T00:00:00.000Z"
                              },
                              "needsAgeVerification": {{(ageVerified ? "false" : "true")}}
                            }
                            """),
                        "/api/v1/auth/verify-age" => VerifiedResponse(ref ageVerified),
                        "/api/v1/profile" => ProfileResponse(),
                        _ => StubHttpMessageHandler.Json(HttpStatusCode.NotFound, "{}"),
                    });
            });
        var http = new HttpClient(handler) { BaseAddress = new Uri("http://localhost:3000/") };
        var tokens = new SessionTokenStore(new StubAuthGateway(), null, storage);
        var api = new HermesApiClient(new StubHttpClientFactory(http), tokens);
        var service = new HermesSessionService(new StubAuthGateway(), tokens, api);

        return (service, handler);
    }

    private static HttpResponseMessage VerifiedResponse(ref bool ageVerified)
    {
        ageVerified = true;

        return StubHttpMessageHandler.Json(
            HttpStatusCode.OK,
            """
            {
              "user": {
                "id": "u-test",
                "email": "minh@example.com",
                "phoneNumber": null,
                "signInProvider": "dev",
                "displayName": "Minh Anh",
                "isAgeVerified": true,
                "isSuspended": false,
                "createdAt": "2026-01-01T00:00:00.000Z",
                "updatedAt": "2026-01-01T00:00:00.000Z"
              },
              "needsAgeVerification": false
            }
            """);
    }

    private static HttpResponseMessage ProfileResponse() =>
        StubHttpMessageHandler.Json(
            HttpStatusCode.OK,
            """
            {
              "profile": {
                "userId": "u-test",
                "bio": null,
                "avatarUrl": null,
                "gender": null,
                "languages": [],
                "interests": [],
                "smoking": null,
                "dateMode": {
                  "enabled": false,
                  "matchableFields": [],
                  "preferences": {
                    "ageRange": null,
                    "genders": [],
                    "languages": [],
                    "interests": [],
                    "smoking": null
                  }
                },
                "createdAt": "2026-01-01T00:00:00.000Z",
                "updatedAt": "2026-01-01T00:00:00.000Z"
              }
            }
            """);

    [Fact]
    public async Task SignInAsksForAgeVerificationThenCompletesTheSession()
    {
        var (service, _) = Create();

        AuthResult signIn = await service.SignInAsync(
            "minh@example.com",
            "secret",
            CancellationToken.None);

        Assert.Equal(AuthStatus.NeedsAgeVerification, signIn.Status);
        Assert.Null(signIn.Session);
        Assert.Null(service.Current);

        AuthResult completed = await service.CompleteAgeVerificationAsync(
            "1999-05-01",
            "Minh Anh",
            CancellationToken.None);

        Assert.Equal(AuthStatus.Ready, completed.Status);
        Assert.Equal("Minh Anh", completed.Session?.DisplayName);
        Assert.NotNull(service.Current?.Profile);
        Assert.Equal("u-test", service.Current?.UserId);
    }

    [Fact]
    public async Task RestoresSavedSessionAndSignOutClearsPersistedStorage()
    {
        string path = Path.Combine(
            Path.GetTempPath(),
            "hermes-tests",
            Guid.NewGuid().ToString("N"),
            "session.dat");
        var storage = new DpapiSessionStorage(path);
        var now = DateTimeOffset.UtcNow;
        storage.Save(
            new AuthCredential(
                "dev-u-test",
                "dev-u-test",
                now.AddHours(1),
                "u-test",
                "minh@example.com"));

        var (service, _) = Create(storage, ageVerified: true);

        Assert.True(service.HasSavedSession);
        HermesSession? restored = await service.TryRestoreSessionAsync(CancellationToken.None);

        Assert.NotNull(restored);
        Assert.Equal("u-test", restored?.UserId);
        Assert.Equal("Minh Anh", restored?.DisplayName);

        service.SignOut();

        Assert.False(service.HasSavedSession);
        Assert.Null(new DpapiSessionStorage(path).Load());
    }

    [Fact]
    public async Task SignOutClearsTheSessionAndToken()
    {
        var (service, _) = Create();

        await service.SignInAsync("minh@example.com", "secret", CancellationToken.None);
        service.SignOut();

        Assert.Null(service.Current);
    }
}
