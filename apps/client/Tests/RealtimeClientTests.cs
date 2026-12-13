using client.Application.Contracts;
using client.Infrastructure.Realtime;
using Xunit;

namespace client.Tests;

public sealed class RealtimeClientTests
{
    [Theory]
    [InlineData("http://localhost:3000/", "ws://localhost:3000/api/v1/realtime/ws")]
    [InlineData("https://api.hermes.example/", "wss://api.hermes.example/api/v1/realtime/ws")]
    public void BuildsTheWebSocketHandshakeUri(string apiUrl, string expected)
    {
        Uri uri = HermesRealtimeClient.BuildWebSocketUri(new Uri(apiUrl));

        Assert.Equal(expected, uri.ToString());
    }

    [Fact]
    public void ParsesAChatDomainEvent()
    {
        const string payload = """
            {
              "v": 1,
              "type": "domain.event",
              "event": {
                "type": "chat.message.sent",
                "conversationId": "conv_u1:u2",
                "message": {
                  "id": "m-1",
                  "conversationId": "conv_u1:u2",
                  "senderId": "u2",
                  "body": "private text",
                  "sentAt": "2026-01-01T00:00:00.000Z",
                  "deliveredAt": null,
                  "readAt": null
                },
                "recipientId": "u1",
                "occurredAt": "2026-01-01T00:00:00.000Z"
              }
            }
            """;

        RealtimeDomainEvent? domainEvent = HermesRealtimeClient.ParseDomainEvent(payload);

        Assert.NotNull(domainEvent);
        Assert.Equal("chat.message.sent", domainEvent.Type);
        Assert.Equal("conv_u1:u2", domainEvent.ConversationId);
        Assert.Equal("u2", domainEvent.SenderId);
    }

    [Fact]
    public void ParsesAFriendRemovalEvent()
    {
        const string payload = """
            {
              "v": 1,
              "type": "domain.event",
              "event": {
                "type": "friend.removed",
                "friendshipId": "u1:u2",
                "userIds": ["u1", "u2"],
                "removedBy": "u1",
                "reason": "blocked",
                "occurredAt": "2026-01-01T00:00:00.000Z"
              }
            }
            """;

        RealtimeDomainEvent? domainEvent = HermesRealtimeClient.ParseDomainEvent(payload);

        Assert.NotNull(domainEvent);
        Assert.Equal("friend.removed", domainEvent.Type);
        Assert.Equal(["u1", "u2"], domainEvent.UserIds);
        Assert.Equal("blocked", domainEvent.Reason);
    }

    [Fact]
    public void IgnoresMalformedFramesAndNonDomainFrames()
    {
        Assert.Null(HermesRealtimeClient.ParseDomainEvent("not-json"));
        Assert.Null(
            HermesRealtimeClient.ParseDomainEvent("""{ "v": 1, "type": "pong" }"""));
        Assert.Null(
            HermesRealtimeClient.ParseDomainEvent(
                """{ "v": 1, "type": "domain.event", "event": {} }"""));
    }
}
