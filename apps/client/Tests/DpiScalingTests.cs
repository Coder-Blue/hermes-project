using System.Reflection;
using client.Application.Ports;
using client.Auth.AgeVerification;
using client.Components.Buttons;
using client.Components.Layouts;
using client.Main;
using client.Main.Media;
using client.Main.Views.Rooms;
using client.Tests.Helpers;
using Xunit;

namespace client.Tests;

[Collection("WinForms")]
public sealed class DpiScalingTests
{
    private class NullProxy : DispatchProxy
    {
        protected override object? Invoke(MethodInfo? targetMethod, object?[]? args) => null;
    }

    private static int Scaled(int logical, Control control) =>
        (int)Math.Round(logical * control.DeviceDpi / 96d);

    private static void AssertLogicalClientSize(Form form, int logicalWidth, int logicalHeight)
    {
        Assert.Equal(AutoScaleMode.Dpi, form.AutoScaleMode);
        Assert.InRange(
            form.ClientSize.Width,
            Scaled(logicalWidth, form) - 2,
            Scaled(logicalWidth, form) + 2);
        Assert.InRange(
            form.ClientSize.Height,
            Scaled(logicalHeight, form) - 2,
            Scaled(logicalHeight, form) + 2);
    }

    private static T FindFirst<T>(Control root)
        where T : Control
    {
        foreach (Control child in root.Controls)
        {
            if (child is T match)
            {
                return match;
            }

            T? nested = TryFindFirst<T>(child);

            if (nested is not null)
            {
                return nested;
            }
        }

        throw new InvalidOperationException($"No {typeof(T).Name} found.");
    }

    private static T? TryFindFirst<T>(Control root)
        where T : Control
    {
        foreach (Control child in root.Controls)
        {
            if (child is T match)
            {
                return match;
            }

            T? nested = TryFindFirst<T>(child);

            if (nested is not null)
            {
                return nested;
            }
        }

        return null;
    }

    [Fact]
    public void SparkSessionDialogScalesItsLayoutOnHighDpiDisplays()
    {
        StaTestRunner.Run(() =>
        {
            var api = FakeHermesApi.Create(new Dictionary<string, object?>());
            using var dialog = new SparkSessionDialog(api, dateMode: false);

            AssertLogicalClientSize(dialog, 520, 340);
            TableLayoutPanel card = FindFirst<TableLayoutPanel>(dialog);
            Assert.InRange(card.Padding.Left, Scaled(32, dialog) - 2, Scaled(32, dialog) + 2);
            AppButton primary = FindFirst<AppButton>(dialog);
            Assert.InRange(primary.Width, Scaled(180, dialog) - 4, Scaled(180, dialog) + 4);
            Assert.InRange(primary.Height, Scaled(44, dialog) - 4, Scaled(44, dialog) + 4);

            Label title = FindFirst<Label>(dialog);
            Assert.Contains("Be Vietnam Pro", title.Font.Name, StringComparison.OrdinalIgnoreCase);
            Assert.True(title.Font.Size >= 20);
            Assert.Equal(Color.White, title.BackColor);
        });
    }

    [Fact]
    public void AgeVerificationFormScalesItsLayoutOnHighDpiDisplays()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new AgeVerificationForm(new TestSessionService());

            AssertLogicalClientSize(form, 520, 470);
            TableLayoutPanel card = FindFirst<TableLayoutPanel>(form);
            Assert.InRange(card.Padding.Left, Scaled(32, form) - 2, Scaled(32, form) + 2);

            Label title = FindFirst<Label>(form);
            Assert.Contains("Be Vietnam Pro", title.Font.Name, StringComparison.OrdinalIgnoreCase);
            Assert.True(title.Font.Size >= 20);
            Assert.Equal(Color.White, title.BackColor);
        });
    }

    [Fact]
    public void MediaFormScalesItsClientAreaOnHighDpiDisplays()
    {
        StaTestRunner.Run(() =>
        {
            var api = DispatchProxy.Create<IHermesApi, NullProxy>();
            var realtime = DispatchProxy.Create<IRealtimeClient, NullProxy>();
            var request = new MediaSessionRequest(
                MediaSessionMode.Peer,
                "spark",
                "spark-1",
                "u2",
                "offerer",
                null,
                null,
                null);
            using var form = new MediaForm(api, realtime, request);

            AssertLogicalClientSize(form, 1000, 720);
            Assert.InRange(form.MinimumSize.Width, Scaled(760, form) - 4, Scaled(760, form) + 4);
            Assert.InRange(form.MinimumSize.Height, Scaled(560, form) - 4, Scaled(560, form) + 4);
        });
    }

    [Fact]
    public void ManualDialogHelperScalesLogicalClientSize()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new Form();
            ControlLayout.SetLogicalClientSize(form, 380, 176);

            Assert.InRange(
                form.ClientSize.Width,
                Scaled(380, form) - 2,
                Scaled(380, form) + 2);
            Assert.InRange(
                form.ClientSize.Height,
                Scaled(176, form) - 2,
                Scaled(176, form) + 2);
        });
    }

    [Theory]
    [InlineData("client.Main.Views.Chats.ChatDialogs", 380, 176)]
    [InlineData("client.Main.Views.Friends.FriendDialogs", 380, 176)]
    public void ProgrammaticPlainDialogsStartAtTheirScaledLogicalSize(
        string typeName,
        int logicalWidth,
        int logicalHeight)
    {
        StaTestRunner.Run(() =>
        {
            Type dialogFactory = typeof(MainForm).Assembly.GetType(typeName, throwOnError: true)!;
            MethodInfo createDialog = dialogFactory.GetMethod(
                "CreateDialog",
                BindingFlags.Static | BindingFlags.NonPublic)!;
            using var dialog = (Form)createDialog.Invoke(
                null,
                ["Kiểm tra DPI", logicalWidth, logicalHeight])!;

            Assert.InRange(
                dialog.ClientSize.Width,
                Scaled(logicalWidth, dialog) - 2,
                Scaled(logicalWidth, dialog) + 2);
            Assert.InRange(
                dialog.ClientSize.Height,
                Scaled(logicalHeight, dialog) - 2,
                Scaled(logicalHeight, dialog) + 2);
        });
    }
}
