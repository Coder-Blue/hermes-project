using client.Application.Contracts;
using client.Main.Views.Rooms;
using client.Tests.Helpers;
using Xunit;

namespace client.Tests;

[Collection("WinForms")]
public sealed class MediaLifecycleTests
{
    [Fact]
    public void ClosingAMatchedSparkEndsTheSession()
    {
        StaTestRunner.RunAsync(async () =>
        {
            var session = new SparkSessionDto(
                "spark-1",
                "u1",
                "u2",
                false,
                "matched",
                "2026-01-01T00:00:00.000Z",
                null);
            var (api, proxy) = FakeHermesApi.CreateTracked(
                new Dictionary<string, object?>
                {
                    ["EndSparkAsync"] = Task.FromResult(new SparkSessionResponse(session)),
                });

            using var dialog = new SparkSessionDialog(api, dateMode: false, session);
            dialog.Show();
            System.Windows.Forms.Application.DoEvents();
            await Task.Delay(50);
            dialog.Close();

            Assert.Contains("EndSparkAsync", proxy.Calls);
        });
    }

    [Fact]
    public void RequestingFriendEndsActiveSparkBeforeSendingDecision()
    {
        StaTestRunner.RunAsync(async () =>
        {
            var session = new SparkSessionDto(
                "spark-1",
                "u1",
                "u2",
                false,
                "matched",
                "2026-01-01T00:00:00.000Z",
                null);
            var ended = session with
            {
                State = "ended",
                EndedAt = "2026-01-01T00:00:10.000Z",
            };
            var (api, proxy) = FakeHermesApi.CreateTracked(
                new Dictionary<string, object?>
                {
                    ["EndSparkAsync"] = Task.FromResult(new SparkSessionResponse(ended)),
                    ["SubmitDecisionAsync"] = Task.FromResult(
                        new DecisionResponse(
                            new DecisionReceiptDto(
                                session.Id,
                                "accept",
                                "2026-01-01T00:00:10.000Z"))),
                });

            using var dialog = new SparkSessionDialog(api, dateMode: false, session);
            bool sessionEnded = false;
            dialog.SessionEnded += (_, _) => sessionEnded = true;
            dialog.Show();
            System.Windows.Forms.Application.DoEvents();

            bool sent = await dialog.RequestFriendAsync();

            Assert.True(sent);
            Assert.True(sessionEnded);
            int endIndex = proxy.Calls.IndexOf("EndSparkAsync");
            int decisionIndex = proxy.Calls.IndexOf("SubmitDecisionAsync");

            Assert.True(endIndex >= 0, "EndSparkAsync was not called.");
            Assert.True(decisionIndex > endIndex, "Decision must follow the end call.");
        });
    }

    [Fact]
    public void ClosingASearchingSparkLeavesTheQueue()
    {
        StaTestRunner.RunAsync(async () =>
        {
            var (api, proxy) = FakeHermesApi.CreateTracked(
                new Dictionary<string, object?>
                {
                    ["GetSparkStatusAsync"] = Task.FromResult(
                        new SparkStatusResponse(
                            null,
                            new QueueEntryDto("u1", "2026-01-01T00:00:00.000Z", false),
                            null)),
                    ["LeaveQueueAsync"] = Task.FromResult(new LeftQueueResponse(true)),
                });

            using var dialog = new SparkSessionDialog(api, dateMode: false);
            dialog.Show();
            System.Windows.Forms.Application.DoEvents();
            await Task.Delay(50);
            dialog.Close();

            Assert.Contains("LeaveQueueAsync", proxy.Calls);
        });
    }
}
