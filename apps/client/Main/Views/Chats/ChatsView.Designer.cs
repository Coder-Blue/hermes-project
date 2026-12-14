using System.ComponentModel;

using MaterialSkin.Controls;

namespace client.Main.Views.Chats;

partial class ChatsView
{
    private IContainer components = null;
    private ToolTip tipChats;

    private Panel pnlConversationList;
    private Panel pnlConversationsHeader;
    private Label lblConversationsTitle;
    private Panel pnlSearchHost;
    private Panel pnlChatSearchBox;
    private PictureBox picChatSearch;
    private TextBox txtSearchChats;
    private Panel pnlConversationItems;

    private Panel pnlChatArea;
    private Panel pnlChatHeader;
    private PictureBox picActiveAvatar;
    private Panel pnlActiveHeaderText;
    private Label lblActiveChatName;
    private Label lblActiveChatStatus;
    private FlowLayoutPanel flpChatHeaderActions;
    private Button btnVideoCall;
    private Button btnChatInfo;
    private Panel pnlPinnedMessage;
    private PictureBox picPinIcon;
    private Label lblPinnedText;
    private Panel pnlMessageFeed;
    private Panel pnlReplyBanner;
    private Panel pnlVoiceBanner;
    private Panel pnlMessageInput;
    private TableLayoutPanel tblMessageInput;
    private Button btnAttach;
    private Button btnVoice;
    private Button btnEmoji;
    private Panel pnlComposerInput;
    private TextBox txtMessage;
    private Button btnSend;

