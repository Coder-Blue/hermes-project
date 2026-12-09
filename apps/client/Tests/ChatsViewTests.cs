using client.Components.Inputs;
using client.Components.Navigation;
using client.Main;
using client.Main.Views.Chats;
using client.Tests.Helpers;

using Xunit;

namespace client.Tests;

[Collection("WinForms")]
public sealed class ChatsViewTests
{
    [Fact]
    public void ChatsViewBuildsCompactThreeColumnLayoutAndTogglesInfoSidebar()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new MainForm();
            form.Show();
            form.SelectTab(MainTab.Chats);
            form.Size = new Size(1280, 760);
            form.PerformLayout();

            var chatsView = ControlTestHelper.Find<ChatsView>(form, "chatsView");
            var leftPanel = ControlTestHelper.Find<Panel>(chatsView, "pnlConversationList");
            var centerPanel = ControlTestHelper.Find<Panel>(chatsView, "pnlChatArea");
            var rightPanel = ControlTestHelper.Find<Panel>(chatsView, "pnlChatInfo");

            Assert.Equal(DockStyle.Left, leftPanel.Dock);
            Assert.Equal(DockStyle.Fill, centerPanel.Dock);
            Assert.Equal(DockStyle.Right, rightPanel.Dock);
            Assert.InRange(leftPanel.Width, 225, 320);
            Assert.InRange(rightPanel.Width, 225, 320);

            // Sidebars must not overlap center chat area.
            Assert.Equal(leftPanel.Right, centerPanel.Left);
            Assert.Equal(rightPanel.Left, centerPanel.Right);

            // Left header has ONLY the title "Đoạn chat" and zero icon buttons.
            var leftHeader = ControlTestHelper.Find<Panel>(leftPanel, "pnlConversationsHeader");
            Assert.Equal("Đoạn chat", ControlTestHelper.Find<Label>(leftHeader, "lblConversationsTitle").Text);
            Assert.Empty(leftHeader.Controls.OfType<Button>());

            // Center header has ONLY 2 action buttons (Video Call + Chat Info), no audio phone call button.
            var headerActions = ControlTestHelper.Find<FlowLayoutPanel>(centerPanel, "flpChatHeaderActions");
            Button[] headerButtons = headerActions.Controls.OfType<Button>().ToArray();
            Assert.Equal(2, headerButtons.Length);
            var btnVideo = ControlTestHelper.Find<Button>(headerActions, "btnVideoCall");
            var btnInfo = ControlTestHelper.Find<Button>(headerActions, "btnChatInfo");
            Assert.NotNull(btnVideo.Image);
            Assert.NotNull(btnInfo.Image);

            // Toggling info button hides pnlChatInfo and expands pnlChatArea to fill reclaimed space.
            int centerWidthWithInfo = centerPanel.Width;
            Assert.True(rightPanel.Visible);

            btnInfo.PerformClick();
            chatsView.PerformLayout();
            Assert.False(rightPanel.Visible);
            Assert.True(centerPanel.Width > centerWidthWithInfo + 150);

            btnInfo.PerformClick();
            chatsView.PerformLayout();
            Assert.True(rightPanel.Visible);
            Assert.Equal(centerWidthWithInfo, centerPanel.Width);
        });
    }

    [Fact]
    public void ChatsViewSwitchesBetweenGroupAndDirectChatAdaptingInfoPanelAndFeed()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new MainForm();
            form.Show();
            form.SelectTab(MainTab.Chats);

            var chatsView = ControlTestHelper.Find<ChatsView>(form, "chatsView");
            var pinnedBar = ControlTestHelper.Find<Panel>(chatsView, "pnlPinnedMessage");
            var quickActions = ControlTestHelper.Find<FlowLayoutPanel>(chatsView, "flpQuickActions");
            var infoSections = ControlTestHelper.Find<Panel>(chatsView, "pnlInfoSections");

            // Default conversation is the Group Chat ("NT106").
            Assert.Equal("NT106", ControlTestHelper.Find<Label>(chatsView, "lblActiveChatName").Text);
            Assert.True(pinnedBar.Visible);
            Assert.Equal(2, quickActions.Controls.Count);
            Assert.Equal(
                new[]
                {
                    "Thông tin về đoạn chat",
                    "Tùy chỉnh đoạn chat",
                    "Tùy chọn nhóm",
                    "Thành viên trong đoạn chat",
                    "File phương tiện, file và liên kết",
                    "Quyền riêng tư và hỗ trợ",
                },
                chatsView.GetVisibleInfoSectionTitles());

            // Switch to 1-1 Direct Chat ("Minh Anh").
            chatsView.SelectConversationByName("Minh Anh");
            Assert.Equal("Minh Anh", ControlTestHelper.Find<Label>(chatsView, "lblActiveChatName").Text);
            Assert.False(pinnedBar.Visible);
            Assert.Equal(3, quickActions.Controls.Count);
            Assert.Equal(
                new[]
                {
                    "Thông tin về đoạn chat",
                    "Tùy chỉnh đoạn chat",
                    "File phương tiện và file",
                    "Quyền riêng tư và hỗ trợ",
                },
                chatsView.GetVisibleInfoSectionTitles());
            Assert.NotEmpty(infoSections.Controls);
        });
    }

    [Fact]
    public void ChatsViewFiltersConversationsSendsMessageAndTriggersVideoCallPlaceholder()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new MainForm();
            form.Show();
            form.SelectTab(MainTab.Chats);

            var chatsView = ControlTestHelper.Find<ChatsView>(form, "chatsView");
            string? dialogMessage = null;
            chatsView.ShowDialogOverride = (message, _) => dialogMessage = message;

            // Search filters conversation list by name.
            var searchBox = ControlTestHelper.Find<AppTextBox>(chatsView, "txtSearchChats");
            var convItems = ControlTestHelper.Find<Panel>(chatsView, "pnlConversationItems");
            int totalConversations = convItems.Controls.Count;
            Assert.True(totalConversations >= 3);

            searchBox.Text = "Minh Anh";
            Assert.Single(convItems.Controls);

            searchBox.Text = string.Empty;
            Assert.Equal(totalConversations, convItems.Controls.Count);

            // Sending a message appends it, updates preview, and clears input.
            var txtMessage = ControlTestHelper.Find<AppTextBox>(chatsView, "txtMessage");
            var btnSend = ControlTestHelper.Find<Button>(chatsView, "btnSend");
            var feed = ControlTestHelper.Find<Panel>(chatsView, "pnlMessageFeed");
            int beforeCount = feed.Controls.Count;

            txtMessage.Text = "Chào cả nhóm NT106!";
            btnSend.PerformClick();

            Assert.Equal(string.Empty, txtMessage.Text);
            Assert.True(feed.Controls.Count > beforeCount);
            Assert.Contains("Chào cả nhóm NT106!", chatsView.ActiveConversationLastPreview);

            // Video call button triggers Vietnamese demo dialog.
            ControlTestHelper.Find<Button>(chatsView, "btnVideoCall").PerformClick();
            Assert.NotNull(dialogMessage);
            Assert.Contains("gọi video", dialogMessage, StringComparison.OrdinalIgnoreCase);
        });
    }
}
