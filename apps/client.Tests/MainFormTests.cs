using client.Views;

using MaterialSkin.Controls;

using Xunit;

namespace client.Tests;

[Collection("WinForms")]
public sealed class MainFormTests
{
    [Fact]
    public void MainFormHasFlushTopBarVietnameseTabsAndEmptyPlaceholderViews()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new MainForm();
            form.Show();

            Assert.IsAssignableFrom<MaterialForm>(form);
            Assert.Equal(AutoScaleMode.Dpi, form.AutoScaleMode);
            Assert.True(form.MinimumSize.Width >= 1000);
            Assert.True(form.MinimumSize.Height >= 620);

            var topBar = Find<Panel>(form, "pnlTopBar");
            var workspace = Find<Panel>(form, "pnlWorkspace");
            Assert.Equal(DockStyle.Top, topBar.Dock);
            Assert.Equal(DockStyle.Fill, workspace.Dock);

            // Top bar sits flush directly beneath MaterialForm's header and flush against left/right edges.
            Assert.Equal(0, topBar.Left);
            Assert.Equal(form.ClientSize.Width, topBar.Right);
            Assert.Equal(form.UserArea.Top, topBar.Top);
            Assert.Equal(topBar.Bottom, workspace.Top);

            // Vietnamese tab labels and side-by-side layout.
            var lblRooms = Find<Label>(topBar, "lblTabRooms");
            var lblChats = Find<Label>(topBar, "lblTabChats");
            var lblFriends = Find<Label>(topBar, "lblTabFriends");
            Assert.Equal("Phòng", lblRooms.Text);
            Assert.Equal("Trò chuyện", lblChats.Text);
            Assert.Equal("Bạn bè", lblFriends.Text);

            var tabRooms = Find<Panel>(topBar, "pnlTabRooms");
            var tabChats = Find<Panel>(topBar, "pnlTabChats");
            var tabFriends = Find<Panel>(topBar, "pnlTabFriends");
            Assert.True(tabRooms.Width >= 90);
            Assert.True(tabChats.Width >= 90);
            Assert.True(tabFriends.Width >= 90);
            Assert.True(tabChats.Left >= tabRooms.Right);
            Assert.True(tabFriends.Left >= tabChats.Right);

            var notifButton = Find<Button>(topBar, "btnNotifications");
            var profileButton = Find<Button>(topBar, "btnProfile");
            Assert.NotNull(notifButton.Image);
            Assert.NotNull(profileButton.Image);

            // ChatsView and FriendsView are clean empty placeholders until designed later.
            var roomsView = Find<RoomsView>(workspace, "roomsView");
            var chatsView = Find<ChatsView>(workspace, "chatsView");
            var friendsView = Find<FriendsView>(workspace, "friendsView");

            Assert.Empty(chatsView.Controls);
            Assert.Empty(friendsView.Controls);

            Assert.True(roomsView.Visible);
            Assert.False(chatsView.Visible);
            Assert.False(friendsView.Visible);

            form.SelectTab(MainTab.Chats);
            Assert.False(roomsView.Visible);
            Assert.True(chatsView.Visible);
            Assert.False(friendsView.Visible);

            form.SelectTab(MainTab.Friends);
            Assert.False(roomsView.Visible);
            Assert.False(chatsView.Visible);
            Assert.True(friendsView.Visible);

