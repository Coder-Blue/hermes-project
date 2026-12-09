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

    private void ApplyChatSearchStyles()
    {
        pnlChatSearchBox.BackColor = QuickBtnBgColor;
        picChatSearch.BackColor = QuickBtnBgColor;
        txtSearchChats.BackColor = QuickBtnBgColor;
        txtSearchChats.ForeColor = HeadingColor;
        txtSearchChats.Font = bodyFont;
        lblChatSearchPlaceholder.BackColor = QuickBtnBgColor;
        lblChatSearchPlaceholder.Font = bodyFont;
        lblChatSearchPlaceholder.ForeColor = MutedTextColor;
        ControlLayout.KeepRoundedCorners(pnlChatSearchBox, 12);
        pnlChatSearchBox.SizeChanged -= ChatSearch_Resize;
        pnlChatSearchBox.SizeChanged += ChatSearch_Resize;
        LayoutChatSearchBox();
    }

    private void ChatSearch_Resize(object? sender, EventArgs e) => LayoutChatSearchBox();

    private void LayoutChatSearchBox()
    {
        if (txtSearchChats is null || pnlChatSearchBox is null)
        {
            return;
        }

        int textHeight = Math.Max(Scale(20), TextRenderer.MeasureText("Ag", bodyFont).Height);
        int left = picChatSearch.Width + Scale(4);
        int width = Math.Max(0, pnlChatSearchBox.ClientSize.Width - left - Scale(8));
        txtSearchChats.Bounds = new Rectangle(
            left,
            Math.Max(0, (pnlChatSearchBox.ClientSize.Height - textHeight) / 2) - Scale(2),
            width,
            textHeight);

        lblChatSearchPlaceholder.Bounds = txtSearchChats.Bounds;
        UpdateChatSearchPlaceholder();
    }

    private void UpdateChatSearchPlaceholder()
    {
        if (lblChatSearchPlaceholder is not null)
        {
            lblChatSearchPlaceholder.Visible = txtSearchChats.TextLength == 0;
        }
    }

    protected override void OnLoad(EventArgs e)
    {
        base.OnLoad(e);
        RenderInfoSidebar();
    }

    private void RefreshInfoSidebarIfReady()
    {
        if (IsHandleCreated)
        {
            RenderInfoSidebar();
        }
    }
}
