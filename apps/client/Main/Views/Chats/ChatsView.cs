using System.ComponentModel;
using client.Components.Dialogs;
using client.Components.Layouts;
using client.Core;
using client.Core.Theme;

namespace client.Main.Views.Chats;

public partial class ChatsView : UserControl
{
    private static readonly Color BorderLineColor = Color.FromArgb(226, 232, 240);
    private static readonly Color SoftSurfaceColor = Color.FromArgb(248, 250, 252);
    private static readonly Color SelectedItemBgColor = Color.FromArgb(238, 242, 255);
    private static readonly Color IncomingBubbleColor = Color.FromArgb(241, 245, 249);
    private static readonly Color ReplyQuoteBgColor = Color.FromArgb(241, 245, 249);
    private static readonly Color OutgoingBubbleColor = Color.FromArgb(63, 81, 181);
    private static readonly Color PrimaryAccentColor = Color.FromArgb(63, 81, 181);
    private static readonly Color DangerRedColor = Color.FromArgb(220, 38, 38);
    private static readonly Color HeadingColor = Color.FromArgb(26, 32, 44);
    private static readonly Color MutedTextColor = Color.FromArgb(100, 116, 139);
    private static readonly Color QuickBtnBgColor = Color.FromArgb(241, 245, 249);
    private static readonly Color HighlightRowBgColor = Color.FromArgb(254, 249, 195);

    private readonly List<ChatConversation> conversations;
    private readonly List<Image> dynamicImages = [];
    private readonly Dictionary<string, Bitmap> icons = new(StringComparer.OrdinalIgnoreCase);
    private readonly Dictionary<string, Control> messageRowLookup = new(StringComparer.Ordinal);
    private readonly HashSet<string> expandedSections = new(StringComparer.Ordinal);

    private ChatConversation activeConversation;
    private ChatMessage? replyingToMessage;
    private bool isRecordingVoice;
    private bool isRenderingFeed;

    private Panel pnlFeedTopMask = null!;
    private Label lblComposerPlaceholder = null!;
    private Label lblChatSearchPlaceholder = null!;
    private Label lblReplyBannerTitle = null!;
    private Label lblReplyBannerSnippet = null!;
    private Button btnCancelReply = null!;
    private Label lblVoiceRecording = null!;
    private Label lblE2eeText = null!;
    private PictureBox picE2eeLock = null!;
    private Panel pnlSearchHeader = null!;
    private Label lblSearchTitle = null!;
    private Panel pnlSearchHostRow = null!;
    private Panel pnlSearchBox = null!;
    private PictureBox picSearchIcon = null!;
    private Button btnClearSearch = null!;
    private TextBox txtSearchMessages = null!;
    private Label lblSearchCount = null!;
    private Panel pnlSearchResults = null!;
    private Button btnCloseSearch = null!;

    private Font? titleFont;
    private Font? searchTitleFont;
    private Font? nameBoldFont;
    private Font? bodyFont;
    private Font? composerFont;
    private Font? italicMutedFont;
    private Font? smallMutedFont;
    private Font? tinyMutedFont;
    private Font? sectionFont;

    private bool resourcesDisposed;

