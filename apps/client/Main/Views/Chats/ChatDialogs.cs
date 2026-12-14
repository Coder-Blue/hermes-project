using client.Components.Buttons;
using client.Components.Layouts;
using client.Core.Theme;

namespace client.Main.Views.Chats;

internal static class ChatDialogs
{
    public static void ShowProfileDialog(
        IWin32Window owner,
        ChatConversation conversation,
        Action onStartVideoCall)
    {
        using var fonts = new AppFonts();
        using var dialog = CreateDialog("Thông tin cá nhân", 360, 348);
        int avatarSize = Scale(dialog, 72);

        using Bitmap avatar = ChatSampleData.CreateAvatarBitmap(
            conversation.Initials,
            conversation.AvatarColor,
            avatarSize,
            conversation.IsOnline);

        var picAvatar = new PictureBox
        {
            Image = avatar,
            Size = new Size(Scale(dialog, 76), Scale(dialog, 76)),
            Location = new Point((dialog.ClientSize.Width - Scale(dialog, 76)) / 2, Scale(dialog, 20)),
            SizeMode = PictureBoxSizeMode.CenterImage,
            BackColor = AppPalette.Surface,
        };

        var lblName = new Label
        {
            Text = conversation.Name,
            BackColor = AppPalette.Surface,
            Font = fonts.DialogTitle,
            ForeColor = AppPalette.TextPrimary,
            TextAlign = ContentAlignment.MiddleCenter,
            Location = new Point(Scale(dialog, 20), Scale(dialog, 104)),
            Size = new Size(dialog.ClientSize.Width - Scale(dialog, 40), Scale(dialog, 30)),
        };

        var lblHandle = new Label
        {
            Text = $"{conversation.UsernameHandle} · {conversation.StatusText}",
            BackColor = AppPalette.Surface,
            Font = fonts.Footnote,
            ForeColor = AppPalette.TextMuted,
            TextAlign = ContentAlignment.MiddleCenter,
            Location = new Point(Scale(dialog, 20), Scale(dialog, 134)),
            Size = new Size(dialog.ClientSize.Width - Scale(dialog, 40), Scale(dialog, 20)),
        };

        var lblBio = new Label
        {
            Text = $"Giới thiệu: {conversation.Bio}\n\nSở thích: {conversation.Interests}",
            Font = fonts.Body,
            ForeColor = AppPalette.TextBody,
            BackColor = AppPalette.Surface,
            Location = new Point(Scale(dialog, 24), Scale(dialog, 166)),
            Size = new Size(dialog.ClientSize.Width - Scale(dialog, 48), Scale(dialog, 92)),
        };

        int buttonWidth = Scale(dialog, 146);
        int buttonHeight = Scale(dialog, 42);
        int buttonTop = dialog.ClientSize.Height - buttonHeight - Scale(dialog, 24);

        var btnMessage = new Button
        {
            Text = "Nhắn tin",
            Font = fonts.Button,
            ForeColor = AppPalette.Primary,
            BackColor = AppPalette.Surface,
            FlatStyle = FlatStyle.Flat,
            Size = new Size(buttonWidth, buttonHeight),
            Location = new Point(Scale(dialog, 24), buttonTop),
            Cursor = Cursors.Hand,
        };
        btnMessage.FlatAppearance.BorderColor = AppPalette.Border;
        btnMessage.FlatAppearance.BorderSize = 1;
        btnMessage.Click += (_, _) => dialog.Close();

        var btnVideo = new AppButton
        {
            Text = "Gọi video",
            Size = new Size(buttonWidth, buttonHeight),
            Location = new Point(dialog.ClientSize.Width - buttonWidth - Scale(dialog, 24), buttonTop),
        };
        ButtonSurface.ApplyPrimary(btnVideo, fonts.Button);
        btnVideo.Click += (_, _) =>
        {
            dialog.Close();
            onStartVideoCall();
        };

        dialog.Controls.AddRange([picAvatar, lblName, lblHandle, lblBio, btnMessage, btnVideo]);
        dialog.ShowDialog(owner);
    }

