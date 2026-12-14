using System.Text.Json;

namespace client.Main.Media;

internal abstract record MediaBridgeEvent;

internal sealed record MediaBridgeReady : MediaBridgeEvent;

internal sealed record MediaBridgeSdp(string SdpType, string Sdp) : MediaBridgeEvent;

internal sealed record MediaBridgeIce(string Candidate, string? SdpMid, int? SdpMLineIndex)
    : MediaBridgeEvent;

internal sealed record MediaBridgeState(bool MicEnabled, bool CameraEnabled) : MediaBridgeEvent;

internal sealed record MediaBridgeQualityMetrics(
    double LossRatio,
    double RttMs,
    double JitterMs) : MediaBridgeEvent;

internal sealed record MediaBridgeQualityLevel(MediaQualityLevel Level) : MediaBridgeEvent;

internal sealed record MediaBridgeBlockRequest : MediaBridgeEvent;

internal sealed record MediaBridgeReportRequest : MediaBridgeEvent;

internal sealed record MediaBridgeFriendRequest : MediaBridgeEvent;

internal sealed record MediaBridgeChatSend(string Body) : MediaBridgeEvent;

internal sealed record MediaBridgeEnded : MediaBridgeEvent;

internal sealed record MediaBridgeError(string Message) : MediaBridgeEvent;

internal static class MediaBridgeProtocol
{
    internal static MediaBridgeEvent? Parse(string json)
    {
        try
        {
            using JsonDocument document = JsonDocument.Parse(json);
            JsonElement root = document.RootElement;

            if (!root.TryGetProperty("v", out JsonElement version) ||
                version.ValueKind != JsonValueKind.Number ||
                !version.TryGetInt32(out int protocolVersion) ||
                protocolVersion != 1 ||
                ReadString(root, "type") is not string type)
            {
                return null;
            }

            return type switch
            {
                "ready" => new MediaBridgeReady(),
                "sdp" => ParseSdp(root),
                "ice" => ParseIce(root),
                "state" => ParseState(root),
                "quality-metrics" => ParseQualityMetrics(root),
                "quality-level" => ParseQualityLevel(root),
                "block" => new MediaBridgeBlockRequest(),
                "report" => new MediaBridgeReportRequest(),
                "friend" => new MediaBridgeFriendRequest(),
                "chat-send" => ParseChatSend(root),
                "ended" => new MediaBridgeEnded(),
                "error" => new MediaBridgeError(
                    ReadString(root, "message") ?? "Lỗi cuộc gọi."),
                _ => null,
            };
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private static MediaBridgeEvent? ParseSdp(JsonElement root)
    {
        string? sdpType = ReadString(root, "sdpType");
        string? sdp = ReadString(root, "sdp");

        return sdpType is "offer" or "answer" && sdp is not null && sdp.Length <= 16_384
            ? new MediaBridgeSdp(sdpType, sdp)
            : null;
    }

    private static MediaBridgeEvent? ParseIce(JsonElement root)
    {
        string? candidate = ReadString(root, "candidate");
        string? sdpMid = ReadString(root, "sdpMid");

        return candidate is not null &&
            candidate.Length <= 2_048 &&
            (sdpMid is null || sdpMid.Length <= 64)
            ? new MediaBridgeIce(candidate, sdpMid, ReadInt32(root, "sdpMLineIndex"))
            : null;
    }

    private static MediaBridgeEvent? ParseState(JsonElement root)
    {
        if (!root.TryGetProperty("micEnabled", out JsonElement mic) ||
            mic.ValueKind is not (JsonValueKind.True or JsonValueKind.False) ||
            !root.TryGetProperty("cameraEnabled", out JsonElement camera) ||
            camera.ValueKind is not (JsonValueKind.True or JsonValueKind.False))
        {
            return null;
        }

        return new MediaBridgeState(mic.GetBoolean(), camera.GetBoolean());
    }

    private static MediaBridgeEvent? ParseQualityMetrics(JsonElement root)
    {
        double? lossRatio = ReadDouble(root, "lossRatio");
        double? rttMs = ReadDouble(root, "rttMs");
        double? jitterMs = ReadDouble(root, "jitterMs");

        return lossRatio is >= 0 and <= 1 &&
            rttMs is >= 0 and <= 60_000 &&
            jitterMs is >= 0 and <= 60_000
            ? new MediaBridgeQualityMetrics(lossRatio.Value, rttMs.Value, jitterMs.Value)
            : null;
    }

    private static MediaBridgeEvent? ParseChatSend(JsonElement root)
    {
        string? body = ReadString(root, "body");
        string? trimmed = body?.Trim();

        return trimmed is not null && trimmed.Length is >= 1 and <= 500
            ? new MediaBridgeChatSend(trimmed)
            : null;
    }

    private static MediaBridgeEvent? ParseQualityLevel(JsonElement root) =>
        ReadString(root, "level") switch
        {
            "excellent" or "good" => new MediaBridgeQualityLevel(MediaQualityLevel.Good),
            "fair" => new MediaBridgeQualityLevel(MediaQualityLevel.Fair),
            "poor" => new MediaBridgeQualityLevel(MediaQualityLevel.Poor),
            "unknown" => new MediaBridgeQualityLevel(MediaQualityLevel.Unknown),
            _ => null,
        };

    private static string? ReadString(JsonElement element, string propertyName) =>
        element.TryGetProperty(propertyName, out JsonElement value) &&
        value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;

    private static int? ReadInt32(JsonElement element, string propertyName) =>
        element.TryGetProperty(propertyName, out JsonElement value) &&
        value.ValueKind == JsonValueKind.Number &&
        value.TryGetInt32(out int result)
            ? result
            : null;

    private static double? ReadDouble(JsonElement element, string propertyName) =>
        element.TryGetProperty(propertyName, out JsonElement value) &&
        value.ValueKind == JsonValueKind.Number &&
        value.TryGetDouble(out double result) &&
        double.IsFinite(result)
            ? result
            : null;
}
