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
    public void ChatsViewBuildsCompactThreeColumnLayoutPreservesInfoStateAndUsesMergedAttachPlusVoice()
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
            Assert.Equal(leftPanel.Right, centerPanel.Left);
            Assert.Equal(rightPanel.Left, centerPanel.Right);

            // Left header has ONLY "Đoạn chat" and zero icon buttons.
            var leftHeader = ControlTestHelper.Find<Panel>(leftPanel, "pnlConversationsHeader");
            Assert.Equal("Đoạn chat", ControlTestHelper.Find<Label>(leftHeader, "lblConversationsTitle").Text);
            Assert.Empty(leftHeader.Controls.OfType<Button>());

            // Center header has ONLY Video Call + Chat Info buttons and clickable avatar/name.
            var headerActions = ControlTestHelper.Find<FlowLayoutPanel>(centerPanel, "flpChatHeaderActions");
            Assert.Equal(2, headerActions.Controls.OfType<Button>().Count());
            Assert.Equal(Cursors.Hand, ControlTestHelper.Find<PictureBox>(centerPanel, "picActiveAvatar").Cursor);
            Assert.Equal(Cursors.Hand, ControlTestHelper.Find<Label>(centerPanel, "lblActiveChatName").Cursor);

            // Bottom input bar has merged single paperclip button (no btnSendImage) + voice button (btnVoice).
            var inputBar = ControlTestHelper.Find<Panel>(centerPanel, "pnlMessageInput");
            Assert.NotNull(ControlTestHelper.Find<Button>(inputBar, "btnAttach").Image);
            Assert.NotNull(ControlTestHelper.Find<Button>(inputBar, "btnVoice").Image);
            Assert.Empty(inputBar.Controls.Find("btnSendImage", searchAllChildren: true));

            // Toggling info sidebar closed stays closed even after switching conversations.
            var btnInfo = ControlTestHelper.Find<Button>(headerActions, "btnChatInfo");
            int centerWidthWithInfo = centerPanel.Width;
            btnInfo.PerformClick();
            chatsView.PerformLayout();
            Assert.False(rightPanel.Visible);
            Assert.True(centerPanel.Width > centerWidthWithInfo + 150);

            chatsView.SelectConversationByName("Minh Anh");
            Assert.False(rightPanel.Visible);

            // Re-opening info sidebar stays open across conversation switches.
            btnInfo.PerformClick();
            Assert.True(rightPanel.Visible);
            chatsView.SelectConversationByName("NT106");
            Assert.True(rightPanel.Visible);
        });
    }

    [Fact]
    public void ChatsViewShowsTypingForActiveConversationAndClearsItOnSwitch()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new MainForm();
            form.Show();
            form.SelectTab(MainTab.Chats);

            var chatsView = ControlTestHelper.Find<ChatsView>(form, "chatsView");
            var status = ControlTestHelper.Find<Label>(chatsView, "lblActiveChatStatus");
            string activeId = chatsView.ActiveConversationId;

            chatsView.ShowTyping(activeId, "u-partner");
            Assert.Contains("Đang nhập", status.Text, StringComparison.Ordinal);

            chatsView.SelectConversationByName("Minh Anh");
            Assert.DoesNotContain("Đang nhập", status.Text, StringComparison.Ordinal);
        });
    }

    [Fact]
    public void ChatsViewRendersDetailedGroupAndDirectSettingsAndInChatSearchView()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new MainForm();
            form.Show();
            form.SelectTab(MainTab.Chats);

            var chatsView = ControlTestHelper.Find<ChatsView>(form, "chatsView");
            var infoDetails = ControlTestHelper.Find<Panel>(chatsView, "pnlInfoDetails");
            var chatSearch = ControlTestHelper.Find<Panel>(chatsView, "pnlChatSearch");
            var e2eeBadge = ControlTestHelper.Find<Panel>(chatsView, "pnlE2eeBadge");

            // Group Chat ("NT106"): 2 quick actions, 6 sections, no E2EE 1-1 badge.
            Assert.Equal("NT106", ControlTestHelper.Find<Label>(chatsView, "lblActiveChatName").Text);
            Assert.False(e2eeBadge.Visible);
            Assert.Equal(2, ControlTestHelper.Find<FlowLayoutPanel>(chatsView, "flpQuickActions").Controls.Count);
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

            // In-chat Search replaces pnlInfoDetails with pnlChatSearch and filters in real time.
            chatsView.OpenChatSearch();
            Assert.False(infoDetails.Visible);
            Assert.True(chatSearch.Visible);

            var searchInput = ControlTestHelper.Find<TextBox>(chatSearch, "txtSearchMessages");
            var countLabel = ControlTestHelper.Find<Label>(chatSearch, "lblSearchCount");
            var resultsPanel = ControlTestHelper.Find<Panel>(chatSearch, "pnlSearchResults");

            searchInput.Text = "slide";
            Assert.Contains("1 kết quả", countLabel.Text);
            Assert.Single(resultsPanel.Controls);

            // Switching conversations while in Search Mode resets back to Settings while keeping sidebar open.
            chatsView.SelectConversationByName("Minh Anh");
            Assert.True(ControlTestHelper.Find<Panel>(chatsView, "pnlChatInfo").Visible);
            Assert.True(infoDetails.Visible);
            Assert.False(chatSearch.Visible);

            // Direct Chat ("Minh Anh"): E2EE badge visible, 3 quick actions, 4 sections.
            Assert.True(e2eeBadge.Visible);
            Assert.Equal(3, ControlTestHelper.Find<FlowLayoutPanel>(chatsView, "flpQuickActions").Controls.Count);
            Assert.Equal(
                new[]
                {
                    "Thông tin về đoạn chat",
                    "Tùy chỉnh đoạn chat",
                    "File phương tiện và file",
                    "Quyền riêng tư và hỗ trợ",
                },
                chatsView.GetVisibleInfoSectionTitles());

            // Closing Search Mode explicitly restores pnlInfoDetails.
            chatsView.OpenChatSearch();
            Assert.True(chatSearch.Visible);
            ControlTestHelper.Find<Button>(chatSearch, "btnCloseSearch").PerformClick();
            Assert.False(chatSearch.Visible);
            Assert.True(infoDetails.Visible);
        });
    }

    [Fact]
    public void ChatsViewSupportsReplyRecallPinReactionVoiceAndProfileActions()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new MainForm();
            form.Show();
            form.SelectTab(MainTab.Chats);

            var chatsView = ControlTestHelper.Find<ChatsView>(form, "chatsView");
            string? lastDialog = null;
            chatsView.ShowDialogOverride = (message, _) => lastDialog = message;

            // Attachments and voice notes are disabled until the server stores them.
            var btnVoice = ControlTestHelper.Find<Button>(chatsView, "btnVoice");
            var btnAttach = ControlTestHelper.Find<Button>(chatsView, "btnAttach");
            Assert.False(btnVoice.Enabled);
            Assert.False(btnAttach.Enabled);

            // Reply mode activates banner, sends stacked reply message, and clears banner.
            var replyBanner = ControlTestHelper.Find<Panel>(chatsView, "pnlReplyBanner");
            chatsView.StartReplyToMessageAt(0);
            Assert.True(replyBanner.Visible);

            var txtMessage = ControlTestHelper.Find<TextBox>(chatsView, "txtMessage");
            txtMessage.Text = "Mình đã kiểm tra lại rồi nhé!";
            ControlTestHelper.Find<Button>(chatsView, "btnSend").PerformClick();
            Assert.False(replyBanner.Visible);
            Assert.Contains("Mình đã kiểm tra lại rồi nhé!", chatsView.ActiveConversationLastPreview);

            // Reaction, Pin, Edit, and Recall update message state cleanly.
            chatsView.ToggleReactionAt(0, "Tim");
            Assert.Equal("Tim", chatsView.GetMessageReactionAt(0));

            chatsView.PinMessageAt(0);
            Assert.True(ControlTestHelper.Find<Panel>(chatsView, "pnlPinnedMessage").Visible);

            chatsView.RecallMessageAt(0);
            Assert.Equal("Tin nhắn đã được thu hồi", chatsView.GetMessageTextAt(0));

            // Video call triggers Vietnamese demo dialog.
            ControlTestHelper.Find<Button>(chatsView, "btnVideoCall").PerformClick();
            Assert.NotNull(lastDialog);
            Assert.Contains("gọi video", lastDialog, StringComparison.OrdinalIgnoreCase);
        });
    }

    [Fact]
    public void ChatComposerAlignsInputWithRoundedIconButtonsAndReplyBannerFitsItsText()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new MainForm();
            form.Show();
            form.SelectTab(MainTab.Chats);

            var chatsView = ControlTestHelper.Find<ChatsView>(form, "chatsView");
            var composerInput = ControlTestHelper.Find<Panel>(chatsView, "pnlComposerInput");
            var txtMessage = ControlTestHelper.Find<TextBox>(composerInput, "txtMessage");
            var placeholder = ControlTestHelper.Find<Label>(composerInput, "lblComposerPlaceholder");
            Assert.True(txtMessage.Height < composerInput.Height);
            Assert.True(placeholder.Visible);
            txtMessage.Focus();
            Assert.True(placeholder.Visible);
            txtMessage.Text = "xin chào";
            Assert.False(placeholder.Visible);
            txtMessage.Clear();
            Assert.True(placeholder.Visible);
            int inputCenter = composerInput.PointToScreen(Point.Empty).Y + (composerInput.Height / 2);

            foreach (string buttonName in new[] { "btnAttach", "btnVoice", "btnEmoji", "btnSend" })
            {
                var button = ControlTestHelper.Find<Button>(chatsView, buttonName);
                Assert.NotNull(button.Region);
                int buttonCenter = button.PointToScreen(Point.Empty).Y + (button.Height / 2);
                Assert.InRange(Math.Abs(inputCenter - buttonCenter), 0, 2);
            }

            chatsView.StartReplyToMessageAt(0);
            var banner = ControlTestHelper.Find<Panel>(chatsView, "pnlReplyBanner");
            var title = ControlTestHelper.Find<Label>(banner, "lblReplyBannerTitle");
            var snippet = ControlTestHelper.Find<Label>(banner, "lblReplyBannerSnippet");

            Assert.True(banner.Visible);
            Assert.True(title.Height >= title.Font.Height);
            Assert.True(title.Bottom <= snippet.Top);
            Assert.True(snippet.Bottom <= banner.ClientSize.Height);
        });
    }
}
