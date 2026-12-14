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