    public ChatsView()
    {
        InitializeComponent();
        DoubleBuffered = true;
        conversations = ChatSampleData.CreateSampleConversations();
        activeConversation = conversations[0];

        LoadSvgIcons();
        BuildBannerAndSearchPanels();
        ConfigureTooltips();
        ApplyCustomLayoutStyles();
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
            c => string.Equals(c.Name, conversationName, StringComparison.OrdinalIgnoreCase));
        if (match is not null)
        {
            SelectConversation(match);
        }
    }

    internal void StartReplyToMessageAt(int index)
    {
        if (index >= 0 && index < activeConversation.Messages.Count)
        {
            StartReplyToMessage(activeConversation.Messages[index]);
        }
    }

    internal void ToggleReactionAt(int index, string reaction)
    {
        if (index >= 0 && index < activeConversation.Messages.Count)
        {
            ToggleMessageReaction(activeConversation.Messages[index], reaction);
        }
    }

    internal string? GetMessageReactionAt(int index) =>
        index >= 0 && index < activeConversation.Messages.Count ? activeConversation.Messages[index].Reaction : null;

    internal void PinMessageAt(int index)
    {
        if (index >= 0 && index < activeConversation.Messages.Count)
        {
            PinMessage(activeConversation.Messages[index]);
        }
    }

    internal void RecallMessageAt(int index)
    {
        if (index >= 0 && index < activeConversation.Messages.Count)
        {
            RecallMessage(activeConversation.Messages[index]);
        }
    }

    internal string GetMessageTextAt(int index) =>
        index >= 0 && index < activeConversation.Messages.Count ? activeConversation.Messages[index].Text : string.Empty;

    internal void ApplyCustomLayoutStyles()
    {
        EnsureFonts();

        BackColor = BorderLineColor;
        pnlConversationList.BackColor = Color.White;
        pnlConversationsHeader.BackColor = Color.White;
        lblConversationsTitle.BackColor = Color.White;
        pnlSearchHost.BackColor = Color.White;
        ApplyChatSearchStyles();
        pnlConversationItems.BackColor = Color.White;
        EnableVerticalOnlyScroll(pnlConversationItems);

        pnlChatArea.BackColor = Color.White;
        pnlChatHeader.BackColor = Color.White;
        picActiveAvatar.BackColor = Color.White;
        pnlActiveHeaderText.BackColor = Color.White;
        lblActiveChatName.BackColor = Color.White;
        lblActiveChatStatus.BackColor = Color.White;
        flpChatHeaderActions.BackColor = Color.White;
        btnVideoCall.BackColor = QuickBtnBgColor;
        btnVideoCall.FlatAppearance.MouseOverBackColor = QuickBtnBgColor;
        UpdateInfoButtonHighlight();

        pnlPinnedMessage.BackColor = SoftSurfaceColor;
        picPinIcon.BackColor = SoftSurfaceColor;
        lblPinnedText.BackColor = SoftSurfaceColor;

        pnlMessageFeed.BackColor = Color.White;
        EnableVerticalOnlyScroll(pnlMessageFeed);
        if (pnlFeedTopMask is not null)
        {
            pnlFeedTopMask.BackColor = Color.White;
            PositionFeedTopMask();
        }

        pnlReplyBanner.BackColor = SoftSurfaceColor;
        lblReplyBannerTitle.BackColor = SoftSurfaceColor;
        lblReplyBannerSnippet.BackColor = SoftSurfaceColor;
        btnCancelReply.BackColor = SoftSurfaceColor;

        Color voiceBannerBg = Color.FromArgb(254, 242, 242);
        pnlVoiceBanner.BackColor = voiceBannerBg;
        lblVoiceRecording.BackColor = voiceBannerBg;

        pnlMessageInput.BackColor = Color.White;
        tblMessageInput.BackColor = Color.White;
        pnlComposerInput.BackColor = QuickBtnBgColor;
        txtMessage.BackColor = QuickBtnBgColor;
        txtMessage.Font = composerFont;
        lblComposerPlaceholder.BackColor = QuickBtnBgColor;
        lblComposerPlaceholder.Font = composerFont;
        lblComposerPlaceholder.ForeColor = MutedTextColor;
        ControlLayout.KeepRoundedCorners(pnlComposerInput, 12);
        pnlComposerInput.SizeChanged -= Composer_SizeChanged;
        pnlComposerInput.SizeChanged += Composer_SizeChanged;
        tblMessageInput.SizeChanged -= Composer_SizeChanged;
        tblMessageInput.SizeChanged += Composer_SizeChanged;
        LayoutComposerInput();
        btnAttach.BackColor = QuickBtnBgColor;
        btnAttach.Enabled = false;
        btnVoice.BackColor = isRecordingVoice ? Color.FromArgb(254, 226, 226) : QuickBtnBgColor;
        btnVoice.Enabled = false;
        btnEmoji.BackColor = QuickBtnBgColor;
        btnSend.BackColor = QuickBtnBgColor;

        pnlChatInfo.BackColor = Color.White;
        pnlInfoDetails.BackColor = Color.White;
        pnlInfoSummary.BackColor = Color.White;
        picInfoAvatar.BackColor = Color.White;
        lblInfoName.BackColor = Color.White;
        lblInfoHandle.BackColor = Color.White;
        lblInfoStatus.BackColor = Color.White;
        flpQuickActions.BackColor = Color.White;
        pnlInfoSections.BackColor = Color.White;
        EnableVerticalOnlyScroll(pnlInfoDetails);
        ApplySearchAndBadgeStyles();

        lblConversationsTitle.Font = titleFont;
        lblConversationsTitle.ForeColor = HeadingColor;
        lblActiveChatName.Font = nameBoldFont;
        lblActiveChatName.ForeColor = HeadingColor;
        lblActiveChatStatus.Font = smallMutedFont;
        lblActiveChatStatus.ForeColor = MutedTextColor;
        lblPinnedText.Font = smallMutedFont;
        lblPinnedText.ForeColor = HeadingColor;
        lblInfoName.Font = nameBoldFont;
        lblInfoName.ForeColor = HeadingColor;
        lblInfoHandle.Font = smallMutedFont;
        lblInfoHandle.ForeColor = MutedTextColor;
        lblInfoStatus.Font = smallMutedFont;
        lblInfoStatus.ForeColor = MutedTextColor;
        lblReplyBannerTitle.Font = sectionFont;
        lblReplyBannerTitle.ForeColor = HeadingColor;
        lblReplyBannerSnippet.Font = smallMutedFont;
        lblReplyBannerSnippet.ForeColor = MutedTextColor;
        lblVoiceRecording.Font = smallMutedFont;
        lblVoiceRecording.ForeColor = DangerRedColor;
        ApplyRoundedIconButtons();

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

        RefreshInfoSidebarIfReady();
    }

    private void EnsureFonts()
    {
        titleFont ??= AppTypeface.Create(14F, FontStyle.Bold);
        searchTitleFont ??= AppTypeface.Create(11F, FontStyle.Bold);
        nameBoldFont ??= AppTypeface.Create(9.5F, FontStyle.Bold);
        bodyFont ??= AppTypeface.Create(9.5F, FontStyle.Regular);
        composerFont ??= AppTypeface.Create(11F, FontStyle.Regular);
        italicMutedFont ??= AppTypeface.Create(9.2F, FontStyle.Italic);
        smallMutedFont ??= AppTypeface.Create(8.2F, FontStyle.Regular);
        tinyMutedFont ??= AppTypeface.Create(7.6F, FontStyle.Regular);
        sectionFont ??= AppTypeface.Create(9F, FontStyle.Bold);
    }

    private void LoadSvgIcons()
    {
        AddIcon("search-muted", "search.svg", 22, MutedTextColor);
        AddIcon("video", "video.svg", 26, PrimaryAccentColor);
        AddIcon("info", "info.svg", 26, PrimaryAccentColor);
        AddIcon("pin-accent", "pin.svg", 22, PrimaryAccentColor);
        AddIcon("paperclip", "paperclip.svg", 24, PrimaryAccentColor);
        AddIcon("mic", "mic.svg", 24, PrimaryAccentColor);
        AddIcon("mic-red", "mic.svg", 24, DangerRedColor);
        AddIcon("smile-accent", "smile.svg", 24, PrimaryAccentColor);
        AddIcon("send", "send.svg", 24, PrimaryAccentColor);
        AddIcon("reply-small", "reply.svg", 20, MutedTextColor);
        AddIcon("corner-reply", "corner-up-left.svg", 20, MutedTextColor);
        AddIcon("smile-small", "smile.svg", 20, MutedTextColor);
        AddIcon("more-vert", "more-vertical.svg", 22, MutedTextColor);
        AddIcon("more-horiz", "more-horizontal.svg", 24, MutedTextColor);
        AddIcon("play-white", "play.svg", 22, Color.White);
        AddIcon("play-dark", "play.svg", 22, HeadingColor);
        AddIcon("x", "x.svg", 22, MutedTextColor);
        AddIcon("chevron-down", "chevron-down.svg", 30, MutedTextColor);
        AddIcon("chevron-up", "chevron-up.svg", 30, MutedTextColor);
        AddIcon("bell", "bell.svg", 24, HeadingColor);
        AddIcon("bell-off", "bell-off.svg", 24, HeadingColor);
        AddIcon("user", "user.svg", 24, HeadingColor);
        AddIcon("search", "search.svg", 24, HeadingColor);
        AddIcon("pin", "pin.svg", 22, HeadingColor);
        AddIcon("pencil", "pencil.svg", 22, HeadingColor);
        AddIcon("image", "image.svg", 22, HeadingColor);
        AddIcon("palette", "palette.svg", 22, HeadingColor);
        AddIcon("smile", "smile.svg", 22, HeadingColor);
        AddIcon("type", "type.svg", 22, HeadingColor);
        AddIcon("user-plus", "user-plus.svg", 22, HeadingColor);
        AddIcon("file-text", "file-text.svg", 22, HeadingColor);
        AddIcon("link", "link.svg", 22, HeadingColor);
        AddIcon("shield", "shield.svg", 22, HeadingColor);
        AddIcon("eye", "eye.svg", 22, HeadingColor);
        AddIcon("lock", "lock.svg", 20, MutedTextColor);
        AddIcon("lock-dark", "lock.svg", 22, HeadingColor);
        AddIcon("circle-slash", "circle-slash.svg", 22, HeadingColor);
        AddIcon("minus-circle", "minus-circle.svg", 22, HeadingColor);
        AddIcon("alert-octagon", "alert-octagon.svg", 22, DangerRedColor);
        AddIcon("log-out", "log-out.svg", 22, DangerRedColor);

        picChatSearch.Image = GetIcon("search-muted");
        btnVideoCall.Image = GetIcon("video");
        btnChatInfo.Image = GetIcon("info");
        picPinIcon.Image = GetIcon("pin-accent");
        btnAttach.Image = GetIcon("paperclip");
        btnVoice.Image = GetIcon("mic");
        btnEmoji.Image = GetIcon("smile-accent");
        btnSend.Image = GetIcon("send");
    }

    private void AddIcon(string key, string fileName, int size, Color color) =>
        icons[key] = SvgIconHelper.LoadIcon(fileName, size, color);

    private Bitmap? GetIcon(string key) => icons.TryGetValue(key, out Bitmap? bmp) ? bmp : null;

    private void ConfigureTooltips()
    {
        tipChats.SetToolTip(btnVideoCall, "Gọi video");
        tipChats.SetToolTip(btnChatInfo, "Thông tin đoạn chat");
        tipChats.SetToolTip(btnAttach, "Đính kèm tệp đang phát triển");
        tipChats.SetToolTip(btnVoice, "Tin nhắn thoại đang phát triển");
        tipChats.SetToolTip(btnEmoji, "Biểu tượng cảm xúc");
        tipChats.SetToolTip(btnSend, "Gửi");
    }

    private void SelectConversation(ChatConversation conversation)
    {
        activeConversation = conversation;
        CancelReplyMode();
        if (pnlChatSearch.Visible)
        {
            CloseChatSearch();
        }

        RenderConversationList();
        LoadActiveConversation();
    }

    private void LoadActiveConversation()
    {
        lblActiveChatName.Text = activeConversation.Name;
        UpdateActiveChatStatus();
        picActiveAvatar.Image = TrackImage(
            ChatSampleData.CreateAvatarBitmap(activeConversation.Initials, activeConversation.AvatarColor, 38, activeConversation.IsOnline));

        UpdatePinnedMessageBar();
        RenderMessageFeed();
        RenderInfoSidebar();
    }

    private void UpdatePinnedMessageBar()
    {
        bool hasPin = !string.IsNullOrWhiteSpace(activeConversation.PinnedContent);
        pnlPinnedMessage.Visible = hasPin;
        if (hasPin)
        {
            lblPinnedText.Text = $"Ghim bởi {activeConversation.PinnedSender}: {activeConversation.PinnedContent}";
        }
    }

    private void UpdateInfoButtonHighlight()
    {
        btnChatInfo.BackColor = pnlChatInfo.Visible ? SelectedItemBgColor : QuickBtnBgColor;
        btnChatInfo.FlatAppearance.MouseOverBackColor = SelectedItemBgColor;
    }

    private void DrawBottomBorder(object? sender, PaintEventArgs e)
    {
        if (sender is Control c)
        {
            using var pen = new Pen(BorderLineColor);
            e.Graphics.DrawLine(pen, 0, c.Height - 1, c.Width, c.Height - 1);
        }
    }

    private void DrawTopBorder(object? sender, PaintEventArgs e)
    {
        if (sender is Control c)
        {
            using var pen = new Pen(BorderLineColor);
            e.Graphics.DrawLine(pen, 0, 0, c.Width, 0);
        }
    }

    private void DrawLeftBorder(object? sender, PaintEventArgs e)
    {
        if (sender is Control c)
        {
            using var pen = new Pen(BorderLineColor);
            e.Graphics.DrawLine(pen, 0, 0, 0, c.Height);
        }
    }

    private void DrawRightBorder(object? sender, PaintEventArgs e)
    {
        if (sender is Control c)
        {
            using var pen = new Pen(BorderLineColor);
            e.Graphics.DrawLine(pen, c.Width - 1, 0, c.Width - 1, c.Height);
        }
    }

    private static void EnableVerticalOnlyScroll(Panel panel)
    {
        panel.AutoScroll = false;
        panel.HorizontalScroll.Enabled = false;
        panel.HorizontalScroll.Visible = false;
        panel.HorizontalScroll.Maximum = 0;
        panel.AutoScroll = true;
    }

    private static void ClearPanelControls(Control container)
    {
        while (container.Controls.Count > 0)
        {
            Control child = container.Controls[0];
            container.Controls.RemoveAt(0);
            child.Dispose();
        }
    }

    private Bitmap TrackImage(Bitmap bitmap)
    {
        dynamicImages.Add(bitmap);
        return bitmap;
    }

    private int Scale(int value) => Math.Max(1, (int)Math.Round(value * DeviceDpi / 96d));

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
        typingIndicatorTimer?.Stop();
        typingIndicatorTimer?.Dispose();
        typingIndicatorTimer = null;
        picChatSearch.Image = null;
        btnVideoCall.Image = null;
        btnChatInfo.Image = null;
        picPinIcon.Image = null;
        btnAttach.Image = null;
        btnVoice.Image = null;
        btnEmoji.Image = null;
        btnSend.Image = null;
        picActiveAvatar.Image = null;
        picInfoAvatar.Image = null;

        foreach (Bitmap bmp in icons.Values)
        {
            bmp.Dispose();
        }

        icons.Clear();
        foreach (Image image in dynamicImages)
        {
            image.Dispose();
        }

        dynamicImages.Clear();
        titleFont?.Dispose();
        searchTitleFont?.Dispose();
        nameBoldFont?.Dispose();
        bodyFont?.Dispose();
        composerFont?.Dispose();
        italicMutedFont?.Dispose();
        smallMutedFont?.Dispose();
        tinyMutedFont?.Dispose();
        sectionFont?.Dispose();
    }
}
