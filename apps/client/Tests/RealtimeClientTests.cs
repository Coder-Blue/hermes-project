using System.Text.Json;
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
    public void ParsesACallInviteDomainEvent()
    {
        const string payload = """
            {
              "v": 1,
              "type": "domain.event",
              "event": {
                "type": "call.invited",
                "call": {
                  "id": "call-1",
                  "callerId": "u2",
                  "calleeId": "u1",
                  "state": "ringing",
                  "createdAt": "2026-01-01T00:00:00.000Z",
                  "ringExpiresAt": "2026-01-01T00:00:30.000Z"
                },
                "recipientIds": ["u1", "u2"],
                "occurredAt": "2026-01-01T00:00:00.000Z"
              }
            }
            """;

        RealtimeDomainEvent? domainEvent = HermesRealtimeClient.ParseDomainEvent(payload);

        Assert.NotNull(domainEvent);
        Assert.Equal("call.invited", domainEvent.Type);
        Assert.Equal("call-1", domainEvent.CallId);
        Assert.Equal("u2", domainEvent.CallerId);
        Assert.Equal("u1", domainEvent.CalleeId);
    }

    [Fact]
    public void ParsesAWebRtcOfferFrame()
    {
        const string payload = """
            {
              "v": 1,
              "type": "webrtc.offer",
              "fromUserId": "u2",
              "targetType": "call",
              "targetId": "call-1",
              "sdp": "v=0",
              "sentAt": "2026-01-01T00:00:00.000Z"
            }
            """;

        RealtimeSignalFrame? frame = HermesRealtimeClient.ParseSignalFrame(payload);

        Assert.NotNull(frame);
        Assert.Equal("webrtc.offer", frame.Type);
        Assert.Equal("u2", frame.FromUserId);
        Assert.Equal("call", frame.TargetType);
        Assert.Equal("call-1", frame.TargetId);
        Assert.Equal("v=0", frame.Sdp);
    }

    [Fact]
    public void ParsesAWebRtcIceFrame()
    {
        const string payload = """
            {
              "v": 1,
              "type": "webrtc.ice",
              "fromUserId": "u2",
              "targetType": "spark",
              "targetId": "spark-1",
              "candidate": "candidate:1",
              "sdpMid": "0",
              "sdpMLineIndex": 0,
              "sentAt": "2026-01-01T00:00:00.000Z"
            }
            """;

        RealtimeSignalFrame? frame = HermesRealtimeClient.ParseSignalFrame(payload);

        Assert.NotNull(frame);
        Assert.Equal("webrtc.ice", frame.Type);
        Assert.Equal("candidate:1", frame.Candidate);
        Assert.Equal("0", frame.SdpMid);
        Assert.Equal(0, frame.SdpMLineIndex);
    }

    [Fact]
    public void IgnoresFramesThatAreNotWebRtcSignals()
    {
        Assert.Null(HermesRealtimeClient.ParseSignalFrame("not-json"));
        Assert.Null(
            HermesRealtimeClient.ParseSignalFrame("""{ "v": 1, "type": "pong" }"""));
        Assert.Null(
            HermesRealtimeClient.ParseSignalFrame(
                """
                {
                  "v": 1,
                  "type": "webrtc.offer",
                  "fromUserId": "u2",
                  "targetType": "call"
                }
                """));
    }

    [Fact]
    public void SerializesAnOutboundSignalWithTheServerFieldNames()
    {
        string json = HermesRealtimeClient.SerializeSignal(
            new RealtimeOutboundSignal(
                1,
                "webrtc.offer",
                "call",
                "call-1",
                "u2",
                "v=0",
                null,
                null,
                null));

        using JsonDocument document = JsonDocument.Parse(json);
        JsonElement root = document.RootElement;

        Assert.Equal(1, root.GetProperty("v").GetInt32());
        Assert.Equal("webrtc.offer", root.GetProperty("type").GetString());
        Assert.Equal("call", root.GetProperty("targetType").GetString());
        Assert.Equal("call-1", root.GetProperty("targetId").GetString());
        Assert.Equal("u2", root.GetProperty("toUserId").GetString());
        Assert.Equal("v=0", root.GetProperty("sdp").GetString());
        Assert.False(root.TryGetProperty("candidate", out _));
    }

    [Fact]
    public void SerializesAnOutboundIceCandidateWithTheServerFieldNames()
    {
        string json = HermesRealtimeClient.SerializeSignal(
            new RealtimeOutboundSignal(
                1,
                "webrtc.ice",
                "spark",
                "spark-1",
                "u2",
                null,
                "candidate:1",
                "0",
                0));

        using JsonDocument document = JsonDocument.Parse(json);
        JsonElement root = document.RootElement;

        Assert.Equal("webrtc.ice", root.GetProperty("type").GetString());
        Assert.Equal("candidate:1", root.GetProperty("candidate").GetString());
        Assert.Equal("0", root.GetProperty("sdpMid").GetString());
        Assert.Equal(0, root.GetProperty("sdpMLineIndex").GetInt32());
        Assert.False(root.TryGetProperty("sdp", out _));
    }

    [Fact]
    public void ParsesASparkEndedDomainEvent()
    {
        const string payload = """
            {
              "v": 1,
              "type": "domain.event",
              "event": {
                "type": "spark.ended",
                "sparkId": "spark-1",
                "recipientIds": ["u1", "u2"],
                "occurredAt": "2026-01-01T00:00:00.000Z"
              }
            }
            """;

        RealtimeDomainEvent? domainEvent = HermesRealtimeClient.ParseDomainEvent(payload);

        Assert.NotNull(domainEvent);
        Assert.Equal("spark.ended", domainEvent.Type);
        Assert.Equal("spark-1", domainEvent.SparkId);
        Assert.Null(domainEvent.Reason);
    }

    [Fact]
    public void ParsesAndSerializesCallChatFrames()
    {
        const string payload = """
            {
              "v": 1,
              "type": "call.chat",
              "fromUserId": "u2",
              "targetType": "spark",
              "targetId": "spark-1",
              "body": "Xin chào",
              "sentAt": "2026-01-01T00:00:00.000Z"
            }
            """;

        RealtimeCallChatFrame? frame = HermesRealtimeClient.ParseCallChatFrame(payload);

        Assert.NotNull(frame);
        Assert.Equal("u2", frame.FromUserId);
        Assert.Equal("spark", frame.TargetType);
        Assert.Equal("spark-1", frame.TargetId);
        Assert.Equal("Xin chào", frame.Body);

        string json = HermesRealtimeClient.SerializeChat(
            new RealtimeOutboundChat(1, "call.chat", "room", "room-1", null, "Cả nhóm"));

        using JsonDocument document = JsonDocument.Parse(json);
        JsonElement root = document.RootElement;

        Assert.Equal("call.chat", root.GetProperty("type").GetString());
        Assert.Equal("room", root.GetProperty("targetType").GetString());
        Assert.Equal("Cả nhóm", root.GetProperty("body").GetString());
        Assert.False(root.TryGetProperty("toUserId", out _));
    }

    [Fact]
    public void ParsesAndSerializesChatTypingFrames()
    {
        const string payload = """
            {
              "v": 1,
              "type": "chat.typing",
              "conversationId": "conv-1",
              "fromUserId": "u2",
              "sentAt": "2026-01-01T00:00:00.000Z"
            }
            """;

        RealtimeTypingFrame? frame = HermesRealtimeClient.ParseTypingFrame(payload);

        Assert.NotNull(frame);
        Assert.Equal("conv-1", frame.ConversationId);
        Assert.Equal("u2", frame.FromUserId);

        string json = HermesRealtimeClient.SerializeTyping(
            new RealtimeOutboundTyping(1, "chat.typing", "conv-1"));

        using JsonDocument document = JsonDocument.Parse(json);
        JsonElement root = document.RootElement;

        Assert.Equal("chat.typing", root.GetProperty("type").GetString());
        Assert.Equal("conv-1", root.GetProperty("conversationId").GetString());
        Assert.False(root.TryGetProperty("extra", out _));
    }

    [Fact]
    public void ParsesARealtimeErrorFrame()
    {
        RealtimeErrorFrame? error = HermesRealtimeClient.ParseErrorFrame(
            """
            {
              "v": 1,
              "type": "error",
              "code": "SPARK_NOT_ACTIVE",
              "message": "Phiên ghép cặp đã kết thúc."
            }
            """);

        Assert.NotNull(error);
        Assert.Equal("SPARK_NOT_ACTIVE", error.Code);
        Assert.Equal("Phiên ghép cặp đã kết thúc.", error.Message);
    }

    [Fact]
    public void IgnoresSignalFramesWithAnUnknownProtocolVersion()
    {
        Assert.Null(
            HermesRealtimeClient.ParseSignalFrame(
                """
                {
                  "v": 2,
                  "type": "webrtc.offer",
                  "fromUserId": "u2",
                  "targetType": "call",
                  "targetId": "call-1",
                  "sdp": "v=0"
                }
                """));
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
