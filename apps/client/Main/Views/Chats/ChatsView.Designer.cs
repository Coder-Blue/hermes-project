using System.ComponentModel;

using client.Components.Buttons;
using client.Components.Dialogs;
using client.Components.Inputs;
using client.Components.Layouts;

using MaterialSkin.Controls;

namespace client.Main.Views.Chats;

partial class ChatsView
{
    private IContainer components = null;

    private ToolTip tipChats;

    // Left column: compact conversation list
    private Panel pnlConversationList;
    private Panel pnlConversationsHeader;
    private Label lblConversationsTitle;
    private Panel pnlSearchHost;
    private AppTextBox txtSearchChats;
    private Panel pnlConversationItems;

    // Center column: active chat area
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

    private Panel pnlMessageInput;
    private TableLayoutPanel tblMessageInput;
    private Button btnAttachFile;
    private Button btnSendImage;
    private Button btnEmoji;
    private AppTextBox txtMessage;
    private Button btnSend;

    // Right column: compact toggleable chat info sidebar
    private Panel pnlChatInfo;
    private Panel pnlInfoSummary;
    private PictureBox picInfoAvatar;
    private Label lblInfoName;
    private Label lblInfoStatus;
    private FlowLayoutPanel flpQuickActions;
    private Panel pnlInfoSections;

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

