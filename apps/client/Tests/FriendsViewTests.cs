using client.Components.Inputs;
using client.Components.Navigation;
using client.Main;
using client.Main.Views.Friends;
using client.Tests.Helpers;

using Xunit;

namespace client.Tests;

[Collection("WinForms")]
public sealed class FriendsViewTests
{
    [Fact]
    public void FriendsViewBuildsTwoColumnLayoutWithOnlyTwoFriendNavigationItemsAndNoCreateGroupButton()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new MainForm();
            form.Show();
            form.SelectTab(MainTab.Friends);

            var friendsView = ControlTestHelper.Find<FriendsView>(form, "friendsView");
            var sidebar = ControlTestHelper.Find<Panel>(friendsView, "pnlFriendsSidebar");
            var content = ControlTestHelper.Find<Panel>(friendsView, "pnlFriendsContent");

            Assert.Equal(DockStyle.Left, sidebar.Dock);
            Assert.Equal(DockStyle.Fill, content.Dock);
            Assert.InRange(sidebar.Width, 250, 360);

            // Top search bar + Add Friend icon button only (no Create Group button).
            var txtGlobalSearch = ControlTestHelper.Find<TextBox>(sidebar, "txtGlobalSearch");
            var btnAddFriend = ControlTestHelper.Find<Button>(sidebar, "btnAddFriend");
            var searchPlaceholder = ControlTestHelper.Find<Label>(sidebar, "txtGlobalSearchPlaceholder");
            Assert.Equal("Tìm kiếm", searchPlaceholder.Text);
            Assert.True(searchPlaceholder.Visible);
            Assert.NotNull(btnAddFriend.Image);
            Assert.Empty(sidebar.Controls.Find("btnCreateGroup", searchAllChildren: true));

            // Exact 2 sidebar navigation items in order, default selected = "Danh sách bạn bè".
            Assert.Equal(
                new[]
                {
                    "Danh sách bạn bè",
                    "Lời mời kết bạn",
                },
                friendsView.GetNavigationItemTitles());
            Assert.Equal("Danh sách bạn bè", ControlTestHelper.Find<Label>(content, "lblContentTitle").Text);

