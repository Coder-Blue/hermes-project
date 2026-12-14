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

[JsonSourceGenerationOptions(
    PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase,
    DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull)]
[JsonSerializable(typeof(RealtimeOutboundSignal))]
internal sealed partial class RealtimeSignalJsonContext : JsonSerializerContext
{
}
