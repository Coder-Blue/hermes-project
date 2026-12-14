using System.Text.Json.Serialization;

namespace client.Infrastructure.Realtime;

internal sealed record RealtimeOutboundSignal(
    int V,
    string Type,
    string TargetType,
    string TargetId,
    string ToUserId,
    string? Sdp,
    string? Candidate,
    string? SdpMid,
    int? SdpMLineIndex);

internal sealed record RealtimeOutboundChat(
    int V,
    string Type,
    string TargetType,
    string TargetId,
    string? ToUserId,
    string Body);

internal sealed record RealtimeOutboundTyping(int V, string Type, string ConversationId);

[JsonSourceGenerationOptions(
    PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase,
    DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull)]
[JsonSerializable(typeof(RealtimeOutboundSignal))]
[JsonSerializable(typeof(RealtimeOutboundChat))]
[JsonSerializable(typeof(RealtimeOutboundTyping))]
internal sealed partial class RealtimeSignalJsonContext : JsonSerializerContext
{
}
