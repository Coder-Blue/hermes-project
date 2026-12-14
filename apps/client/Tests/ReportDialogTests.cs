using client.Components.Dialogs;
using Xunit;

namespace client.Tests;

public sealed class ReportDialogTests
{
    [Fact]
    public void OffersEveryServerReportCategoryIncludingUnderageConcern()
    {
        string[] codes = ReportDialog.Options.Select(option => option.Code).ToArray();

        Assert.Equal(
            [
                "harassment",
                "hate_speech",
                "sexual_content",
                "spam",
                "underage_concern",
                "other",
            ],
            codes);
    }
}
