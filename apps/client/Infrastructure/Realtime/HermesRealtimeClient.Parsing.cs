using System.Text.Json;
using client.Application.Contracts;

namespace client.Infrastructure.Realtime;

public sealed partial class HermesRealtimeClient
{
    internal static string SerializeSignal(RealtimeOutboundSignal signal) =>
        JsonSerializer.Serialize(
            signal,
            RealtimeSignalJsonContext.Default.RealtimeOutboundSignal);

    internal static string SerializeChat(RealtimeOutboundChat chat) =>
        JsonSerializer.Serialize(
            chat,
            RealtimeSignalJsonContext.Default.RealtimeOutboundChat);

    internal static string SerializeTyping(RealtimeOutboundTyping typing) =>
        JsonSerializer.Serialize(
            typing,
            RealtimeSignalJsonContext.Default.RealtimeOutboundTyping);

    internal static RealtimeDomainEvent? ParseDomainEvent(string payload)
    {
        try
        {
            using JsonDocument document = JsonDocument.Parse(payload);
            JsonElement root = document.RootElement;

            if (ReadString(root, "type") != "domain.event" ||
                !root.TryGetProperty("event", out JsonElement domainEvent) ||
                ReadString(domainEvent, "type") is not string eventType)
            {
                return null;
            }

            string? conversationId = ReadString(domainEvent, "conversationId");
            string? senderId = null;
            string? callId = null;
            string? callerId = null;
            string? calleeId = null;
            string? sparkId = ReadString(domainEvent, "sparkId");

            if (domainEvent.TryGetProperty("message", out JsonElement message) &&
                message.ValueKind == JsonValueKind.Object)
            {
                senderId = ReadString(message, "senderId");
            }

            if (domainEvent.TryGetProperty("call", out JsonElement call) &&
                call.ValueKind == JsonValueKind.Object)
            {
                callId = ReadString(call, "id");
                callerId = ReadString(call, "callerId");
                calleeId = ReadString(call, "calleeId");
            }

            List<string> userIds = [];

            if (domainEvent.TryGetProperty("userIds", out JsonElement users) &&
                users.ValueKind == JsonValueKind.Array)
            {
                foreach (JsonElement user in users.EnumerateArray())
                {
                    string? userId = user.GetString();

                    if (!string.IsNullOrWhiteSpace(userId))
                    {
                        userIds.Add(userId);
                    }
                }
            }

            return new RealtimeDomainEvent(
                eventType,
                conversationId,
                senderId,
                userIds,
                ReadString(domainEvent, "removedBy"),
                ReadString(domainEvent, "reason"),
                callId,
                callerId,
                calleeId,
                sparkId);
        }
        catch (JsonException)
        {
            return null;
        }
    }

    internal static RealtimeSignalFrame? ParseSignalFrame(string payload)
    {
        try
        {
            using JsonDocument document = JsonDocument.Parse(payload);
            JsonElement root = document.RootElement;
            string? type = ReadString(root, "type");

            if (ReadInt32(root, "v") != 1 ||
                type is not ("webrtc.offer" or "webrtc.answer" or "webrtc.ice") ||
                ReadString(root, "fromUserId") is not string fromUserId ||
                ReadString(root, "targetType") is not string targetType ||
                ReadString(root, "targetId") is not string targetId)
            {
                return null;
            }

            return new RealtimeSignalFrame(
                type,
                fromUserId,
                targetType,
                targetId,
                ReadString(root, "sdp"),
                ReadString(root, "candidate"),
                ReadString(root, "sdpMid"),
                ReadInt32(root, "sdpMLineIndex"));
        }
        catch (JsonException)
        {
            return null;
        }
    }

    internal static RealtimeCallChatFrame? ParseCallChatFrame(string payload)
    {
        try
        {
            using JsonDocument document = JsonDocument.Parse(payload);
            JsonElement root = document.RootElement;

            if (ReadInt32(root, "v") != 1 ||
                ReadString(root, "type") != "call.chat" ||
                ReadString(root, "fromUserId") is not string fromUserId ||
                ReadString(root, "targetType") is not string targetType ||
                ReadString(root, "targetId") is not string targetId ||
                ReadString(root, "body") is not string body ||
                ReadString(root, "sentAt") is not string sentAt ||
                body.Length is < 1 or > 500)
            {
                return null;
            }

            return new RealtimeCallChatFrame(
                fromUserId,
                targetType,
                targetId,
                body,
                sentAt);
        }
        catch (JsonException)
        {
            return null;
        }
    }

    internal static RealtimeTypingFrame? ParseTypingFrame(string payload)
    {
        try
        {
            using JsonDocument document = JsonDocument.Parse(payload);
            JsonElement root = document.RootElement;

            if (ReadInt32(root, "v") != 1 ||
                ReadString(root, "type") != "chat.typing" ||
                ReadString(root, "conversationId") is not string conversationId ||
                ReadString(root, "fromUserId") is not string fromUserId ||
                ReadString(root, "sentAt") is not string sentAt)
            {
                return null;
            }

            return new RealtimeTypingFrame(conversationId, fromUserId, sentAt);
        }
        catch (JsonException)
        {
            return null;
        }
    }

    internal static RealtimeErrorFrame? ParseErrorFrame(string payload)
    {
        try
        {
            using JsonDocument document = JsonDocument.Parse(payload);
            JsonElement root = document.RootElement;

            if (ReadInt32(root, "v") != 1 ||
                ReadString(root, "type") != "error" ||
                ReadString(root, "code") is not string code ||
                ReadString(root, "message") is not string message)
            {
                return null;
            }

            return new RealtimeErrorFrame(code, message);
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private static string? ReadString(JsonElement element, string propertyName)
    {
        return element.TryGetProperty(propertyName, out JsonElement value) &&
            value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;
    }

    private static int? ReadInt32(JsonElement element, string propertyName)
    {
        return element.TryGetProperty(propertyName, out JsonElement value) &&
            value.ValueKind == JsonValueKind.Number &&
            value.TryGetInt32(out int result)
            ? result
            : null;
    }
}