            form.SelectTab(MainTab.Rooms);
            Assert.True(roomsView.Visible);
        });
    }

    [Fact]
    public void RoomsViewHasDeviceSelectorsNoThreeDotMenuLoveModePinkAndVietnameseJoinSummary()
    {
        StaTestRunner.Run(() =>
        {
            using var form = new MainForm();
            form.Show();

            var topBar = Find<Panel>(form, "pnlTopBar");
            Color defaultTopBarColor = topBar.BackColor;

            var roomsView = Find<RoomsView>(form, "roomsView");
            string? lastJoinMessage = null;
            roomsView.ShowDialogOverride = (message, _) => lastJoinMessage = message;

            var cameraPreview = Find<Panel>(roomsView, "pnlCameraPreview");
            Assert.Empty(cameraPreview.Controls.Find("btnCameraOptions", searchAllChildren: true));
            Assert.Equal("Xem trước camera", Find<Label>(cameraPreview, "lblCameraPlaceholder").Text);

            var deviceControls = Find<TableLayoutPanel>(roomsView, "pnlDeviceControls");
            var cmbCamera = Find<MaterialComboBox>(deviceControls, "cmbCamera");
            var cmbMicrophone = Find<MaterialComboBox>(deviceControls, "cmbMicrophone");
            var cmbSpeaker = Find<MaterialComboBox>(deviceControls, "cmbSpeaker");

            Assert.Equal(3, deviceControls.ColumnCount);
            Assert.Equal(new[] { "Camera mặc định", "Webcam tích hợp" }, cmbCamera.Items.Cast<string>().ToArray());
            Assert.Equal(new[] { "Micro mặc định", "Micro tai nghe" }, cmbMicrophone.Items.Cast<string>().ToArray());
            Assert.Equal(new[] { "Loa mặc định", "Tai nghe" }, cmbSpeaker.Items.Cast<string>().ToArray());

            var heading = Find<Label>(roomsView, "lblReadyHeading");
            var joinButton = Find<MaterialButton>(roomsView, "btnJoinNow");
            var matchMode = Find<MaterialComboBox>(roomsView, "cmbMatchMode");
            var groupPanel = Find<Panel>(roomsView, "pnlGroupOptions");
            var participantCount = Find<MaterialComboBox>(roomsView, "cmbParticipantCount");
            var lovePanel = Find<Panel>(roomsView, "pnlLoveOptions");
            var loveLabel = Find<Label>(roomsView, "lblLoveGender");
            var loveGender = Find<MaterialComboBox>(roomsView, "cmbLoveGender");

            Assert.Equal("Sẵn sàng tham gia?", heading.Text);
            Assert.Equal("Tham gia ngay", joinButton.Text);
            Assert.Equal(new[] { "Ghép đơn", "Ghép nhiều", "Love mode" }, matchMode.Items.Cast<string>().ToArray());
            Assert.Equal("Ghép đơn", matchMode.SelectedItem);
            Assert.False(groupPanel.Visible);
            Assert.False(lovePanel.Visible);

            // Switch to "Ghép nhiều".
            matchMode.SelectedItem = "Ghép nhiều";
            Assert.True(groupPanel.Visible);
            Assert.False(lovePanel.Visible);
            Assert.Equal("4 người", participantCount.SelectedItem);
            Assert.False(form.IsLoveModeActive);
            Assert.Equal(defaultTopBarColor, topBar.BackColor);

            // Switch to "Love mode": top bar switches to love pink.
            matchMode.SelectedItem = "Love mode";
            Assert.False(groupPanel.Visible);
            Assert.True(lovePanel.Visible);
            Assert.Equal("Bạn muốn tìm người yêu là?", loveLabel.Text);
            Assert.Equal(new[] { "Nam", "Nữ", "Hũ Diên" }, loveGender.Items.Cast<string>().ToArray());
            Assert.True(form.IsLoveModeActive);
            Assert.NotEqual(defaultTopBarColor, topBar.BackColor);
            Assert.True(topBar.BackColor.R > topBar.BackColor.B);

            // Clicking Join includes selected mode, option, camera, micro, and speaker in Vietnamese.
            loveGender.SelectedItem = "Hũ Diên";
            cmbCamera.SelectedItem = "Webcam tích hợp";
            cmbMicrophone.SelectedItem = "Micro tai nghe";
            cmbSpeaker.SelectedItem = "Tai nghe";
            joinButton.PerformClick();

            Assert.NotNull(lastJoinMessage);
            Assert.Contains("Love mode", lastJoinMessage);
            Assert.Contains("Hũ Diên", lastJoinMessage);
            Assert.Contains("Webcam tích hợp", lastJoinMessage);
            Assert.Contains("Micro tai nghe", lastJoinMessage);
            Assert.Contains("Tai nghe", lastJoinMessage);

            // Switching back to "Ghép đơn" restores default blue color immediately.
            matchMode.SelectedItem = "Ghép đơn";
            Assert.False(form.IsLoveModeActive);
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

            var topBar = Find<Panel>(form, "pnlTopBar");
            var roomsView = Find<RoomsView>(form, "roomsView");
            var deviceControls = Find<TableLayoutPanel>(roomsView, "pnlDeviceControls");
            var camPanel = Find<Panel>(deviceControls, "pnlCameraDevice");
            var micPanel = Find<Panel>(deviceControls, "pnlMicDevice");
            var spkPanel = Find<Panel>(deviceControls, "pnlSpeakerDevice");
            var joinCard = Find<TableLayoutPanel>(roomsView, "pnlJoinControls");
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
            using var loginForm = new LoginForm();
            loginForm.Show();

            MainForm mainForm = loginForm.OpenMainForm("alex@hermes.app");
            Assert.False(loginForm.Visible);
            Assert.True(mainForm.Visible);

            var matchMode = Find<MaterialComboBox>(mainForm, "cmbMatchMode");
            matchMode.SelectedItem = "Love mode";
            Assert.True(mainForm.IsLoveModeActive);

            mainForm.SignOutToLogin();
            Assert.True(loginForm.Visible);
            Assert.False(loginForm.IsDisposed);
            Assert.True(mainForm.IsDisposed);

            MainForm secondMainForm = loginForm.OpenMainForm("alex@hermes.app");
            Assert.False(loginForm.Visible);
            secondMainForm.Close();
            Assert.True(loginForm.IsDisposed);
        });
    }

    private static T Find<T>(Control parent, string name) where T : Control =>
        Assert.IsType<T>(Assert.Single(parent.Controls.Find(name, searchAllChildren: true)));
}
