using client.Components.Inputs;
using client.Components.Navigation;
using client.Main;
using client.Main.Views.Chats;
using client.Main.Views.Friends;
using client.Main.Views.Rooms;
using client.Tests.Helpers;
using MaterialSkin.Controls;
using Xunit;

namespace client.Tests;

[Collection("WinForms")]
public sealed class MainFormTests
{
    [Fact]
    public void MainFormHasFlushTopBarVietnameseTabsAndViewSurfaces()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new MainForm();
            form.Show();

            Assert.IsAssignableFrom<MaterialForm>(form);
            Assert.Equal(AutoScaleMode.Dpi, form.AutoScaleMode);
            Assert.True(form.MinimumSize.Width >= 1000);
            Assert.True(form.MinimumSize.Height >= 620);

            var navigation = ControlTestHelper.Find<MainNavBar>(form, "mainNavBar");
            var topBar = ControlTestHelper.Find<Panel>(navigation, "pnlTopBar");
            var workspace = ControlTestHelper.Find<Panel>(form, "pnlWorkspace");
            Assert.Equal(DockStyle.Top, navigation.Dock);
            Assert.Equal(DockStyle.Fill, topBar.Dock);
            Assert.Equal(DockStyle.Fill, workspace.Dock);

            // Top bar sits flush directly beneath MaterialForm's header and flush against left/right edges.
            Assert.Equal(0, topBar.Left);
            Assert.Equal(form.ClientSize.Width, topBar.Right);
            Assert.Equal(form.UserArea.Top, topBar.Top);
            Assert.Equal(topBar.Bottom, workspace.Top);

            var btnRooms = ControlTestHelper.Find<Button>(topBar, "btnTabRooms");
            var btnChats = ControlTestHelper.Find<Button>(topBar, "btnTabChats");
            var btnFriends = ControlTestHelper.Find<Button>(topBar, "btnTabFriends");
            Assert.Empty(btnRooms.Text);
            Assert.Empty(btnChats.Text);
            Assert.Empty(btnFriends.Text);
            Assert.NotNull(btnRooms.Image);
            Assert.NotNull(btnChats.Image);
            Assert.NotNull(btnFriends.Image);
            Assert.True(btnRooms.TabStop);
            Assert.True(btnChats.TabStop);
            Assert.True(btnFriends.TabStop);
            Assert.Equal("Phòng", btnRooms.AccessibleName);
            Assert.Equal("Trò chuyện", btnChats.AccessibleName);
            Assert.Equal("Bạn bè", btnFriends.AccessibleName);

            var tabRooms = ControlTestHelper.Find<Panel>(topBar, "pnlTabRooms");
            var tabChats = ControlTestHelper.Find<Panel>(topBar, "pnlTabChats");
            var tabFriends = ControlTestHelper.Find<Panel>(topBar, "pnlTabFriends");
            Assert.True(tabRooms.Width >= 56);
            Assert.True(tabChats.Width >= 56);
            Assert.True(tabFriends.Width >= 56);
            Assert.True(tabChats.Left >= tabRooms.Right);
            Assert.True(tabFriends.Left >= tabChats.Right);

            var notifButton = ControlTestHelper.Find<Button>(topBar, "btnNotifications");
            var profileButton = ControlTestHelper.Find<Button>(topBar, "btnProfile");
            Assert.NotNull(notifButton.Image);
            Assert.NotNull(profileButton.Image);
            Assert.Equal("Thông báo", notifButton.AccessibleName);
            Assert.Equal("Hồ sơ", profileButton.AccessibleName);

            var roomsView = ControlTestHelper.Find<RoomsView>(workspace, "roomsView");
            var chatsView = ControlTestHelper.Find<ChatsView>(workspace, "chatsView");
            var friendsView = ControlTestHelper.Find<FriendsView>(workspace, "friendsView");

            var conversationList = ControlTestHelper.Find<Panel>(chatsView, "pnlConversationList");
            Assert.Equal(DockStyle.Left, conversationList.Dock);
            Assert.True(conversationList.Width >= 225);

            var friendsSidebar = ControlTestHelper.Find<Panel>(friendsView, "pnlFriendsSidebar");
            var friendsContent = ControlTestHelper.Find<Panel>(friendsView, "pnlFriendsContent");
            Assert.Equal(DockStyle.Left, friendsSidebar.Dock);
            Assert.Equal(DockStyle.Fill, friendsContent.Dock);
            Assert.True(friendsContent.Controls.Count > 0);

            Assert.True(roomsView.Visible);
            Assert.False(chatsView.Visible);
            Assert.False(friendsView.Visible);

            btnChats.PerformClick();
            Assert.False(roomsView.Visible);
            Assert.True(chatsView.Visible);
            Assert.False(friendsView.Visible);

            btnFriends.PerformClick();
            Assert.False(roomsView.Visible);
            Assert.False(chatsView.Visible);
            Assert.True(friendsView.Visible);

