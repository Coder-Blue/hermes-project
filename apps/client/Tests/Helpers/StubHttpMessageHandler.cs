using System.Net;
using System.Text;

namespace client.Tests.Helpers;

internal sealed class StubHttpMessageHandler(
    Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> handler) : HttpMessageHandler
{
    public List<HttpRequestMessage> Requests { get; } = [];

    public List<string?> RequestBodies { get; } = [];

    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request,
        CancellationToken cancellationToken)
    {
        Requests.Add(request);
        RequestBodies.Add(
            request.Content is null
                ? null
                : await request.Content.ReadAsStringAsync(cancellationToken));

        return await handler(request, cancellationToken);
    }

    public static HttpResponseMessage Json(HttpStatusCode statusCode, string json) =>
        new(statusCode)
        {
            Content = new StringContent(json, Encoding.UTF8, "application/json"),
        };
}

internal sealed class StubHttpClientFactory(HttpClient client) : IHttpClientFactory
{
    public HttpClient CreateClient(string name) => client;
}

internal sealed class StubTokenSource(string token = "test-token") : client.Application.Ports.ISessionTokenSource
{
    public string Token { get; set; } = token;

    public bool WasForced { get; private set; }

    public int Calls { get; private set; }

    public Task<string> GetIdTokenAsync(bool forceRefresh, CancellationToken cancellationToken)
    {
        Calls += 1;
        WasForced = WasForced || forceRefresh;

        return Task.FromResult(Token);
    }

    public void Clear() => Token = string.Empty;
}
