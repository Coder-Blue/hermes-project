using client.Components.Buttons;
using client.Components.Layouts;
using client.Core.Theme;
using client.Main.Views.Chats;

namespace client.Main.Views.Friends;

internal static class FriendDialogs
{
    public static string? PromptAddFriend(IWin32Window owner)
    {
        using var fonts = new AppFonts();
        using var dialog = CreateDialog("Thêm bạn", 380, 176);

        var lblPrompt = new Label
        {
            Text = "Nhập tên đăng nhập, số điện thoại hoặc email:",
            BackColor = AppPalette.Surface,
            Font = fonts.Body,
            ForeColor = AppPalette.TextBody,
            Location = new Point(Scale(dialog, 18), Scale(dialog, 18)),
            Size = new Size(dialog.ClientSize.Width - Scale(dialog, 36), Scale(dialog, 22)),
        };

        var txtInput = new TextBox
        {
            Font = fonts.Body,
            ForeColor = AppPalette.TextPrimary,
            BackColor = AppPalette.SurfaceMuted,
            BorderStyle = BorderStyle.FixedSingle,
            Location = new Point(Scale(dialog, 18), Scale(dialog, 48)),
            Size = new Size(dialog.ClientSize.Width - Scale(dialog, 36), Scale(dialog, 30)),
            PlaceholderText = "Ví dụ: @minhanh hoặc 0901234567",
        };

        int buttonHeight = Scale(dialog, 38);
        int buttonTop = dialog.ClientSize.Height - buttonHeight - Scale(dialog, 18);

        var btnSend = new AppButton
        {
            Text = "Gửi lời mời",
            DialogResult = DialogResult.OK,
            Size = new Size(Scale(dialog, 120), buttonHeight),
            Location = new Point(dialog.ClientSize.Width - Scale(dialog, 234), buttonTop),
        };
        ButtonSurface.ApplyPrimary(btnSend, fonts.Button);

        var btnCancel = CreateSecondaryButton(dialog, fonts, "Hủy", DialogResult.Cancel, Scale(dialog, 96));
        btnCancel.Location = new Point(dialog.ClientSize.Width - Scale(dialog, 102), buttonTop);

        dialog.Controls.AddRange([lblPrompt, txtInput, btnSend, btnCancel]);
        dialog.AcceptButton = btnSend;
        dialog.CancelButton = btnCancel;

        return dialog.ShowDialog(owner) == DialogResult.OK ? txtInput.Text.Trim() : null;
    }

    public static void ShowFriendProfileDialog(
        IWin32Window owner,
        FriendItem friend,
        Action onMessage,
        Action onVideoCall)
    {
        using var fonts = new AppFonts();
        using var dialog = CreateDialog("Thông tin bạn bè", 340, 284);
        int avatarSize = Scale(dialog, 68);

        using Bitmap avatar = ChatSampleData.CreateAvatarBitmap(
            friend.Initials,
            friend.AvatarColor,
            avatarSize,
            friend.IsOnline);

        var picAvatar = new PictureBox
        {
            Image = avatar,
            SizeMode = PictureBoxSizeMode.CenterImage,
            Location = new Point((dialog.ClientSize.Width - Scale(dialog, 80)) / 2, Scale(dialog, 20)),
            Size = new Size(Scale(dialog, 80), Scale(dialog, 76)),
            BackColor = AppPalette.Surface,
        };

        var lblName = new Label
        {
            Text = friend.Name,
            BackColor = AppPalette.Surface,
            Font = fonts.DialogTitle,
            ForeColor = AppPalette.TextPrimary,
            TextAlign = ContentAlignment.MiddleCenter,
            Location = new Point(Scale(dialog, 20), Scale(dialog, 104)),
            Size = new Size(dialog.ClientSize.Width - Scale(dialog, 40), Scale(dialog, 30)),
        };

        var lblHandle = new Label
        {
            Text = friend.Handle,
            BackColor = AppPalette.Surface,
            Font = fonts.Footnote,
            ForeColor = AppPalette.TextMuted,
            TextAlign = ContentAlignment.MiddleCenter,
            Location = new Point(Scale(dialog, 20), Scale(dialog, 134)),
            Size = new Size(dialog.ClientSize.Width - Scale(dialog, 40), Scale(dialog, 20)),
        };

        var lblStatus = new Label
        {
            Text = friend.StatusText,
            BackColor = AppPalette.Surface,
            Font = fonts.Caption,
            ForeColor = AppPalette.TextBody,
            TextAlign = ContentAlignment.MiddleCenter,
            Location = new Point(Scale(dialog, 20), Scale(dialog, 156)),
            Size = new Size(dialog.ClientSize.Width - Scale(dialog, 40), Scale(dialog, 20)),
        };

        int buttonHeight = Scale(dialog, 40);
        int buttonTop = dialog.ClientSize.Height - buttonHeight - Scale(dialog, 22);

        var btnMessage = new AppButton
        {
            Text = "Nhắn tin",
            Size = new Size(Scale(dialog, 130), buttonHeight),
            Location = new Point(Scale(dialog, 38), buttonTop),
        };
        ButtonSurface.ApplyPrimary(btnMessage, fonts.Button);
        btnMessage.Click += (_, _) =>
        {
            dialog.Close();
            onMessage();
        };

        var btnVideo = CreateSecondaryButton(dialog, fonts, "Gọi video", DialogResult.Cancel, Scale(dialog, 130));
        btnVideo.Location = new Point(dialog.ClientSize.Width - Scale(dialog, 168), buttonTop);
        btnVideo.Click += (_, _) =>
        {
            dialog.Close();
            onVideoCall();
        };

        dialog.Controls.AddRange([picAvatar, lblName, lblHandle, lblStatus, btnMessage, btnVideo]);
        dialog.ShowDialog(owner);
    }

    private static Form CreateDialog(string title, int width, int height)
    {
        var dialog = new Form
        {
            Text = title,
            AutoScaleMode = AutoScaleMode.Dpi,
            StartPosition = FormStartPosition.CenterParent,
            FormBorderStyle = FormBorderStyle.FixedDialog,
            MaximizeBox = false,
            MinimizeBox = false,
            ShowInTaskbar = false,
            BackColor = AppPalette.Surface,
        };
        ControlLayout.SetLogicalClientSize(dialog, width, height);

        return dialog;
    }

    private static Button CreateSecondaryButton(
        Control owner,
        AppFonts fonts,
        string text,
        DialogResult result,
        int width)
    {
        var button = new Button
        {
            Text = text,
            Font = fonts.Button,
            ForeColor = AppPalette.TextBody,
            BackColor = AppPalette.Surface,
            FlatStyle = FlatStyle.Flat,
            DialogResult = result,
            Cursor = Cursors.Hand,
            Size = new Size(width, Scale(owner, 38)),
        };
        button.FlatAppearance.BorderColor = AppPalette.Border;
        button.FlatAppearance.BorderSize = 1;
        ControlLayout.KeepRoundedCorners(button, 12);
        return button;
    }

    private static int Scale(Control control, int value) =>
        Math.Max(1, (int)Math.Round(value * control.DeviceDpi / 96d));
}
