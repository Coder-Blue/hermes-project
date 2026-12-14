using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using client.Application.Contracts;
using client.Application.Ports;

namespace client.Infrastructure.Http;

public sealed partial class HermesApiClient : IHermesApi
{
    private readonly HttpClient http;
    private readonly ISessionTokenSource tokens;

    public HermesApiClient(IHttpClientFactory httpClientFactory, ISessionTokenSource tokens)
    {
        http = httpClientFactory.CreateClient(HermesHttpClientNames.Api);
        this.tokens = tokens;
    }

    private static string NewIdempotencyKey() => Guid.NewGuid().ToString("N");

    private async Task<TResponse> SendAsync<TResponse>(
        HttpMethod method,
        string path,
        object? body,
        CancellationToken cancellationToken,
        string? idempotencyKey = null)
    {
        using var request = new HttpRequestMessage(method, path);
        string idToken = await tokens.GetIdTokenAsync(forceRefresh: false, cancellationToken);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", idToken);

        if (idempotencyKey is not null)
        {
            request.Headers.Add("Idempotency-Key", idempotencyKey);
        }

        if (body is not null)
        {
            string json = JsonSerializer.Serialize(body, body.GetType(), HermesJsonContext.Default);
            request.Content = new StringContent(json, Encoding.UTF8, "application/json");
        }
        else if (method == HttpMethod.Post || method == HttpMethod.Put || method == HttpMethod.Patch)
        {
            request.Content = new StringContent("{}", Encoding.UTF8, "application/json");
        }

        using HttpResponseMessage response = await http.SendAsync(
            request,
            HttpCompletionOption.ResponseHeadersRead,
            cancellationToken);
        string payload = await response.Content.ReadAsStringAsync(cancellationToken);

        if (!response.IsSuccessStatusCode)
        {
            throw ToApiException(response, payload);
        }

        TResponse? result = JsonSerializer.Deserialize<TResponse>(
            payload,
            HermesJsonContext.Default.Options);

        return result ?? throw new HermesApiException(
            "INVALID_RESPONSE",
            "Máy chủ trả về dữ liệu không hợp lệ.",
            (int)response.StatusCode,
            null);
    }

    private static HermesApiException ToApiException(
        HttpResponseMessage response,
        string payload)
    {
        try
        {
            ErrorEnvelope? envelope = JsonSerializer.Deserialize<ErrorEnvelope>(
                payload,
                HermesJsonContext.Default.Options);

            if (envelope?.Error is not null && !string.IsNullOrWhiteSpace(envelope.Error.Code))
            {
                return new HermesApiException(
                    envelope.Error.Code,
                    envelope.Error.Message,
                    (int)response.StatusCode,
                    envelope.Error.RequestId);
            }
        }
        catch (JsonException)
        {
            // A proxy or an older server may return a non-JSON failure body.
        }

        return new HermesApiException(
            "REQUEST_FAILED",
            "Không thể kết nối máy chủ Hermes. Vui lòng thử lại.",
            (int)response.StatusCode,
            null);
    }

    private static string Escape(string value) => Uri.EscapeDataString(value);
}
