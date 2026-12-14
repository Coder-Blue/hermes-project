using client.Main.Media;
using Xunit;

namespace client.Tests;

public sealed class MediaBridgeProtocolTests
{
    [Fact]
    public void ParsesAReadyMessage()
    {
        MediaBridgeEvent? message = MediaBridgeProtocol.Parse("""{ "v": 1, "type": "ready" }""");

        Assert.IsType<MediaBridgeReady>(message);
    }

    [Fact]
    public void ParsesAnSdpMessage()
    {
        MediaBridgeEvent? message = MediaBridgeProtocol.Parse(
            """{ "v": 1, "type": "sdp", "sdpType": "offer", "sdp": "v=0" }""");

        MediaBridgeSdp sdp = Assert.IsType<MediaBridgeSdp>(message);
        Assert.Equal("offer", sdp.SdpType);
        Assert.Equal("v=0", sdp.Sdp);
    }

    [Fact]
    public void ParsesAnIceMessageWithAnOptionalLineIndex()
    {
        MediaBridgeEvent? message = MediaBridgeProtocol.Parse(
            """
            {
              "v": 1,
              "type": "ice",
              "candidate": "candidate:1",
              "sdpMid": "0",
              "sdpMLineIndex": 0
            }
            """);

        MediaBridgeIce ice = Assert.IsType<MediaBridgeIce>(message);
        Assert.Equal("candidate:1", ice.Candidate);
        Assert.Equal(0, ice.SdpMLineIndex);
    }

    [Fact]
    public void ParsesBlockAndReportRequests()
    {
        Assert.IsType<MediaBridgeBlockRequest>(
            MediaBridgeProtocol.Parse("""{ "v": 1, "type": "block" }"""));
        Assert.IsType<MediaBridgeReportRequest>(
            MediaBridgeProtocol.Parse("""{ "v": 1, "type": "report" }"""));
        Assert.IsType<MediaBridgeFriendRequest>(
            MediaBridgeProtocol.Parse("""{ "v": 1, "type": "friend" }"""));

        MediaBridgeChatSend? chat = Assert.IsType<MediaBridgeChatSend>(
            MediaBridgeProtocol.Parse(
                """{ "v": 1, "type": "chat-send", "body": "  Xin chào  " }"""));
        Assert.Equal("Xin chào", chat.Body);
        Assert.Null(MediaBridgeProtocol.Parse("""{ "v": 1, "type": "chat-send", "body": " " }"""));
        Assert.Null(
            MediaBridgeProtocol.Parse(
                $$"""{ "v": 1, "type": "chat-send", "body": "{{new string('a', 501)}}" }"""));
    }

    [Fact]
    public void ParsesQualityMetricsAndLevels()
    {
        MediaBridgeEvent? metrics = MediaBridgeProtocol.Parse(
            """
            {
              "v": 1,
              "type": "quality-metrics",
              "lossRatio": 0.05,
              "rttMs": 180,
              "jitterMs": 25
            }
            """);
        MediaBridgeEvent? level = MediaBridgeProtocol.Parse(
            """{ "v": 1, "type": "quality-level", "level": "poor" }""");

        MediaBridgeQualityMetrics sample = Assert.IsType<MediaBridgeQualityMetrics>(metrics);
        MediaBridgeQualityLevel quality = Assert.IsType<MediaBridgeQualityLevel>(level);
        Assert.Equal(0.05, sample.LossRatio);
        Assert.Equal(180, sample.RttMs);
        Assert.Equal(25, sample.JitterMs);
        Assert.Equal(MediaQualityLevel.Poor, quality.Level);
    }

    [Fact]
    public void RejectsOutOfRangeQualitySamplesAndUnknownLevels()
    {
        Assert.Null(
            MediaBridgeProtocol.Parse(
                """
                {
                  "v": 1,
                  "type": "quality-metrics",
                  "lossRatio": 1.5,
                  "rttMs": 180,
                  "jitterMs": 25
                }
                """));
        Assert.Null(
            MediaBridgeProtocol.Parse(
                """
                {
                  "v": 1,
                  "type": "quality-metrics",
                  "lossRatio": 0.1,
                  "rttMs": -1,
                  "jitterMs": 25
                }
                """));
        Assert.Null(
            MediaBridgeProtocol.Parse(
                """{ "v": 1, "type": "quality-level", "level": "terrible" }"""));
    }

    [Fact]
    public void RejectsUnknownVersionsAndMalformedMessages()
    {
        Assert.Null(MediaBridgeProtocol.Parse("not-json"));
        Assert.Null(MediaBridgeProtocol.Parse("""{ "v": 2, "type": "ready" }"""));
        Assert.Null(MediaBridgeProtocol.Parse("""{ "type": "ready" }"""));
        Assert.Null(MediaBridgeProtocol.Parse("""{ "v": 1, "type": "sdp", "sdp": "v=0" }"""));
        Assert.Null(
            MediaBridgeProtocol.Parse(
                """{ "v": 1, "type": "sdp", "sdpType": "pranswer", "sdp": "v=0" }"""));
        Assert.Null(MediaBridgeProtocol.Parse("""{ "v": 1, "type": "ice", "candidate": 5 }"""));
    }
}