            btnRooms.PerformClick();
            Assert.True(roomsView.Visible);
        });
    }

    [Fact]
    public void RoomsViewHasDeviceSelectorsDateModeDarkPinkBarAndVietnameseJoinSummary()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new MainForm();
            form.Show();

            var topBar = ControlTestHelper.Find<Panel>(form, "pnlTopBar");
            Color defaultTopBarColor = topBar.BackColor;

            var roomsView = ControlTestHelper.Find<RoomsView>(form, "roomsView");
            string? lastJoinMessage = null;
            roomsView.ShowDialogOverride = (message, _) => lastJoinMessage = message;

            var cameraPreview = ControlTestHelper.Find<Panel>(roomsView, "pnlCameraPreview");
            Assert.Equal("Xem trước camera", ControlTestHelper.Find<Label>(cameraPreview, "lblCameraPlaceholder").Text);

            var deviceControls = ControlTestHelper.Find<TableLayoutPanel>(roomsView, "pnlDeviceControls");
            var cmbCamera = ControlTestHelper.Find<RoundedSelect>(deviceControls, "cmbCamera");
            var cmbMicrophone = ControlTestHelper.Find<RoundedSelect>(deviceControls, "cmbMicrophone");
            var cmbSpeaker = ControlTestHelper.Find<RoundedSelect>(deviceControls, "cmbSpeaker");

            Assert.Equal(3, deviceControls.ColumnCount);
            Assert.Equal(new[] { "Camera mặc định", "Webcam tích hợp" }, cmbCamera.Items.Cast<string>().ToArray());
            Assert.Equal(new[] { "Micro mặc định", "Micro tai nghe" }, cmbMicrophone.Items.Cast<string>().ToArray());
            Assert.Equal(new[] { "Loa mặc định", "Tai nghe" }, cmbSpeaker.Items.Cast<string>().ToArray());
            Assert.Equal("Camera", cmbCamera.AccessibleName);

            var heading = ControlTestHelper.Find<Label>(roomsView, "lblReadyHeading");
            var subtitle = ControlTestHelper.Find<Label>(roomsView, "lblReadySubtitle");
            var joinButton = ControlTestHelper.Find<MaterialButton>(roomsView, "btnJoinNow");
            var matchMode = ControlTestHelper.Find<RoundedSelect>(roomsView, "cmbMatchMode");
            var groupPanel = ControlTestHelper.Find<Panel>(roomsView, "pnlGroupOptions");
            var participantCount = ControlTestHelper.Find<RoundedSelect>(roomsView, "cmbParticipantCount");
            var datePanel = ControlTestHelper.Find<Panel>(roomsView, "pnlDateOptions");
            var dateLabel = ControlTestHelper.Find<Label>(roomsView, "lblDatePreference");
            var datePreference = ControlTestHelper.Find<RoundedSelect>(roomsView, "cmbDatePreference");

            Assert.Equal("Sẵn sàng tham gia?", heading.Text);
            Assert.Equal("Chọn cách bạn muốn gặp gỡ hôm nay.", subtitle.Text);
            Assert.Equal("Tham gia ngay", joinButton.Text);
            Assert.Equal(
                new[] { "Ghép đơn", "Ghép nhiều", "Chế độ hẹn hò" },
                matchMode.Items.Cast<string>().ToArray());
            Assert.Equal("Ghép đơn", matchMode.SelectedItem);
            Assert.False(groupPanel.Visible);
            Assert.False(datePanel.Visible);

            // Group rooms honor the product cap of three to five participants.
            Assert.Equal(new[] { "3 người", "4 người", "5 người" }, participantCount.Items.Cast<string>().ToArray());

            // Switch to "Ghép nhiều".
            matchMode.SelectedItem = "Ghép nhiều";
            Assert.True(groupPanel.Visible);
            Assert.False(datePanel.Visible);
            Assert.Equal("4 người", participantCount.SelectedItem);
            Assert.False(form.IsDateModeActive);
            Assert.Equal(defaultTopBarColor, topBar.BackColor);

            // Switch to date mode: top bar switches to the darker love pink.
            matchMode.SelectedItem = "Chế độ hẹn hò";
            Assert.False(groupPanel.Visible);
            Assert.True(datePanel.Visible);
            Assert.Equal("Bạn muốn tìm người yêu là?", dateLabel.Text);
            Assert.Equal(new[] { "Nam", "Nữ", "Hũ Diên" }, datePreference.Items.Cast<string>().ToArray());
            Assert.True(form.IsDateModeActive);
            Assert.NotEqual(defaultTopBarColor, topBar.BackColor);
            Assert.True(topBar.BackColor.R > topBar.BackColor.B);
            Assert.InRange(ContrastRatio(topBar.BackColor, Color.White), 4.5, 22);

            // Clicking Join includes selected mode, option, camera, micro, and speaker in Vietnamese.
            datePreference.SelectedItem = "Hũ Diên";
            cmbCamera.SelectedItem = "Webcam tích hợp";
            cmbMicrophone.SelectedItem = "Micro tai nghe";
            cmbSpeaker.SelectedItem = "Tai nghe";
            joinButton.PerformClick();

            Assert.NotNull(lastJoinMessage);
            Assert.Contains("Chế độ hẹn hò", lastJoinMessage);
            Assert.Contains("Hũ Diên", lastJoinMessage);
            Assert.Contains("Webcam tích hợp", lastJoinMessage);
            Assert.Contains("Micro tai nghe", lastJoinMessage);
            Assert.Contains("Tai nghe", lastJoinMessage);

            // Switching back to "Ghép đơn" restores the default blue immediately.
            matchMode.SelectedItem = "Ghép đơn";
            Assert.False(form.IsDateModeActive);
            Assert.Equal(defaultTopBarColor, topBar.BackColor);
        });
    }

    [Fact]
    public void MainFormKeepsTopBarFlushAndDeviceSelectorsAlignedAcrossWindowResizes()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new MainForm();
            form.Show();

            var topBar = ControlTestHelper.Find<Panel>(form, "pnlTopBar");
            var roomsView = ControlTestHelper.Find<RoomsView>(form, "roomsView");
            var deviceControls = ControlTestHelper.Find<TableLayoutPanel>(roomsView, "pnlDeviceControls");
            var camPanel = ControlTestHelper.Find<Panel>(deviceControls, "pnlCameraDevice");
            var micPanel = ControlTestHelper.Find<Panel>(deviceControls, "pnlMicDevice");
            var spkPanel = ControlTestHelper.Find<Panel>(deviceControls, "pnlSpeakerDevice");
            var joinCard = ControlTestHelper.Find<TableLayoutPanel>(roomsView, "pnlJoinControls");
            int initialCardWidth = joinCard.Width;

            foreach (Size size in new[] { form.MinimumSize, new Size(1366, 768), new Size(1920, 1080) })
            {
                form.Size = size;
                form.PerformLayout();

                Assert.Equal(0, topBar.Left);
                Assert.Equal(form.ClientSize.Width, topBar.Right);
                Assert.Equal(form.UserArea.Top, topBar.Top);
                Assert.Equal(initialCardWidth, joinCard.Width);

                Assert.True(camPanel.Width > 80);
                Assert.True(micPanel.Width > 80);
                Assert.True(spkPanel.Width > 80);
                Assert.True(micPanel.Left >= camPanel.Right);
                Assert.True(spkPanel.Left >= micPanel.Right);
            }
        });
    }

    [Fact]
    public void LoginFormOpensMainFormSignOutRestoresLoginAndDirectCloseExitsCleanly()
    {
        StaTestRunner.Run(() =>
        {
            using var loginForm = new client.Auth.Login.LoginForm();
            loginForm.Show();

            MainForm mainForm = loginForm.OpenMainForm("alex@hermes.app");
            Assert.False(loginForm.Visible);
            Assert.True(mainForm.Visible);

            var matchMode = ControlTestHelper.Find<RoundedSelect>(mainForm, "cmbMatchMode");
            matchMode.SelectedItem = "Chế độ hẹn hò";
            Assert.True(mainForm.IsDateModeActive);

            mainForm.SignOutToLogin();
            Assert.True(loginForm.Visible);
            Assert.False(loginForm.IsDisposed);
            Assert.True(mainForm.IsDisposed);

            MainForm secondMainForm = loginForm.OpenMainForm("alex@hermes.app");
            Assert.False(loginForm.Visible);
            Assert.False(secondMainForm.IsDateModeActive);
            secondMainForm.Close();
            Assert.True(loginForm.IsDisposed);
        });
    }

    [Fact]
    public void MaterialControlsUseBundledBeVietnamProFont()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new MainForm();
            form.Show();

            var matchMode = ControlTestHelper.Find<RoundedSelect>(form, "cmbMatchMode");
            Assert.Contains("Be Vietnam Pro", matchMode.Font.FontFamily.Name, StringComparison.OrdinalIgnoreCase);
        });
    }

    private static double ContrastRatio(Color first, Color second)
    {
        static double RelativeLuminance(Color color)
        {
            static double Channel(byte value)
            {
                double normalized = value / 255d;
                return normalized <= 0.03928
                    ? normalized / 12.92
                    : Math.Pow((normalized + 0.055) / 1.055, 2.4);
            }

            return (0.2126 * Channel(color.R)) + (0.7152 * Channel(color.G)) + (0.0722 * Channel(color.B));
        }

        double lighter = Math.Max(RelativeLuminance(first), RelativeLuminance(second));
        double darker = Math.Min(RelativeLuminance(first), RelativeLuminance(second));
        return (lighter + 0.05) / (darker + 0.05);
    }
}
