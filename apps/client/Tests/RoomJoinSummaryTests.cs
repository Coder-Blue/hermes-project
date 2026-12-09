using client.Main.Views.Rooms;

using Xunit;

namespace client.Tests;

public sealed class RoomJoinSummaryTests
{
    [Fact]
    public void SingleModeSummarizesTheSelectedDevices()
    {
        string summary = RoomJoinSummary.Format(
            RoomsMatchMode.Single,
            participantCount: null,
            datePreference: null,
            camera: "Webcam tích hợp",
            microphone: "Micro tai nghe",
            speaker: "Tai nghe");

        Assert.Contains("Ghép đơn", summary);
        Assert.DoesNotContain("Tìm kiếm", summary);
        Assert.Contains("Webcam tích hợp", summary);
        Assert.Contains("Micro tai nghe", summary);
        Assert.Contains("Tai nghe", summary);
    }

    [Fact]
    public void GroupModeIncludesTheParticipantCount()
    {
        string summary = RoomJoinSummary.Format(
            RoomsMatchMode.Group,
            participantCount: "5 người",
            datePreference: null,
            camera: "Camera mặc định",
            microphone: "Micro mặc định",
            speaker: "Loa mặc định");

        Assert.Contains("Ghép nhiều (5 người)", summary);
    }

    [Fact]
    public void DateModeIncludesTheChosenPreference()
    {
        string summary = RoomJoinSummary.Format(
            RoomsMatchMode.Date,
            participantCount: null,
            datePreference: "Nữ",
            camera: "Camera mặc định",
            microphone: "Micro mặc định",
            speaker: "Loa mặc định");

        Assert.Contains("Chế độ hẹn hò", summary);
        Assert.Contains("Tìm kiếm: Nữ", summary);
    }

    [Theory]
    [InlineData(0, 0)]
    [InlineData(1, 1)]
    [InlineData(2, 2)]
    [InlineData(-1, 0)]
    public void FromIndexFallsBackToSingle(int index, int expectedMode)
    {
        Assert.Equal(expectedMode, (int)RoomJoinSummary.FromIndex(index));
    }
}
