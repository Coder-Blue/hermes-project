using System.Net;
using client.Application.Ports;
using client.Application.Session;
using client.Infrastructure.Auth;
using client.Infrastructure.Configuration;
using client.Infrastructure.Http;
using client.Infrastructure.Realtime;
using Microsoft.Extensions.DependencyInjection;

namespace client.Infrastructure.Composition;

public sealed class HermesClientComposition : IDisposable
{
    private readonly ServiceProvider provider;

    private HermesClientComposition(ServiceProvider provider)
    {
        this.provider = provider;
    }

    public ISessionService SessionService => provider.GetRequiredService<ISessionService>();

    public IHermesApi Api => provider.GetRequiredService<IHermesApi>();

    public IRealtimeClient Realtime => provider.GetRequiredService<IRealtimeClient>();

    public static HermesClientComposition Create(HermesClientOptions options)
    {
        var services = new ServiceCollection();

        services.AddSingleton(options);
        services.AddSingleton(TimeProvider.System);

        services
            .AddHttpClient(
                HermesHttpClientNames.Api,
                client =>
                {
                    client.BaseAddress = options.ApiBaseUrl;
                    client.Timeout = options.RequestTimeout;
                    client.DefaultRequestHeaders.UserAgent.ParseAdd("Hermes-Windows/1.0");
                })
            .ConfigurePrimaryHttpMessageHandler(CreateHandler);

        services
            .AddHttpClient(
                HermesHttpClientNames.Auth,
                client =>
                {
                    client.Timeout = options.RequestTimeout;
                    client.DefaultRequestHeaders.UserAgent.ParseAdd("Hermes-Windows/1.0");
                })
            .ConfigurePrimaryHttpMessageHandler(CreateHandler);

        services.AddSingleton<ISessionStorage>(_ => new DpapiSessionStorage());
        services.AddSingleton<ISessionTokenStore, SessionTokenStore>();
        services.AddSingleton<ISessionTokenSource>(
            serviceProvider => serviceProvider.GetRequiredService<ISessionTokenStore>());

        if (options.AuthMode == HermesAuthMode.Firebase)
        {
            services.AddSingleton<IAuthGateway>(
                serviceProvider => new FirebaseAuthGateway(
                    serviceProvider.GetRequiredService<IHttpClientFactory>(),
                    options.FirebaseApiKey));
        }
        else
        {
            services.AddSingleton<IAuthGateway, DevAuthGateway>();
        }

        services.AddSingleton<HermesApiClient>();
        services.AddSingleton<IHermesApi>(
            serviceProvider => serviceProvider.GetRequiredService<HermesApiClient>());
        services.AddSingleton<ISessionService, HermesSessionService>();
        services.AddSingleton<IRealtimeClient, HermesRealtimeClient>();

        return new HermesClientComposition(services.BuildServiceProvider());
    }

    public void Dispose() => provider.Dispose();

    private static SocketsHttpHandler CreateHandler() =>
        new()
        {
            PooledConnectionLifetime = TimeSpan.FromMinutes(5),
            AutomaticDecompression = DecompressionMethods.All,
        };
}