        if (disposing)
        {
            DisposeAfterControls();
        }
    }

    private void InitializeComponent()
    {
        components = new Container();
        tipChats = new ToolTip(components);
        pnlConversationList = new Panel();
        pnlConversationsHeader = new Panel();
        lblConversationsTitle = new Label();
        pnlSearchHost = new Panel();
        txtSearchChats = new AppTextBox();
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
        pnlMessageInput = new Panel();
        tblMessageInput = new TableLayoutPanel();
        btnAttachFile = new Button();
        btnSendImage = new Button();
        btnEmoji = new Button();
        txtMessage = new AppTextBox();
        btnSend = new Button();
        pnlChatInfo = new Panel();
        pnlInfoSummary = new Panel();
        picInfoAvatar = new PictureBox();
        lblInfoName = new Label();
        lblInfoStatus = new Label();
        flpQuickActions = new FlowLayoutPanel();
        pnlInfoSections = new Panel();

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
        pnlInfoSummary.SuspendLayout();
        ((ISupportInitialize)picInfoAvatar).BeginInit();
        SuspendLayout();

        // Left column: pnlConversationList (Compact 245px width)
        pnlConversationList.BackColor = Color.White;
        pnlConversationList.Controls.Add(pnlConversationItems);
        pnlConversationList.Controls.Add(pnlSearchHost);
        pnlConversationList.Controls.Add(pnlConversationsHeader);
        pnlConversationList.Dock = DockStyle.Left;
        pnlConversationList.Name = "pnlConversationList";
        pnlConversationList.Padding = new Padding(0, 0, 1, 0);
        pnlConversationList.Width = 260;

        // Top header: strictly bold title "Đoạn chat" with NO buttons
        pnlConversationsHeader.BackColor = Color.White;
        pnlConversationsHeader.Controls.Add(lblConversationsTitle);
        pnlConversationsHeader.Dock = DockStyle.Top;
        pnlConversationsHeader.Height = 52;
        pnlConversationsHeader.Name = "pnlConversationsHeader";
        pnlConversationsHeader.Padding = new Padding(16, 12, 16, 6);

        lblConversationsTitle.AutoSize = false;
        lblConversationsTitle.Dock = DockStyle.Left;
        lblConversationsTitle.Name = "lblConversationsTitle";
        lblConversationsTitle.Size = new Size(200, 34);
        lblConversationsTitle.Text = "Đoạn chat";
        lblConversationsTitle.TextAlign = ContentAlignment.MiddleLeft;

        // Search box
        pnlSearchHost.BackColor = Color.White;
        pnlSearchHost.Controls.Add(txtSearchChats);
        pnlSearchHost.Dock = DockStyle.Top;
        pnlSearchHost.Height = 58;
        pnlSearchHost.Name = "pnlSearchHost";
        pnlSearchHost.Padding = new Padding(12, 6, 12, 8);

        txtSearchChats.AccessibleName = "Tìm kiếm đoạn chat";
        txtSearchChats.Dock = DockStyle.Fill;
        txtSearchChats.Hint = "Tìm kiếm trên Hermes";
        txtSearchChats.Name = "txtSearchChats";
        txtSearchChats.TextChanged += txtSearchChats_TextChanged;

        // Scrollable conversation list
        pnlConversationItems.AutoScroll = true;
        pnlConversationItems.BackColor = Color.White;
        pnlConversationItems.Dock = DockStyle.Fill;
        pnlConversationItems.Name = "pnlConversationItems";
        pnlConversationItems.Padding = new Padding(6, 4, 6, 8);

        // Center column: pnlChatArea (Fill remaining width)
        pnlChatArea.BackColor = Color.White;
        pnlChatArea.Controls.Add(pnlMessageFeed);
        pnlChatArea.Controls.Add(pnlPinnedMessage);
        pnlChatArea.Controls.Add(pnlChatHeader);
        pnlChatArea.Controls.Add(pnlMessageInput);
        pnlChatArea.Dock = DockStyle.Fill;
        pnlChatArea.Name = "pnlChatArea";

        // Chat header (58px) with ONLY Video Call and Chat Info buttons
        pnlChatHeader.BackColor = Color.White;
        pnlChatHeader.Controls.Add(pnlActiveHeaderText);
        pnlChatHeader.Controls.Add(picActiveAvatar);
        pnlChatHeader.Controls.Add(flpChatHeaderActions);
        pnlChatHeader.Dock = DockStyle.Top;
        pnlChatHeader.Height = 64;
        pnlChatHeader.Name = "pnlChatHeader";
        pnlChatHeader.Padding = new Padding(16, 10, 14, 10);

        picActiveAvatar.Dock = DockStyle.Left;
        picActiveAvatar.Name = "picActiveAvatar";
        picActiveAvatar.Size = new Size(42, 42);
        picActiveAvatar.SizeMode = PictureBoxSizeMode.CenterImage;
        picActiveAvatar.TabStop = false;

        pnlActiveHeaderText.Controls.Add(lblActiveChatStatus);
        pnlActiveHeaderText.Controls.Add(lblActiveChatName);
        pnlActiveHeaderText.Dock = DockStyle.Fill;
        pnlActiveHeaderText.Name = "pnlActiveHeaderText";
        pnlActiveHeaderText.Padding = new Padding(8, 2, 8, 2);

        lblActiveChatName.AutoEllipsis = true;
        lblActiveChatName.Dock = DockStyle.Top;
        lblActiveChatName.Height = 20;
        lblActiveChatName.Name = "lblActiveChatName";
        lblActiveChatName.Text = "NT106";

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

        btnVideoCall.AccessibleName = "Gọi video";
        btnVideoCall.Cursor = Cursors.Hand;
        btnVideoCall.FlatAppearance.BorderSize = 0;
        btnVideoCall.FlatStyle = FlatStyle.Flat;
        btnVideoCall.Margin = new Padding(0, 0, 6, 0);
        btnVideoCall.Name = "btnVideoCall";
        btnVideoCall.Size = new Size(40, 40);
        btnVideoCall.Click += btnVideoCall_Click;

        btnChatInfo.AccessibleName = "Thông tin đoạn chat";
        btnChatInfo.Cursor = Cursors.Hand;
        btnChatInfo.FlatAppearance.BorderSize = 0;
        btnChatInfo.FlatStyle = FlatStyle.Flat;
        btnChatInfo.Margin = new Padding(0);
        btnChatInfo.Name = "btnChatInfo";
        btnChatInfo.Size = new Size(40, 40);
        btnChatInfo.Click += btnChatInfo_Click;

        // Optional slim pinned message bar
        pnlPinnedMessage.BackColor = Color.FromArgb(248, 250, 252);
        pnlPinnedMessage.Controls.Add(lblPinnedText);
        pnlPinnedMessage.Controls.Add(picPinIcon);
        pnlPinnedMessage.Dock = DockStyle.Top;
        pnlPinnedMessage.Height = 38;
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

        // Scrollable message feed
        pnlMessageFeed.AutoScroll = true;
        pnlMessageFeed.BackColor = Color.White;
        pnlMessageFeed.Dock = DockStyle.Fill;
        pnlMessageFeed.Name = "pnlMessageFeed";
        pnlMessageFeed.Padding = new Padding(16, 12, 16, 12);
        pnlMessageFeed.Resize += pnlMessageFeed_Resize;

        // Bottom message input bar (54px)
        pnlMessageInput.BackColor = Color.White;
        pnlMessageInput.Controls.Add(tblMessageInput);
        pnlMessageInput.Dock = DockStyle.Bottom;
        pnlMessageInput.Height = 64;
        pnlMessageInput.Name = "pnlMessageInput";
        pnlMessageInput.Padding = new Padding(10, 8, 10, 8);

        tblMessageInput.ColumnCount = 5;
        tblMessageInput.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 40F));
        tblMessageInput.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 40F));
        tblMessageInput.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 40F));
        tblMessageInput.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
        tblMessageInput.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 44F));
        tblMessageInput.Controls.Add(btnAttachFile, 0, 0);
        tblMessageInput.Controls.Add(btnSendImage, 1, 0);
        tblMessageInput.Controls.Add(btnEmoji, 2, 0);
        tblMessageInput.Controls.Add(txtMessage, 3, 0);
        tblMessageInput.Controls.Add(btnSend, 4, 0);
        tblMessageInput.Dock = DockStyle.Fill;
        tblMessageInput.Name = "tblMessageInput";
        tblMessageInput.RowCount = 1;
        tblMessageInput.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

        btnAttachFile.AccessibleName = "Đính kèm tệp";
        btnAttachFile.Cursor = Cursors.Hand;
        btnAttachFile.Dock = DockStyle.Fill;
        btnAttachFile.FlatAppearance.BorderSize = 0;
        btnAttachFile.FlatStyle = FlatStyle.Flat;
        btnAttachFile.Name = "btnAttachFile";
        btnAttachFile.Click += btnAttachFile_Click;

        btnSendImage.AccessibleName = "Gửi hình ảnh";
        btnSendImage.Cursor = Cursors.Hand;
        btnSendImage.Dock = DockStyle.Fill;
        btnSendImage.FlatAppearance.BorderSize = 0;
        btnSendImage.FlatStyle = FlatStyle.Flat;
        btnSendImage.Name = "btnSendImage";
        btnSendImage.Click += btnSendImage_Click;

        btnEmoji.AccessibleName = "Biểu tượng cảm xúc";
        btnEmoji.Cursor = Cursors.Hand;
        btnEmoji.Dock = DockStyle.Fill;
        btnEmoji.FlatAppearance.BorderSize = 0;
        btnEmoji.FlatStyle = FlatStyle.Flat;
        btnEmoji.Name = "btnEmoji";
        btnEmoji.Click += btnEmoji_Click;

        txtMessage.AccessibleName = "Nội dung tin nhắn";
        txtMessage.Dock = DockStyle.Fill;
        txtMessage.Hint = "Nhập tin nhắn...";
        txtMessage.Margin = new Padding(6, 0, 6, 0);
        txtMessage.Name = "txtMessage";
        txtMessage.KeyDown += txtMessage_KeyDown;

        btnSend.AccessibleName = "Gửi";
        btnSend.Cursor = Cursors.Hand;
        btnSend.Dock = DockStyle.Fill;
        btnSend.FlatAppearance.BorderSize = 0;
        btnSend.FlatStyle = FlatStyle.Flat;
        btnSend.Name = "btnSend";
        btnSend.Click += btnSend_Click;

        // Right column: pnlChatInfo (Compact 245px toggleable info sidebar)
        pnlChatInfo.AutoScroll = true;
        pnlChatInfo.BackColor = Color.White;
        pnlChatInfo.Controls.Add(pnlInfoSections);
        pnlChatInfo.Controls.Add(flpQuickActions);
        pnlChatInfo.Controls.Add(pnlInfoSummary);
        pnlChatInfo.Dock = DockStyle.Right;
        pnlChatInfo.Name = "pnlChatInfo";
        pnlChatInfo.Padding = new Padding(1, 0, 0, 12);
        pnlChatInfo.Width = 260;

        pnlInfoSummary.BackColor = Color.White;
        pnlInfoSummary.Controls.Add(lblInfoStatus);
        pnlInfoSummary.Controls.Add(lblInfoName);
        pnlInfoSummary.Controls.Add(picInfoAvatar);
        pnlInfoSummary.Dock = DockStyle.Top;
        pnlInfoSummary.Height = 128;
        pnlInfoSummary.Name = "pnlInfoSummary";
        pnlInfoSummary.Padding = new Padding(10, 16, 10, 8);

        picInfoAvatar.Dock = DockStyle.Top;
        picInfoAvatar.Height = 64;
        picInfoAvatar.Name = "picInfoAvatar";
        picInfoAvatar.SizeMode = PictureBoxSizeMode.CenterImage;
        picInfoAvatar.TabStop = false;

        lblInfoName.AutoEllipsis = true;
        lblInfoName.Dock = DockStyle.Top;
        lblInfoName.Height = 24;
        lblInfoName.Name = "lblInfoName";
        lblInfoName.TextAlign = ContentAlignment.MiddleCenter;

        lblInfoStatus.AutoEllipsis = true;
        lblInfoStatus.Dock = DockStyle.Top;
        lblInfoStatus.Height = 18;
        lblInfoStatus.Name = "lblInfoStatus";
        lblInfoStatus.TextAlign = ContentAlignment.MiddleCenter;

        flpQuickActions.AutoSize = true;
        flpQuickActions.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        flpQuickActions.BackColor = Color.White;
        flpQuickActions.Dock = DockStyle.Top;
        flpQuickActions.Name = "flpQuickActions";
        flpQuickActions.Padding = new Padding(12, 6, 12, 10);
        flpQuickActions.WrapContents = false;

        pnlInfoSections.AutoSize = true;
        pnlInfoSections.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        pnlInfoSections.BackColor = Color.White;
        pnlInfoSections.Dock = DockStyle.Top;
        pnlInfoSections.Name = "pnlInfoSections";
        pnlInfoSections.Padding = new Padding(8, 4, 8, 8);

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
        pnlChatInfo.PerformLayout();
        pnlInfoSummary.ResumeLayout(false);
        ((ISupportInitialize)picInfoAvatar).EndInit();
        ResumeLayout(false);
    }
}
