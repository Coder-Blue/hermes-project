using System.ComponentModel;
using client.Components.Dialogs;
using client.Core;
using client.Core.Theme;

namespace client.Main.Views.Chats;

public partial class ChatsView : UserControl
{
    private readonly AppFonts fonts = new();
    private readonly List<ChatConversation> conversations;
    private readonly List<Image> dynamicImages = [];
    private ChatConversation activeConversation;
    private int lastFeedWidth;
    private bool resourcesDisposed;

    private Bitmap? searchIcon;
    private Bitmap? videoIcon;
    private Bitmap? infoIcon;
    private Bitmap? pinIcon;
    private Bitmap? paperclipIcon;
    private Bitmap? imageIcon;
    private Bitmap? smileIcon;
    private Bitmap? sendIcon;
    private Bitmap? bellIcon;
    private Bitmap? bellOffIcon;
    private Bitmap? userIcon;
    private Bitmap? quickSearchIcon;
    private Bitmap? chevronDownIcon;

    public ChatsView()
    {
        InitializeComponent();
        conversations = ChatSampleData.CreateSampleConversations();
        activeConversation = conversations[0];

        LoadSvgIcons();
        ConfigureTooltips();
        ApplyCustomLayoutStyles();
        RenderConversationList();
        LoadActiveConversation();
    }

    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    internal Action<string, string>? ShowDialogOverride { get; set; }

    internal string ActiveConversationLastPreview => activeConversation.LastPreview;

    internal string[] GetVisibleInfoSectionTitles() =>
        pnlInfoSections.Controls
            .OfType<Panel>()
            .Reverse()
            .Select(panel => panel.Tag as string)
            .Where(title => !string.IsNullOrWhiteSpace(title))
            .Select(title => title!)
            .ToArray();

    internal void SelectConversationByName(string conversationName)
    {
        ChatConversation? match = conversations.FirstOrDefault(
            conversation => string.Equals(conversation.Name, conversationName, StringComparison.OrdinalIgnoreCase));

        if (match is not null)
        {
            SelectConversation(match);
        }
    }

    internal void ApplyCustomLayoutStyles()
    {
        BackColor = AppPalette.Border;

        pnlConversationList.BackColor = AppPalette.Surface;
        pnlConversationsHeader.BackColor = AppPalette.Surface;
        lblConversationsTitle.BackColor = AppPalette.Surface;
        pnlSearchHost.BackColor = AppPalette.Surface;
        pnlConversationItems.BackColor = AppPalette.Surface;
        EnableVerticalOnlyScroll(pnlConversationItems);

        pnlChatArea.BackColor = AppPalette.Surface;
        pnlChatHeader.BackColor = AppPalette.Surface;
        picActiveAvatar.BackColor = AppPalette.Surface;
        pnlActiveHeaderText.BackColor = AppPalette.Surface;
        lblActiveChatName.BackColor = AppPalette.Surface;
        lblActiveChatStatus.BackColor = AppPalette.Surface;
        flpChatHeaderActions.BackColor = AppPalette.Surface;
        btnVideoCall.BackColor = AppPalette.Surface;
        btnVideoCall.FlatAppearance.MouseOverBackColor = AppPalette.PrimarySoft;
        UpdateInfoButtonHighlight();

        pnlPinnedMessage.BackColor = AppPalette.SurfaceMuted;
        picPinIcon.BackColor = AppPalette.SurfaceMuted;
        lblPinnedText.BackColor = AppPalette.SurfaceMuted;

        pnlMessageFeed.BackColor = AppPalette.Surface;
        EnableVerticalOnlyScroll(pnlMessageFeed);

        pnlMessageInput.BackColor = AppPalette.Surface;
        tblMessageInput.BackColor = AppPalette.Surface;
        btnAttachFile.BackColor = AppPalette.Surface;
        btnSendImage.BackColor = AppPalette.Surface;
        btnEmoji.BackColor = AppPalette.Surface;
        btnSend.BackColor = AppPalette.Surface;

        pnlChatInfo.BackColor = AppPalette.Surface;
        pnlInfoSummary.BackColor = AppPalette.Surface;
        picInfoAvatar.BackColor = AppPalette.Surface;
        lblInfoName.BackColor = AppPalette.Surface;
        lblInfoStatus.BackColor = AppPalette.Surface;
        flpQuickActions.BackColor = AppPalette.Surface;
        pnlInfoSections.BackColor = AppPalette.Surface;
        EnableVerticalOnlyScroll(pnlChatInfo);

        lblConversationsTitle.Font = fonts.Brand;
        lblConversationsTitle.ForeColor = AppPalette.TextPrimary;

        lblActiveChatName.Font = fonts.BodyStrong;
        lblActiveChatName.ForeColor = AppPalette.TextPrimary;
        lblActiveChatStatus.Font = fonts.Caption;
        lblActiveChatStatus.ForeColor = AppPalette.TextMuted;

        lblPinnedText.Font = fonts.Caption;
        lblPinnedText.ForeColor = AppPalette.TextBody;

        lblInfoName.Font = fonts.BodyStrong;
        lblInfoName.ForeColor = AppPalette.TextPrimary;
        lblInfoStatus.Font = fonts.Caption;
        lblInfoStatus.ForeColor = AppPalette.TextMuted;

        StyleIconButton(btnVideoCall, 20);
        StyleIconButton(btnChatInfo, 20);
        StyleIconButton(btnAttachFile, 18);
        StyleIconButton(btnSendImage, 18);
        StyleIconButton(btnEmoji, 18);
        StyleIconButton(btnSend, 20);
        UpdateInfoButtonHighlight();

        pnlConversationList.Paint -= DrawRightBorder;
        pnlConversationList.Paint += DrawRightBorder;
        pnlChatInfo.Paint -= DrawLeftBorder;
        pnlChatInfo.Paint += DrawLeftBorder;
        pnlChatHeader.Paint -= DrawBottomBorder;
        pnlChatHeader.Paint += DrawBottomBorder;
        pnlPinnedMessage.Paint -= DrawBottomBorder;
        pnlPinnedMessage.Paint += DrawBottomBorder;
        pnlMessageInput.Paint -= DrawTopBorder;
        pnlMessageInput.Paint += DrawTopBorder;

        // Re-render dynamic lists so theme passes never leave stale colors or widths.
        if (conversations is not null)
        {
            RenderConversationList();
            RenderMessageFeed();
            RenderInfoSidebar();
        }
    }

