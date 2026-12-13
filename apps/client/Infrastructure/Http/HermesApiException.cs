namespace client.Infrastructure.Http;

public sealed class HermesApiException(
    string code,
    string message,
    int statusCode,
    string? requestId) : Exception(message)
{
    public string Code { get; } = code;

    public int StatusCode { get; } = statusCode;

    public string? RequestId { get; } = requestId;
}
