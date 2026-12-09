using client.Components.Layouts;

namespace client.Main.Views.Chats;

partial class ChatsView
{
    private void Composer_SizeChanged(object? sender, EventArgs e) => LayoutComposerInput();

    private void ApplyRoundedIconButtons()
    {
        foreach (Button button in new[] { btnVideoCall, btnChatInfo, btnAttach, btnVoice, btnEmoji, btnSend })
        {
            button.FlatAppearance.MouseOverBackColor = SelectedItemBgColor;
            button.FlatAppearance.MouseDownBackColor = Color.FromArgb(224, 231, 255);
            ControlLayout.KeepRoundedCorners(button, 12);
        }

        btnCancelReply.FlatAppearance.MouseOverBackColor = QuickBtnBgColor;
        btnCancelReply.FlatAppearance.MouseDownBackColor = SelectedItemBgColor;
        ControlLayout.KeepRoundedCorners(btnCancelReply, 8);
    }

    private void LayoutComposerInput()
    {
        if (txtMessage is null || pnlComposerInput is null)
        {
            return;
        }

        int height = Math.Max(Scale(44), pnlComposerInput.ClientSize.Height - Scale(4));
        int buttonCenter = btnAttach.Top + (btnAttach.Height / 2);
        int y = Math.Max(0, buttonCenter - pnlComposerInput.Top - (height / 2));
        int width = Math.Max(0, pnlComposerInput.ClientSize.Width - Scale(20));
        txtMessage.Bounds = new Rectangle(Scale(10), y, width, height);

        int placeholderHeight = Math.Max(
            Scale(32),
            TextRenderer.MeasureText("Ag", lblComposerPlaceholder.Font).Height + Scale(6));
        lblComposerPlaceholder.Bounds = new Rectangle(
            Scale(12),
            Math.Max(0, (pnlComposerInput.ClientSize.Height - placeholderHeight) / 2),
            Math.Max(0, pnlComposerInput.ClientSize.Width - Scale(24)),
            placeholderHeight);
        UpdateComposerPlaceholder();
    }

    private void UpdateComposerPlaceholder()
    {
        if (lblComposerPlaceholder is not null)
        {
            lblComposerPlaceholder.Visible = txtMessage.TextLength == 0;
        }
    }
}