    private Panel pnlChatInfo;
    private Panel pnlInfoDetails;
    private Panel pnlInfoSummary;
    private PictureBox picInfoAvatar;
    private Label lblInfoName;
    private Label lblInfoHandle;
    private Label lblInfoStatus;
    private Panel pnlE2eeBadge;
    private FlowLayoutPanel flpQuickActions;
    private Panel pnlInfoSections;
    private Panel pnlChatSearch;

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            DisposeManagedResources();
            if (components != null)
            {
                components.Dispose();
            }
        }

        base.Dispose(disposing);
    }

    private void InitializeComponent()
    {
        components = new Container();
        tipChats = new ToolTip(components);
        pnlConversationList = new Panel();
        pnlConversationsHeader = new Panel();
        lblConversationsTitle = new Label();
        pnlSearchHost = new Panel();
        pnlChatSearchBox = new Panel();
        picChatSearch = new PictureBox();
        txtSearchChats = new TextBox();
        pnlConversationItems = new Panel();
        pnlChatArea = new Panel();
        pnlChatHeader = new Panel();
        picActiveAvatar = new PictureBox();
        pnlActiveHeaderText = new Panel();
        lblActiveChatName = new Label();
        lblActiveChatStatus = new Label();
        flpChatHeaderActions = new FlowLayoutPanel();
        btnVideoCall = new Button();
        btnChatInfo = new Button();
        pnlPinnedMessage = new Panel();
        picPinIcon = new PictureBox();
        lblPinnedText = new Label();
        pnlMessageFeed = new Panel();
        pnlReplyBanner = new Panel();
        pnlVoiceBanner = new Panel();
        pnlMessageInput = new Panel();
        tblMessageInput = new TableLayoutPanel();
        btnAttach = new Button();
        btnVoice = new Button();
        btnEmoji = new Button();
        pnlComposerInput = new Panel();
        txtMessage = new TextBox();
        btnSend = new Button();
        pnlChatInfo = new Panel();
        pnlInfoDetails = new Panel();
        pnlInfoSummary = new Panel();
        picInfoAvatar = new PictureBox();
        lblInfoName = new Label();
        lblInfoHandle = new Label();
        lblInfoStatus = new Label();
        pnlE2eeBadge = new Panel();
        flpQuickActions = new FlowLayoutPanel();
        pnlInfoSections = new Panel();
        pnlChatSearch = new Panel();

        pnlConversationList.SuspendLayout();
        pnlConversationsHeader.SuspendLayout();
        pnlSearchHost.SuspendLayout();
        pnlChatArea.SuspendLayout();
        pnlChatHeader.SuspendLayout();
        ((ISupportInitialize)picActiveAvatar).BeginInit();
        pnlActiveHeaderText.SuspendLayout();
        flpChatHeaderActions.SuspendLayout();
        pnlPinnedMessage.SuspendLayout();
        ((ISupportInitialize)picPinIcon).BeginInit();
        pnlMessageInput.SuspendLayout();
        tblMessageInput.SuspendLayout();
        pnlChatInfo.SuspendLayout();
        pnlInfoDetails.SuspendLayout();
        pnlInfoSummary.SuspendLayout();
        ((ISupportInitialize)picInfoAvatar).BeginInit();
        SuspendLayout();

        // Left column: pnlConversationList (Compact 245px)
        pnlConversationList.BackColor = Color.White;
        pnlConversationList.Controls.Add(pnlConversationItems);
        pnlConversationList.Controls.Add(pnlSearchHost);
        pnlConversationList.Controls.Add(pnlConversationsHeader);
        pnlConversationList.Dock = DockStyle.Left;
        pnlConversationList.Name = "pnlConversationList";
        pnlConversationList.Padding = new Padding(0, 0, 1, 0);
        pnlConversationList.Width = 245;

        pnlConversationsHeader.Controls.Add(lblConversationsTitle);
        pnlConversationsHeader.Dock = DockStyle.Top;
        pnlConversationsHeader.Height = 46;
        pnlConversationsHeader.Name = "pnlConversationsHeader";
        pnlConversationsHeader.Padding = new Padding(14, 10, 14, 4);

        lblConversationsTitle.AutoSize = true;
        lblConversationsTitle.Dock = DockStyle.Left;
        lblConversationsTitle.Name = "lblConversationsTitle";
        lblConversationsTitle.Text = "Đoạn chat";
        lblConversationsTitle.TextAlign = ContentAlignment.MiddleLeft;

        pnlSearchHost.Controls.Add(pnlChatSearchBox);
        pnlSearchHost.Dock = DockStyle.Top;
        pnlSearchHost.Height = 52;
        pnlSearchHost.Name = "pnlSearchHost";
        pnlSearchHost.Padding = new Padding(12, 6, 12, 8);

        pnlChatSearchBox.BackColor = Color.FromArgb(241, 245, 249);
        pnlChatSearchBox.Controls.Add(txtSearchChats);
        pnlChatSearchBox.Controls.Add(picChatSearch);
        pnlChatSearchBox.Dock = DockStyle.Fill;
        pnlChatSearchBox.Name = "pnlChatSearchBox";

        picChatSearch.BackColor = Color.FromArgb(241, 245, 249);
        picChatSearch.Dock = DockStyle.Left;
        picChatSearch.Name = "picChatSearch";
        picChatSearch.SizeMode = PictureBoxSizeMode.CenterImage;
        picChatSearch.TabStop = false;
        picChatSearch.Width = 34;

        txtSearchChats.BackColor = Color.FromArgb(241, 245, 249);
        txtSearchChats.BorderStyle = BorderStyle.None;
        txtSearchChats.Dock = DockStyle.None;
        txtSearchChats.Name = "txtSearchChats";
        txtSearchChats.PlaceholderText = string.Empty;
        txtSearchChats.TextChanged += txtSearchChats_TextChanged;

        pnlConversationItems.AutoScroll = true;
        pnlConversationItems.Dock = DockStyle.Fill;
        pnlConversationItems.Name = "pnlConversationItems";
        pnlConversationItems.Padding = new Padding(6, 4, 6, 8);

        // Center column: pnlChatArea (Fill remaining space)
        pnlChatArea.BackColor = Color.White;
        pnlChatArea.Controls.Add(pnlMessageFeed);
        pnlChatArea.Controls.Add(pnlPinnedMessage);
        pnlChatArea.Controls.Add(pnlChatHeader);
        pnlChatArea.Controls.Add(pnlReplyBanner);
        pnlChatArea.Controls.Add(pnlVoiceBanner);
        pnlChatArea.Controls.Add(pnlMessageInput);
        pnlChatArea.Dock = DockStyle.Fill;
        pnlChatArea.Name = "pnlChatArea";

        pnlChatHeader.Controls.Add(pnlActiveHeaderText);
        pnlChatHeader.Controls.Add(picActiveAvatar);
        pnlChatHeader.Controls.Add(flpChatHeaderActions);
        pnlChatHeader.Dock = DockStyle.Top;
        pnlChatHeader.Height = 58;
        pnlChatHeader.Name = "pnlChatHeader";
        pnlChatHeader.Padding = new Padding(14, 8, 12, 8);

        picActiveAvatar.Cursor = Cursors.Hand;
        picActiveAvatar.Dock = DockStyle.Left;
        picActiveAvatar.Name = "picActiveAvatar";
        picActiveAvatar.Size = new Size(42, 42);
        picActiveAvatar.SizeMode = PictureBoxSizeMode.CenterImage;
        picActiveAvatar.TabStop = false;
        picActiveAvatar.Click += ActiveProfileHeader_Click;

        pnlActiveHeaderText.Controls.Add(lblActiveChatStatus);
        pnlActiveHeaderText.Controls.Add(lblActiveChatName);
        pnlActiveHeaderText.Dock = DockStyle.Fill;
        pnlActiveHeaderText.Name = "pnlActiveHeaderText";
        pnlActiveHeaderText.Padding = new Padding(8, 2, 8, 2);

        lblActiveChatName.AutoEllipsis = true;
        lblActiveChatName.Cursor = Cursors.Hand;
        lblActiveChatName.Dock = DockStyle.Top;
        lblActiveChatName.Height = 20;
        lblActiveChatName.Name = "lblActiveChatName";
        lblActiveChatName.Text = "NT106";
        lblActiveChatName.Click += ActiveProfileHeader_Click;

        lblActiveChatStatus.AutoEllipsis = true;
        lblActiveChatStatus.Dock = DockStyle.Top;
        lblActiveChatStatus.Height = 16;
        lblActiveChatStatus.Name = "lblActiveChatStatus";
        lblActiveChatStatus.Text = "Đang hoạt động";

        flpChatHeaderActions.AutoSize = true;
        flpChatHeaderActions.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        flpChatHeaderActions.Controls.Add(btnVideoCall);
        flpChatHeaderActions.Controls.Add(btnChatInfo);
        flpChatHeaderActions.Dock = DockStyle.Right;
        flpChatHeaderActions.Name = "flpChatHeaderActions";
        flpChatHeaderActions.Padding = new Padding(0, 2, 0, 0);
        flpChatHeaderActions.WrapContents = false;

        btnVideoCall.Cursor = Cursors.Hand;
        btnVideoCall.FlatAppearance.BorderSize = 0;
        btnVideoCall.FlatStyle = FlatStyle.Flat;
        btnVideoCall.Margin = new Padding(0, 0, 6, 0);
        btnVideoCall.Name = "btnVideoCall";
        btnVideoCall.Size = new Size(36, 36);
        btnVideoCall.Click += btnVideoCall_Click;

        btnChatInfo.Cursor = Cursors.Hand;
        btnChatInfo.FlatAppearance.BorderSize = 0;
        btnChatInfo.FlatStyle = FlatStyle.Flat;
        btnChatInfo.Margin = new Padding(0);
        btnChatInfo.Name = "btnChatInfo";
        btnChatInfo.Size = new Size(36, 36);
        btnChatInfo.Click += btnChatInfo_Click;

        pnlPinnedMessage.Controls.Add(lblPinnedText);
        pnlPinnedMessage.Controls.Add(picPinIcon);
        pnlPinnedMessage.Dock = DockStyle.Top;
        pnlPinnedMessage.Height = 36;
        pnlPinnedMessage.Name = "pnlPinnedMessage";
        pnlPinnedMessage.Padding = new Padding(14, 6, 14, 6);
        pnlPinnedMessage.Visible = false;

        picPinIcon.Dock = DockStyle.Left;
        picPinIcon.Name = "picPinIcon";
        picPinIcon.Size = new Size(22, 24);
        picPinIcon.SizeMode = PictureBoxSizeMode.CenterImage;
        picPinIcon.TabStop = false;

        lblPinnedText.AutoEllipsis = true;
        lblPinnedText.Dock = DockStyle.Fill;
        lblPinnedText.Name = "lblPinnedText";
        lblPinnedText.Padding = new Padding(6, 0, 0, 0);
        lblPinnedText.TextAlign = ContentAlignment.MiddleLeft;

        pnlMessageFeed.AutoScroll = true;
        pnlMessageFeed.Dock = DockStyle.Fill;
        pnlMessageFeed.Name = "pnlMessageFeed";
        pnlMessageFeed.Padding = new Padding(16, 12, 16, 12);
        pnlMessageFeed.Resize += pnlMessageFeed_Resize;

        pnlReplyBanner.Dock = DockStyle.Bottom;
        pnlReplyBanner.Height = 44;
        pnlReplyBanner.Name = "pnlReplyBanner";
        pnlReplyBanner.Padding = new Padding(14, 4, 10, 4);
        pnlReplyBanner.Visible = false;

        pnlVoiceBanner.Dock = DockStyle.Bottom;
        pnlVoiceBanner.Height = 30;
        pnlVoiceBanner.Name = "pnlVoiceBanner";
        pnlVoiceBanner.Padding = new Padding(14, 4, 14, 4);
        pnlVoiceBanner.Visible = false;

        pnlMessageInput.Controls.Add(tblMessageInput);
        pnlMessageInput.Dock = DockStyle.Bottom;
        pnlMessageInput.Height = 54;
        pnlMessageInput.Name = "pnlMessageInput";
        pnlMessageInput.Padding = new Padding(10, 8, 10, 8);

        tblMessageInput.ColumnCount = 5;
        tblMessageInput.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 36F));
        tblMessageInput.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 36F));
        tblMessageInput.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 36F));
        tblMessageInput.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
        tblMessageInput.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 40F));
        tblMessageInput.Controls.Add(btnAttach, 0, 0);
        tblMessageInput.Controls.Add(btnVoice, 1, 0);
        tblMessageInput.Controls.Add(btnEmoji, 2, 0);
        tblMessageInput.Controls.Add(pnlComposerInput, 3, 0);
        tblMessageInput.Controls.Add(btnSend, 4, 0);
        tblMessageInput.Dock = DockStyle.Fill;
        tblMessageInput.Name = "tblMessageInput";
        tblMessageInput.RowCount = 1;
        tblMessageInput.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

        btnAttach.Cursor = Cursors.Hand;
        btnAttach.Dock = DockStyle.Fill;
        btnAttach.FlatAppearance.BorderSize = 0;
        btnAttach.FlatStyle = FlatStyle.Flat;
        btnAttach.Name = "btnAttach";
        btnAttach.Click += btnAttach_Click;

        btnVoice.Cursor = Cursors.Hand;
        btnVoice.Dock = DockStyle.Fill;
        btnVoice.FlatAppearance.BorderSize = 0;
        btnVoice.FlatStyle = FlatStyle.Flat;
        btnVoice.Name = "btnVoice";
        btnVoice.Click += btnVoice_Click;

        btnEmoji.Cursor = Cursors.Hand;
        btnEmoji.Dock = DockStyle.Fill;
        btnEmoji.FlatAppearance.BorderSize = 0;
        btnEmoji.FlatStyle = FlatStyle.Flat;
        btnEmoji.Name = "btnEmoji";
        btnEmoji.Click += btnEmoji_Click;

        pnlComposerInput.BackColor = Color.FromArgb(241, 245, 249);
        pnlComposerInput.Controls.Add(txtMessage);
        pnlComposerInput.Dock = DockStyle.Fill;
        pnlComposerInput.Margin = new Padding(6, 3, 6, 3);
        pnlComposerInput.Name = "pnlComposerInput";

        txtMessage.Anchor = AnchorStyles.Left | AnchorStyles.Right;
        txtMessage.BackColor = Color.FromArgb(241, 245, 249);
        txtMessage.BorderStyle = BorderStyle.None;
        txtMessage.Dock = DockStyle.None;
        txtMessage.Margin = new Padding(0);
        txtMessage.Name = "txtMessage";
        txtMessage.PlaceholderText = string.Empty;
        txtMessage.KeyDown += txtMessage_KeyDown;
        txtMessage.TextChanged += txtMessage_TextChanged;

        btnSend.Cursor = Cursors.Hand;
        btnSend.Dock = DockStyle.Fill;
        btnSend.FlatAppearance.BorderSize = 0;
        btnSend.FlatStyle = FlatStyle.Flat;
        btnSend.Name = "btnSend";
        btnSend.Click += btnSend_Click;

        // Right column: pnlChatInfo (250px, hosts pnlInfoDetails OR pnlChatSearch)
        pnlChatInfo.BackColor = Color.White;
        pnlChatInfo.Controls.Add(pnlInfoDetails);
        pnlChatInfo.Controls.Add(pnlChatSearch);
        pnlChatInfo.Dock = DockStyle.Right;
        pnlChatInfo.Name = "pnlChatInfo";
        pnlChatInfo.Padding = new Padding(1, 0, 0, 0);
        pnlChatInfo.Width = 300;

        pnlInfoDetails.AutoScroll = true;
        pnlInfoDetails.Controls.Add(pnlInfoSections);
        pnlInfoDetails.Controls.Add(flpQuickActions);
        pnlInfoDetails.Controls.Add(pnlInfoSummary);
        pnlInfoDetails.Dock = DockStyle.Fill;
        pnlInfoDetails.Name = "pnlInfoDetails";
        pnlInfoDetails.Padding = new Padding(0, 0, 0, 12);

        pnlInfoSummary.AutoSize = true;
        pnlInfoSummary.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        pnlInfoSummary.Controls.Add(pnlE2eeBadge);
        pnlInfoSummary.Controls.Add(lblInfoStatus);
        pnlInfoSummary.Controls.Add(lblInfoHandle);
        pnlInfoSummary.Controls.Add(lblInfoName);
        pnlInfoSummary.Controls.Add(picInfoAvatar);
        pnlInfoSummary.Dock = DockStyle.Top;
        pnlInfoSummary.Name = "pnlInfoSummary";
        pnlInfoSummary.Padding = new Padding(10, 14, 10, 8);

        picInfoAvatar.Dock = DockStyle.Top;
        picInfoAvatar.Height = 64;
        picInfoAvatar.Name = "picInfoAvatar";
        picInfoAvatar.SizeMode = PictureBoxSizeMode.CenterImage;
        picInfoAvatar.TabStop = false;

        lblInfoName.AutoEllipsis = true;
        lblInfoName.Dock = DockStyle.Top;
        lblInfoName.Height = 22;
        lblInfoName.Name = "lblInfoName";
        lblInfoName.TextAlign = ContentAlignment.MiddleCenter;

        lblInfoHandle.AutoEllipsis = true;
        lblInfoHandle.Dock = DockStyle.Top;
        lblInfoHandle.Height = 17;
        lblInfoHandle.Name = "lblInfoHandle";
        lblInfoHandle.TextAlign = ContentAlignment.MiddleCenter;
        lblInfoHandle.Visible = false;

        lblInfoStatus.AutoEllipsis = true;
        lblInfoStatus.Dock = DockStyle.Top;
        lblInfoStatus.Height = 17;
        lblInfoStatus.Name = "lblInfoStatus";
        lblInfoStatus.TextAlign = ContentAlignment.MiddleCenter;

        pnlE2eeBadge.Dock = DockStyle.Top;
        pnlE2eeBadge.Height = 24;
        pnlE2eeBadge.Name = "pnlE2eeBadge";
        pnlE2eeBadge.Visible = false;

        flpQuickActions.AutoSize = true;
        flpQuickActions.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        flpQuickActions.Dock = DockStyle.Top;
        flpQuickActions.Name = "flpQuickActions";
        flpQuickActions.Padding = new Padding(8, 6, 8, 8);
        flpQuickActions.WrapContents = false;

        pnlInfoSections.AutoSize = true;
        pnlInfoSections.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        pnlInfoSections.Dock = DockStyle.Top;
        pnlInfoSections.Name = "pnlInfoSections";
        pnlInfoSections.Padding = new Padding(8, 4, 8, 8);

        pnlChatSearch.Dock = DockStyle.Fill;
        pnlChatSearch.Name = "pnlChatSearch";
        pnlChatSearch.Visible = false;

        // ChatsView: add Fill panel FIRST so Left/Right sidebars dock cleanly with zero overlap
        AutoScaleDimensions = new SizeF(96F, 96F);
        AutoScaleMode = AutoScaleMode.Dpi;
        BackColor = Color.FromArgb(226, 232, 240);
        Controls.Add(pnlChatArea);
        Controls.Add(pnlConversationList);
        Controls.Add(pnlChatInfo);
        Name = "ChatsView";
        Size = new Size(1200, 660);

        pnlConversationList.ResumeLayout(false);
        pnlConversationsHeader.ResumeLayout(false);
        pnlConversationsHeader.PerformLayout();
        pnlSearchHost.ResumeLayout(false);
        pnlChatArea.ResumeLayout(false);
        pnlChatHeader.ResumeLayout(false);
        pnlChatHeader.PerformLayout();
        ((ISupportInitialize)picActiveAvatar).EndInit();
        pnlActiveHeaderText.ResumeLayout(false);
        flpChatHeaderActions.ResumeLayout(false);
        pnlPinnedMessage.ResumeLayout(false);
        ((ISupportInitialize)picPinIcon).EndInit();
        pnlMessageInput.ResumeLayout(false);
        tblMessageInput.ResumeLayout(false);
        pnlChatInfo.ResumeLayout(false);
        pnlInfoDetails.ResumeLayout(false);
        pnlInfoDetails.PerformLayout();
        pnlInfoSummary.ResumeLayout(false);
        ((ISupportInitialize)picInfoAvatar).EndInit();
        ResumeLayout(false);
    }
}