    public static string? PromptText(IWin32Window owner, string title, string prompt, string initialValue)
    {
        using var fonts = new AppFonts();
        using var dialog = CreateDialog(title, 380, 176);

        var lblPrompt = new Label
        {
            Text = prompt,
            BackColor = AppPalette.Surface,
            Font = fonts.Body,
            ForeColor = AppPalette.TextBody,
            Location = new Point(Scale(dialog, 16), Scale(dialog, 18)),
            Size = new Size(dialog.ClientSize.Width - Scale(dialog, 32), Scale(dialog, 22)),
        };
        var txtValue = new TextBox
        {
            Text = initialValue,
            Font = fonts.Body,
            ForeColor = AppPalette.TextPrimary,
            BackColor = AppPalette.SurfaceMuted,
            BorderStyle = BorderStyle.FixedSingle,
            Location = new Point(Scale(dialog, 16), Scale(dialog, 46)),
            Size = new Size(dialog.ClientSize.Width - Scale(dialog, 32), Scale(dialog, 30)),
        };

        int buttonHeight = Scale(dialog, 36);
        int buttonTop = dialog.ClientSize.Height - buttonHeight - Scale(dialog, 18);

        var btnOk = new AppButton
        {
            Text = "Lưu",
            DialogResult = DialogResult.OK,
            Size = new Size(Scale(dialog, 92), buttonHeight),
            Location = new Point(dialog.ClientSize.Width - Scale(dialog, 200), buttonTop),
        };
        ButtonSurface.ApplyPrimary(btnOk, fonts.Button);

        var btnCancel = new Button
        {
            Text = "Hủy",
            Font = fonts.Body,
            ForeColor = AppPalette.TextMuted,
            BackColor = AppPalette.Surface,
            FlatStyle = FlatStyle.Flat,
            DialogResult = DialogResult.Cancel,
            Size = new Size(Scale(dialog, 92), buttonHeight),
            Location = new Point(dialog.ClientSize.Width - Scale(dialog, 104), buttonTop),
            Cursor = Cursors.Hand,
        };
        btnCancel.FlatAppearance.BorderSize = 0;

        dialog.AcceptButton = btnOk;
        dialog.CancelButton = btnCancel;
        dialog.Controls.AddRange([lblPrompt, txtValue, btnOk, btnCancel]);

        return dialog.ShowDialog(owner) == DialogResult.OK ? txtValue.Text.Trim() : null;
    }

    public static ChatConversation? PromptForwardTarget(
        IWin32Window owner,
        List<ChatConversation> candidates)
    {
        using var fonts = new AppFonts();
        using var dialog = CreateDialog("Chuyển tiếp tin nhắn", 340, 260);

        var lblPrompt = new Label
        {
            Text = "Chọn đoạn chat muốn chuyển tiếp:",
            BackColor = AppPalette.Surface,
            Font = fonts.Body,
            ForeColor = AppPalette.TextBody,
            Location = new Point(Scale(dialog, 16), Scale(dialog, 16)),
            Size = new Size(dialog.ClientSize.Width - Scale(dialog, 32), Scale(dialog, 22)),
        };
        var list = new ListBox
        {
            Font = fonts.Body,
            ForeColor = AppPalette.TextPrimary,
            BackColor = AppPalette.Surface,
            BorderStyle = BorderStyle.FixedSingle,
            Location = new Point(Scale(dialog, 16), Scale(dialog, 44)),
            Size = new Size(dialog.ClientSize.Width - Scale(dialog, 32), Scale(dialog, 138)),
            DisplayMember = nameof(ChatConversation.Name),
        };
        foreach (ChatConversation candidate in candidates)
        {
            list.Items.Add(candidate);
        }

        if (list.Items.Count > 0)
        {
            list.SelectedIndex = 0;
        }

        int buttonHeight = Scale(dialog, 36);
        int buttonTop = dialog.ClientSize.Height - buttonHeight - Scale(dialog, 18);

        var btnSend = new AppButton
        {
            Text = "Chuyển tiếp",
            DialogResult = DialogResult.OK,
            Size = new Size(Scale(dialog, 116), buttonHeight),
            Location = new Point(dialog.ClientSize.Width - Scale(dialog, 224), buttonTop),
        };
        ButtonSurface.ApplyPrimary(btnSend, fonts.Button);

        var btnCancel = new Button
        {
            Text = "Hủy",
            Font = fonts.Body,
            ForeColor = AppPalette.TextMuted,
            BackColor = AppPalette.Surface,
            FlatStyle = FlatStyle.Flat,
            DialogResult = DialogResult.Cancel,
            Size = new Size(Scale(dialog, 84), buttonHeight),
            Location = new Point(dialog.ClientSize.Width - Scale(dialog, 100), buttonTop),
            Cursor = Cursors.Hand,
        };
        btnCancel.FlatAppearance.BorderSize = 0;

        dialog.AcceptButton = btnSend;
        dialog.CancelButton = btnCancel;
        dialog.Controls.AddRange([lblPrompt, list, btnSend, btnCancel]);

        return dialog.ShowDialog(owner) == DialogResult.OK ? list.SelectedItem as ChatConversation : null;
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

    private static int Scale(Control control, int value) =>
        Math.Max(1, (int)Math.Round(value * control.DeviceDpi / 96d));
}
