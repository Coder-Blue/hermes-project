using client.Application.Contracts;
using client.Application.Ports;
using client.Main.Views.Chats;
using client.Main.Views.Friends;
using client.Tests.Helpers;
using Xunit;

namespace client.Tests;

[Collection("WinForms")]
public sealed class ServerBackedViewsTests
{
    private static IHermesApi CreateFriendsApi() =>
        FakeHermesApi.Create(
            new Dictionary<string, object?>
            {
                ["GetFriendsAsync"] = Task.FromResult(
                    new FriendsResponse(
                    [
                        new FriendSummaryDto(
                            "u-2:u-1",
                            new FriendUserDto("u-2", "Lan"),
                            null,
                            null,
                            "2026-01-01T00:00:00.000Z"),
                        new FriendSummaryDto(
                            "u-1:u-3",
                            new FriendUserDto("u-3", "Khoa"),
                            null,
                            null,
                            "2026-01-02T00:00:00.000Z"),
                    ])),
                ["GetFriendsPresenceAsync"] = Task.FromResult(
                    new PresenceResponse(
                    [
                        new UserPresenceDto(
                            "u-2",
                            true,
                            "2026-01-03T00:00:00.000Z",
                            "2099-01-03T00:00:30.000Z"),
                    ])),
            });

    private static IHermesApi CreateChatsApi() =>
        FakeHermesApi.Create(
            new Dictionary<string, object?>
            {
                ["GetConversationsAsync"] = Task.FromResult(
                    new ConversationsResponse(
                    [
                        new ConversationSummaryDto(
                            "conv_u1:u2",
                            "u1:u2",
                            new FriendUserDto("u2", "Lan"),
                            null,
                            "2026-01-01T00:00:00.000Z",
                            "2026-01-03T10:00:00.000Z"),
                    ])),
                ["GetMessagesAsync"] = Task.FromResult(
                    new MessagesResponse(
                    [
                        new MessageDto(
                            "m-1",
                            "conv_u1:u2",
                            "u2",
                            "Chao Minh",
                            "2026-01-03T10:00:00.000Z",
                            "2026-01-03T10:00:01.000Z",
                            null),
                    ],
                    null)),
                ["MarkReadAsync"] = Task.FromResult(
                    new MessagesResponse([], null)),
            });

    [Fact]
    public void FriendsViewRendersServerFriendsAndPresence()
    {
        StaTestRunner.Run(() =>
        {
            using var view = new FriendsView();

            view.LoadAsync(CreateFriendsApi(), CancellationToken.None).GetAwaiter().GetResult();

            Assert.True(view.IsLoadedFromServer);
            Assert.Equal(2, view.FriendsCount);
            Assert.Equal(2, view.VisibleItemCount);
        });
    }

    [Fact]
    public void ServerBackedFriendsViewDoesNotInventFriendRequests()
    {
        StaTestRunner.Run(() =>
        {
            using var view = new FriendsView();
            string? shownMessage = null;
            view.ShowDialogOverride = (message, _) => shownMessage = message;
            view.LoadAsync(CreateFriendsApi(), CancellationToken.None).GetAwaiter().GetResult();

            Button addFriend = ControlTestHelper.Find<Button>(view, "btnAddFriend");
            addFriend.PerformClick();

            Assert.Contains("Spark", shownMessage, StringComparison.OrdinalIgnoreCase);
            Assert.Equal(0, view.SentRequestsCount);
        });
    }

    [Fact]
    public void ChatsViewRendersServerConversationAndMessage()
    {
        StaTestRunner.Run(() =>
        {
            using var view = new ChatsView();

            view.LoadAsync(CreateChatsApi(), "u-1", CancellationToken.None).GetAwaiter().GetResult();

            Assert.True(view.IsLoadedFromServer);
            Assert.Equal("Chao Minh", view.ActiveConversationLastPreview);
            Assert.Equal("Chao Minh", view.GetMessageTextAt(0));
        });
    }
}