    private void ReloadSvgIcons()
    {
        DisposeIcons();
        LoadSvgIcons();
    }

    private void LoadSvgIcons()
    {
        searchIcon = SvgIconHelper.LoadIcon("search.svg", Scale(20), AppPalette.TextMuted);
        videoIcon = SvgIconHelper.LoadIcon("video.svg", Scale(22), AppPalette.Primary);
        infoIcon = SvgIconHelper.LoadIcon("info.svg", Scale(22), AppPalette.Primary);
        pinIcon = SvgIconHelper.LoadIcon("pin.svg", Scale(16), AppPalette.Primary);
        paperclipIcon = SvgIconHelper.LoadIcon("paperclip.svg", Scale(20), AppPalette.Primary);
        imageIcon = SvgIconHelper.LoadIcon("image.svg", Scale(20), AppPalette.Primary);
        smileIcon = SvgIconHelper.LoadIcon("smile.svg", Scale(20), AppPalette.Primary);
        sendIcon = SvgIconHelper.LoadIcon("send.svg", Scale(20), AppPalette.Primary);
        bellIcon = SvgIconHelper.LoadIcon("bell.svg", Scale(20), AppPalette.TextPrimary);
        bellOffIcon = SvgIconHelper.LoadIcon("bell-off.svg", Scale(20), AppPalette.TextPrimary);
        userIcon = SvgIconHelper.LoadIcon("user.svg", Scale(20), AppPalette.TextPrimary);
        quickSearchIcon = SvgIconHelper.LoadIcon("search.svg", Scale(20), AppPalette.TextPrimary);
        chevronDownIcon = SvgIconHelper.LoadIcon("chevron-down.svg", Scale(16), AppPalette.TextMuted);

        txtSearchChats.LeadingIcon = searchIcon;
        btnVideoCall.Image = videoIcon;
        btnChatInfo.Image = infoIcon;
        picPinIcon.Image = pinIcon;
        btnAttachFile.Image = paperclipIcon;
        btnSendImage.Image = imageIcon;
        btnEmoji.Image = smileIcon;
        btnSend.Image = sendIcon;
    }

    private void ConfigureTooltips()
    {
        tipChats.SetToolTip(btnVideoCall, "Gọi video");
        tipChats.SetToolTip(btnChatInfo, "Thông tin đoạn chat");
        tipChats.SetToolTip(btnAttachFile, "Đính kèm tệp");
        tipChats.SetToolTip(btnSendImage, "Gửi hình ảnh");
        tipChats.SetToolTip(btnEmoji, "Biểu tượng cảm xúc");
        tipChats.SetToolTip(btnSend, "Gửi");
    }

    private void SelectConversation(ChatConversation conversation)
    {
        activeConversation = conversation;
        RenderConversationList();
        LoadActiveConversation();
    }

    private void LoadActiveConversation()
    {
        lblActiveChatName.Text = activeConversation.Name;
        lblActiveChatStatus.Text = activeConversation.StatusText;
        int avatarSize = Scale(42);
        picActiveAvatar.Size = new Size(avatarSize, avatarSize);
        picActiveAvatar.Image = TrackImage(
            ChatAvatarFactory.Create(activeConversation.Initials, activeConversation.AvatarColor, avatarSize, activeConversation.IsOnline));

        bool hasPin = !string.IsNullOrWhiteSpace(activeConversation.PinnedContent);
        pnlPinnedMessage.Visible = hasPin;
        if (hasPin)
        {
            lblPinnedText.Text = $"Ghim bởi {activeConversation.PinnedSender}: {activeConversation.PinnedContent}";
        }

        RenderMessageFeed();
        RenderInfoSidebar();
    }

