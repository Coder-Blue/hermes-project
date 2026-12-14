using System.Text;
using client.Application.Ports;
using client.Infrastructure.Auth;
using Xunit;

namespace client.Tests;

public sealed class PersistentSessionStorageTests
{
    private sealed class StubAuthGateway : IAuthGateway
    {
        public AuthCredential Credential { get; set; } = new(
            "refreshed-id-token",
            "refreshed-token",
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
            CancellationToken cancellationToken) => Task.FromResult(Credential);

        public Task SendPasswordResetAsync(string email, CancellationToken cancellationToken) =>
            Task.CompletedTask;
    }

    private static string NewStoragePath()
    {
        string directory = Path.Combine(
            Path.GetTempPath(),
            "hermes-tests",
            Guid.NewGuid().ToString("N"));

        return Path.Combine(directory, "session.dat");
    }

    [Fact]
    public void DpapiStorageEncryptsRoundTripsAndClearsTheCredential()
    {
        string path = NewStoragePath();
        var storage = new DpapiSessionStorage(path);
        var credential = new AuthCredential(
            "id-token-secret",
            "refresh-token-secret",
            DateTimeOffset.UtcNow.AddHours(1),
            "u-1",
            "minh@example.com");

        storage.Save(credential);

        Assert.True(File.Exists(path));
        string raw = Encoding.UTF8.GetString(File.ReadAllBytes(path));
        Assert.DoesNotContain("id-token-secret", raw, StringComparison.Ordinal);
        Assert.DoesNotContain("refresh-token-secret", raw, StringComparison.Ordinal);

        var reopened = new DpapiSessionStorage(path);
        Assert.Equal(credential, reopened.Load());

        reopened.Clear();
        Assert.False(File.Exists(path));
        Assert.Null(new DpapiSessionStorage(path).Load());
    }

    [Fact]
    public void CorruptStorageReturnsNullAndIsDiscarded()
    {
        string path = NewStoragePath();
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        File.WriteAllBytes(path, [1, 2, 3, 4]);
        var storage = new DpapiSessionStorage(path);

        Assert.Null(storage.Load());
        Assert.False(File.Exists(path));
    }

    [Fact]
    public async Task SessionTokenStoreLoadsSavedCredentialAndPersistsRefresh()
    {
        string path = NewStoragePath();
        var storage = new DpapiSessionStorage(path);
        var now = new DateTimeOffset(2026, 1, 1, 0, 0, 0, TimeSpan.Zero);
        storage.Save(
            new AuthCredential(
                "stale-token",
                "saved-refresh-token",
                now.AddMinutes(1),
                "u-1",
                "minh@example.com"));
        var gateway = new StubAuthGateway();
        var store = new SessionTokenStore(gateway, new FixedClock(now), storage);

        Assert.Equal("u-1", store.Current?.UserId);
        Assert.Equal("refreshed-id-token", await store.GetIdTokenAsync(false, CancellationToken.None));
        Assert.Equal("refreshed-id-token", new DpapiSessionStorage(path).Load()?.IdToken);

        store.Clear();
        Assert.Null(new DpapiSessionStorage(path).Load());
    }

    private sealed class FixedClock(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }
}
