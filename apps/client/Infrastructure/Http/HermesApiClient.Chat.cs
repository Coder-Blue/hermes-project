using client.Application.Contracts;

namespace client.Infrastructure.Http;

public sealed partial class HermesApiClient
{
    public Task<ConversationsResponse> GetConversationsAsync(CancellationToken cancellationToken) =>
        SendAsync<ConversationsResponse>(
            HttpMethod.Get,
            "api/v1/conversations",
            body: null,
            cancellationToken);

    public Task<MessagesResponse> GetMessagesAsync(
        string conversationId,
        string? cursor,
        int? limit,
        CancellationToken cancellationToken)
    {
        string path = $"api/v1/conversations/{Escape(conversationId)}/messages";
        List<string> query = [];

        if (!string.IsNullOrWhiteSpace(cursor))
        {
            query.Add($"cursor={Escape(cursor)}");
        }

        if (limit is > 0)
        {
            query.Add($"limit={limit.Value}");
        }

        if (query.Count > 0)
        {
            path = $"{path}?{string.Join("&", query)}";
        }

        return SendAsync<MessagesResponse>(HttpMethod.Get, path, body: null, cancellationToken);
    }

    public Task<MessageResponse> SendMessageAsync(
        string conversationId,
        SendMessageRequest request,
        CancellationToken cancellationToken) =>
        SendAsync<MessageResponse>(
            HttpMethod.Post,
            $"api/v1/conversations/{Escape(conversationId)}/messages",
            request,
            cancellationToken,
            NewIdempotencyKey());

    public Task<MessagesResponse> MarkDeliveredAsync(
        string conversationId,
        MessageIdsRequest request,
        CancellationToken cancellationToken) =>
        SendAsync<MessagesResponse>(
            HttpMethod.Post,
            $"api/v1/conversations/{Escape(conversationId)}/delivered",
            request,
            cancellationToken);

    public Task<MessagesResponse> MarkReadAsync(
        string conversationId,
        MessageIdsRequest request,
        CancellationToken cancellationToken) =>
        SendAsync<MessagesResponse>(
            HttpMethod.Post,
            $"api/v1/conversations/{Escape(conversationId)}/read",
            request,
            cancellationToken);
}