            // Layout remains intact with zero overlap across window sizes.
            foreach (Size size in new[] { form.MinimumSize, new Size(1366, 768), new Size(1920, 1080) })
            {
                form.Size = size;
                form.PerformLayout();

                Assert.Equal(sidebar.Right, content.Left);
                Assert.True(content.Width > 500);
            }
        });
    }

    [Fact]
    public void FriendsListSupportsSearchSortFilterAlphabeticalGroupingAndRemoval()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new MainForm();
            form.Show();
            form.SelectTab(MainTab.Friends);

            var friendsView = ControlTestHelper.Find<FriendsView>(form, "friendsView");
            int initialCount = friendsView.FriendsCount;
            Assert.InRange(initialCount, 8, 12);

            var lblCount = ControlTestHelper.Find<Label>(friendsView, "lblListSummary");
            Assert.Equal($"Bạn bè ({initialCount})", lblCount.Text);

            // Default grouping starts with "Bạn mới" followed by alphabetical letter headers A -> Z.
            string[] defaultHeaders = friendsView.GetVisibleGroupHeaders();
            Assert.Equal("Bạn mới", defaultHeaders[0]);
            Assert.True(defaultHeaders.Length >= 4);

            // Sort Z-A reverses alphabetical letter headers after "Bạn mới".
            var cmbSort = ControlTestHelper.Find<RoundedSelect>(friendsView, "cmbSortFriends");
            Assert.Equal(new[] { "Tên (A-Z)", "Tên (Z-A)" }, cmbSort.Items.Cast<string>().ToArray());
            cmbSort.SelectedItem = "Tên (Z-A)";
            string[] descHeaders = friendsView.GetVisibleGroupHeaders();
            Assert.Equal("Bạn mới", descHeaders[0]);
            Assert.Equal(defaultHeaders.Skip(1).Reverse().ToArray(), descHeaders.Skip(1).ToArray());

            // Filter "Bạn mới" shows only new friends; "Đang hoạt động" filters online friends.
            var cmbFilter = ControlTestHelper.Find<RoundedSelect>(friendsView, "cmbFilterFriends");
            Assert.Equal(new[] { "Tất cả", "Bạn mới", "Đang hoạt động" }, cmbFilter.Items.Cast<string>().ToArray());
            cmbFilter.SelectedItem = "Bạn mới";
            Assert.Equal(new[] { "Bạn mới" }, friendsView.GetVisibleGroupHeaders());
            int newFriendsVisible = friendsView.VisibleItemCount;
            Assert.InRange(newFriendsVisible, 1, initialCount - 1);

            cmbFilter.SelectedItem = "Tất cả";
            var txtSearch = ControlTestHelper.Find<TextBox>(friendsView, "txtSearchFriend");
            txtSearch.Text = "Minh Anh";
            Assert.Equal(1, friendsView.VisibleItemCount);

            txtSearch.Text = string.Empty;
            friendsView.RemoveFriendByName("Minh Anh");
            Assert.Equal(initialCount - 1, friendsView.FriendsCount);
            Assert.Equal($"Bạn bè ({initialCount - 1})", lblCount.Text);
        });
    }

    [Fact]
    public void FriendsViewSwitchesToFriendRequestsAndHandlesAcceptAndRecall()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new MainForm();
            form.Show();
            form.SelectTab(MainTab.Friends);

            var friendsView = ControlTestHelper.Find<FriendsView>(form, "friendsView");
            var lblHeader = ControlTestHelper.Find<Label>(friendsView, "lblContentTitle");

            int initialFriends = friendsView.FriendsCount;

            // Switch to Friend Requests: accept received request -> adds friend as "Bạn mới".
            friendsView.SelectSection(FriendsSection.FriendRequests);
            Assert.Equal("Lời mời kết bạn", lblHeader.Text);
            int initialReceived = friendsView.ReceivedRequestsCount;
            int initialSent = friendsView.SentRequestsCount;
            Assert.True(initialReceived >= 2);
            Assert.True(initialSent >= 1);

            friendsView.AcceptFirstFriendRequest();
            Assert.Equal(initialReceived - 1, friendsView.ReceivedRequestsCount);
            Assert.Equal(initialFriends + 1, friendsView.FriendsCount);

            friendsView.RecallFirstSentFriendRequest();
            Assert.Equal(initialSent - 1, friendsView.SentRequestsCount);

            // Switch back to Friends List cleanly.
            friendsView.SelectSection(FriendsSection.FriendsList);
            Assert.Equal("Danh sách bạn bè", lblHeader.Text);
            Assert.Equal($"Bạn bè ({initialFriends + 1})", ControlTestHelper.Find<Label>(friendsView, "lblListSummary").Text);
        });
    }

    [Fact]
    public void FriendsViewUsesRoundedControlsAndAlignsToolbarAndHeader()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new MainForm();
            form.Show();
            form.SelectTab(MainTab.Friends);

            var friendsView = ControlTestHelper.Find<FriendsView>(form, "friendsView");
            var searchBox = ControlTestHelper.Find<Panel>(friendsView, "pnlSearchFriendBox");
            var sortHost = ControlTestHelper.Find<Panel>(friendsView, "pnlSortHost");
            var filterHost = ControlTestHelper.Find<Panel>(friendsView, "pnlFilterHost");

            Assert.NotNull(searchBox.Region);
            Assert.NotNull(sortHost.Region);
            Assert.NotNull(filterHost.Region);
            Assert.NotNull(ControlTestHelper.Find<RoundedSelect>(friendsView, "cmbSortFriends").Region);
            Assert.NotNull(ControlTestHelper.Find<RoundedSelect>(friendsView, "cmbFilterFriends").Region);

            int searchCenter = searchBox.Top + (searchBox.Height / 2);
            Assert.InRange(Math.Abs(searchCenter - (sortHost.Top + (sortHost.Height / 2))), 0, 2);
            Assert.InRange(Math.Abs(searchCenter - (filterHost.Top + (filterHost.Height / 2))), 0, 2);
            Assert.Equal(searchBox.Height, sortHost.Height);
            Assert.Equal(searchBox.Height, filterHost.Height);

            var headerIcon = ControlTestHelper.Find<PictureBox>(friendsView, "picContentHeader");
            var headerTitle = ControlTestHelper.Find<Label>(friendsView, "lblContentTitle");
            int iconCenter = headerIcon.Top + (headerIcon.Height / 2);
            int titleCenter = headerTitle.Top + (headerTitle.Height / 2);
            Assert.InRange(Math.Abs(iconCenter - titleCenter), 0, 2);
            Assert.NotNull(friendsView.Controls.Find("btnAddFriend", searchAllChildren: true).FirstOrDefault()?.Region);
        });
    }
}
