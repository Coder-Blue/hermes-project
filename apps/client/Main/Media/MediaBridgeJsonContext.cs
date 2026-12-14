using System.Text.Json.Serialization;
using client.Application.Contracts;

namespace client.Main.Media;

internal sealed record MediaStartPeerMessage(
    int V,
    string Type,
    IReadOnlyList<IceServerDto> IceServers,
    string Role,
    string TargetType,
    string TargetId,
    string ToUserId);

internal sealed record MediaStartLiveKitMessage(int V, string Type, string Url, string Token);

internal sealed record MediaRemoteSdpMessage(int V, string Type, string SdpType, string Sdp);

internal sealed record MediaRemoteIceMessage(
    int V,
    string Type,
    string Candidate,
    string? SdpMid,
    int? SdpMLineIndex);

internal sealed record MediaSimpleMessage(int V, string Type);

internal sealed record MediaToggleMessage(int V, string Type, bool? Muted, bool? Enabled);

internal sealed record MediaQualityMessage(int V, string Type, string Level, bool Downgrade);

internal sealed record MediaChatMessage(int V, string Type, string FromUserId, string Body, string SentAt);

[JsonSourceGenerationOptions(
    PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase,
    DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull)]
[JsonSerializable(typeof(MediaStartPeerMessage))]
[JsonSerializable(typeof(MediaStartLiveKitMessage))]
[JsonSerializable(typeof(MediaRemoteSdpMessage))]
[JsonSerializable(typeof(MediaRemoteIceMessage))]
[JsonSerializable(typeof(MediaSimpleMessage))]
[JsonSerializable(typeof(MediaToggleMessage))]
[JsonSerializable(typeof(MediaQualityMessage))]
[JsonSerializable(typeof(MediaChatMessage))]
internal sealed partial class MediaBridgeJsonContext : JsonSerializerContext
{
}
