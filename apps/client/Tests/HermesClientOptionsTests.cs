using client.Infrastructure.Composition;
using client.Infrastructure.Configuration;
using Xunit;

namespace client.Tests;

public sealed class HermesClientOptionsTests
{
    [Fact]
    public void LoadsDefaultsForLocalDevelopment()
    {
        HermesClientOptions options = HermesClientOptions.Load(_ => null);

        Assert.Equal(new Uri("http://localhost:3000/"), options.ApiBaseUrl);
        Assert.Equal(HermesAuthMode.Dev, options.AuthMode);
        Assert.Equal(TimeSpan.FromSeconds(30), options.RequestTimeout);
    }

    [Fact]
    public void ReadsEnvironmentOverrides()
    {
        var values = new Dictionary<string, string?>
        {
            ["HERMES_API_URL"] = "https://api.hermes.example",
            ["HERMES_AUTH_MODE"] = "firebase",
            ["HERMES_FIREBASE_API_KEY"] = "public-web-key",
            ["HERMES_REQUEST_TIMEOUT_SECONDS"] = "15",
        };

        HermesClientOptions options = HermesClientOptions.Load(
            key => values.GetValueOrDefault(key));

        Assert.Equal(new Uri("https://api.hermes.example/"), options.ApiBaseUrl);
        Assert.Equal(HermesAuthMode.Firebase, options.AuthMode);
        Assert.Equal("public-web-key", options.FirebaseApiKey);
        Assert.Equal(TimeSpan.FromSeconds(15), options.RequestTimeout);
    }

    [Fact]
    public void RejectsANonHttpApiUrl()
    {
        var values = new Dictionary<string, string?> { ["HERMES_API_URL"] = "ftp://example.com" };

        Assert.Throws<HermesConfigurationException>(
            () => HermesClientOptions.Load(key => values.GetValueOrDefault(key)));
    }

    [Fact]
    public void RequiresAFirebaseApiKeyInFirebaseMode()
    {
        var values = new Dictionary<string, string?> { ["HERMES_AUTH_MODE"] = "firebase" };

        Assert.Throws<HermesConfigurationException>(
            () => HermesClientOptions.Load(key => values.GetValueOrDefault(key)));
    }

    [Fact]
    public void CompositionDisposesTheRealtimeSingleton()
    {
        HermesClientOptions options = HermesClientOptions.Load(_ => null);
        using HermesClientComposition composition = HermesClientComposition.Create(options);

        Assert.NotNull(composition.Realtime);
        Assert.NotNull(composition.Api);
        Assert.NotNull(composition.SessionService);
    }

    [Fact]
    public void RejectsAnUnknownAuthMode()
    {
        var values = new Dictionary<string, string?> { ["HERMES_AUTH_MODE"] = "magic" };

        Assert.Throws<HermesConfigurationException>(
            () => HermesClientOptions.Load(key => values.GetValueOrDefault(key)));
    }
}