    private void SendCurrentMessage()
    {
        string text = txtMessage.Text.Trim();
        if (string.IsNullOrWhiteSpace(text))
        {
            return;
        }

        foreach (ChatMessage existing in activeConversation.Messages)
        {
            if (existing.IsOutgoing)
            {
                existing.DeliveryStatus = null;
            }
        }

        activeConversation.Messages.Add(new ChatMessage
        {
            SenderName = "Bạn",
            SenderInitials = "BN",
            SenderAvatarColor = AppPalette.Primary,
            IsOutgoing = true,
            Text = text,
            DeliveryStatus = "Đã gửi",
        });

        activeConversation.LastPreview = $"Bạn: {text}";
        activeConversation.Timestamp = "Vừa xong";
        txtMessage.Text = string.Empty;

        RenderConversationList();
        RenderMessageFeed();
    }

    private void UpdateInfoButtonHighlight()
    {
        btnChatInfo.BackColor = pnlChatInfo.Visible ? AppPalette.PrimarySoft : AppPalette.Surface;
        btnChatInfo.FlatAppearance.MouseOverBackColor = AppPalette.PrimarySoft;
    }

    private void txtSearchChats_TextChanged(object? sender, EventArgs e) => RenderConversationList();

    private void btnVideoCall_Click(object? sender, EventArgs e) =>
        ShowInfoDialog($"Đang bắt đầu cuộc gọi video với {activeConversation.Name}...", "Gọi video");

    private void btnChatInfo_Click(object? sender, EventArgs e)
    {
        pnlChatInfo.Visible = !pnlChatInfo.Visible;
        UpdateInfoButtonHighlight();
        PerformLayout();
        RenderMessageFeed();
    }

    private void btnAttachFile_Click(object? sender, EventArgs e) =>
        ShowInfoDialog("Tính năng đính kèm tệp sẽ được kết nối sau.", "Đính kèm tệp");

    private void btnSendImage_Click(object? sender, EventArgs e) =>
        ShowInfoDialog("Tính năng gửi hình ảnh sẽ được kết nối sau.", "Gửi hình ảnh");

    private void btnEmoji_Click(object? sender, EventArgs e) =>
        ShowInfoDialog("Bảng biểu tượng cảm xúc sẽ được kết nối sau.", "Biểu tượng cảm xúc");

    private void btnSend_Click(object? sender, EventArgs e) => SendCurrentMessage();

    private void txtMessage_KeyDown(object? sender, KeyEventArgs e)
    {
        if (e.KeyCode == Keys.Enter && !e.Shift)
        {
            e.SuppressKeyPress = true;
            SendCurrentMessage();
        }
    }

    private void pnlMessageFeed_Resize(object? sender, EventArgs e)
    {
        if (!IsHandleCreated || !Visible)
        {
            return;
        }

        int width = pnlMessageFeed.ClientSize.Width;
        if (width == lastFeedWidth)
        {
            return;
        }

        lastFeedWidth = width;
        RenderMessageFeed();
    }

    private void ShowInfoDialog(string message, string title)
    {
        if (ShowDialogOverride is not null)
        {
            ShowDialogOverride(message, title);
            return;
        }

        AppDialog.ShowInfo(this, title, message);
    }

    private void DisposeManagedResources()
    {
        if (resourcesDisposed)
        {
            return;
        }

        resourcesDisposed = true;

        txtSearchChats.LeadingIcon = null;
        btnVideoCall.Image = null;
        btnChatInfo.Image = null;
        picPinIcon.Image = null;
        btnAttachFile.Image = null;
        btnSendImage.Image = null;
        btnEmoji.Image = null;
        btnSend.Image = null;
        picActiveAvatar.Image = null;
        picInfoAvatar.Image = null;

        DisposeIcons();
    }

    private void DisposeAfterControls()
    {
        foreach (Image image in dynamicImages)
        {
            image.Dispose();
        }

        dynamicImages.Clear();
        fonts.Dispose();
    }

    private void DisposeIcons()
    {
        txtSearchChats.LeadingIcon = null;
        btnVideoCall.Image = null;
        btnChatInfo.Image = null;
        picPinIcon.Image = null;
        btnAttachFile.Image = null;
        btnSendImage.Image = null;
        btnEmoji.Image = null;
        btnSend.Image = null;

        searchIcon?.Dispose();
        videoIcon?.Dispose();
        infoIcon?.Dispose();
        pinIcon?.Dispose();
        paperclipIcon?.Dispose();
        imageIcon?.Dispose();
        smileIcon?.Dispose();
        sendIcon?.Dispose();
        bellIcon?.Dispose();
        bellOffIcon?.Dispose();
        userIcon?.Dispose();
        quickSearchIcon?.Dispose();
        chevronDownIcon?.Dispose();
    }
}
