using client.Components.Layouts;
namespace client.Main.Views.Chats;

partial class ChatsView
{
    private void BuildBannerAndSearchPanels()
    {
        EnsureFonts();

        // Reply banner controls
        pnlReplyBanner.Height = Scale(48);
        lblReplyBannerTitle = new Label
        {
            Name = "lblReplyBannerTitle",
            Dock = DockStyle.Top,
            Height = Scale(22),
            AutoEllipsis = true,
        };
        lblReplyBannerSnippet = new Label
        {
            Name = "lblReplyBannerSnippet",
            Dock = DockStyle.Fill,
            AutoEllipsis = true,
        };
        btnCancelReply = new Button
        {
            Dock = DockStyle.Right,
            Width = Scale(36),
            FlatStyle = FlatStyle.Flat,
            Cursor = Cursors.Hand,
            Image = GetIcon("x"),
        };
        btnCancelReply.FlatAppearance.BorderSize = 0;
        btnCancelReply.Click += btnCancelReply_Click;
        tipChats.SetToolTip(btnCancelReply, "Hủy trả lời");
        pnlReplyBanner.Controls.AddRange([lblReplyBannerSnippet, lblReplyBannerTitle, btnCancelReply]);

        // Voice recording banner
        lblVoiceRecording = new Label
        {
            Dock = DockStyle.Fill,
            Text = "Đang ghi âm... (bấm lại biểu tượng micro để gửi)",
            TextAlign = ContentAlignment.MiddleLeft,
        };
        pnlVoiceBanner.Controls.Add(lblVoiceRecording);

        // E2EE pill badge for 1-1 chats
        pnlE2eeBadge.BackColor = QuickBtnBgColor;
        pnlE2eeBadge.Padding = new Padding(10, 2, 10, 2);
        pnlE2eeBadge.SizeChanged += (_, _) => ControlLayout.ApplyRoundedCorners(pnlE2eeBadge, pnlE2eeBadge.Height / 2);
        picE2eeLock = new PictureBox
        {
            Image = GetIcon("lock"),
            Dock = DockStyle.Left,
            Width = Scale(20),
            SizeMode = PictureBoxSizeMode.CenterImage,
            BackColor = QuickBtnBgColor,
        };
        lblE2eeText = new Label
        {
            Text = "Được mã hóa đầu cuối",
            Dock = DockStyle.Fill,
            TextAlign = ContentAlignment.MiddleCenter,
            BackColor = QuickBtnBgColor,
            ForeColor = MutedTextColor,
            Font = tinyMutedFont,
        };
        pnlE2eeBadge.Controls.Add(lblE2eeText);
        pnlE2eeBadge.Controls.Add(picE2eeLock);

        // In-Chat Search View inside pnlChatSearch
        pnlSearchHeader = new Panel
        {
            Dock = DockStyle.Top,
            Height = Scale(46),
            BackColor = Color.White,
            Padding = new Padding(Scale(8), Scale(6), Scale(10), Scale(6)),
        };
        btnCloseSearch = new Button
        {
            Name = "btnCloseSearch",
            Dock = DockStyle.Left,
            Width = 34,
            FlatStyle = FlatStyle.Flat,
            Cursor = Cursors.Hand,
            Image = GetIcon("x"),
            BackColor = Color.White,
        };
        btnCloseSearch.FlatAppearance.BorderSize = 0;
        btnCloseSearch.FlatAppearance.MouseOverBackColor = QuickBtnBgColor;
        btnCloseSearch.Click += (_, _) => CloseChatSearch();
        ControlLayout.KeepRoundedCorners(btnCloseSearch, 8);
        tipChats.SetToolTip(btnCloseSearch, "Đóng tìm kiếm");

        lblSearchTitle = new Label
        {
            Text = "Tìm kiếm",
            Dock = DockStyle.Fill,
            TextAlign = ContentAlignment.MiddleLeft,
            Padding = new Padding(6, 0, 0, 0),
            Font = searchTitleFont,
            ForeColor = HeadingColor,
            BackColor = Color.White,
        };
        pnlSearchHeader.Controls.Add(lblSearchTitle);
        pnlSearchHeader.Controls.Add(btnCloseSearch);
        pnlSearchHeader.Paint += DrawBottomBorder;

        pnlSearchHostRow = new Panel
        {
            Dock = DockStyle.Top,
            Height = Scale(46),
            BackColor = Color.White,
            Padding = new Padding(Scale(10), Scale(6), Scale(10), Scale(6)),
        };
        pnlSearchBox = new Panel
        {
            Dock = DockStyle.Fill,
            BackColor = QuickBtnBgColor,
            Padding = new Padding(Scale(6), Scale(5), Scale(4), Scale(5)),
        };
        pnlSearchBox.SizeChanged += (_, _) => ControlLayout.ApplyRoundedCorners(pnlSearchBox, 10);

        picSearchIcon = new PictureBox
        {
            Image = GetIcon("search-muted"),
            Dock = DockStyle.Left,
            Width = 20,
            SizeMode = PictureBoxSizeMode.CenterImage,
            BackColor = QuickBtnBgColor,
        };
        txtSearchMessages = new TextBox
        {
            Name = "txtSearchMessages",
            Dock = DockStyle.Fill,
            BorderStyle = BorderStyle.None,
            BackColor = QuickBtnBgColor,
            Font = smallMutedFont,
            PlaceholderText = "Tìm kiếm trong cuộc trò chuyện...",
        };
        txtSearchMessages.TextChanged += (_, _) => RenderSearchResults();

        lblSearchCount = new Label
        {
            Name = "lblSearchCount",
            Dock = DockStyle.Right,
            AutoSize = true,
            Text = "0 kết quả",
            Font = tinyMutedFont,
            ForeColor = MutedTextColor,
            BackColor = QuickBtnBgColor,
            TextAlign = ContentAlignment.MiddleRight,
            Padding = new Padding(4, 2, 4, 0),
        };
        btnClearSearch = new Button
        {
            Name = "btnClearSearch",
            Dock = DockStyle.Right,
            Width = 22,
            FlatStyle = FlatStyle.Flat,
            Cursor = Cursors.Hand,
            Image = GetIcon("x"),
            BackColor = QuickBtnBgColor,
        };
        btnClearSearch.FlatAppearance.BorderSize = 0;
        btnClearSearch.FlatAppearance.MouseOverBackColor = SelectedItemBgColor;
        btnClearSearch.Click += (_, _) => txtSearchMessages.Text = string.Empty;
        ControlLayout.KeepRoundedCorners(btnClearSearch, 6);

        pnlSearchBox.Controls.Add(txtSearchMessages);
        pnlSearchBox.Controls.Add(picSearchIcon);
        pnlSearchBox.Controls.Add(lblSearchCount);
        pnlSearchBox.Controls.Add(btnClearSearch);
        pnlSearchHostRow.Controls.Add(pnlSearchBox);

        pnlSearchResults = new Panel
        {
            Name = "pnlSearchResults",
            Dock = DockStyle.Fill,
            AutoScroll = true,
            BackColor = Color.White,
            Padding = new Padding(Scale(8), Scale(4), Scale(8), Scale(8)),
        };
        EnableVerticalOnlyScroll(pnlSearchResults);

        pnlChatSearch.Controls.Add(pnlSearchResults);
        pnlChatSearch.Controls.Add(pnlSearchHostRow);
        pnlChatSearch.Controls.Add(pnlSearchHeader);

        pnlFeedTopMask = new Panel { BackColor = Color.White, Height = Scale(8) };
        pnlChatArea.Controls.Add(pnlFeedTopMask);
        pnlChatArea.Layout += (_, _) => PositionFeedTopMask();
        PositionFeedTopMask();

        lblComposerPlaceholder = new Label
        {
            AutoSize = false,
            BackColor = QuickBtnBgColor,
            Cursor = Cursors.IBeam,
            Name = "lblComposerPlaceholder",
            TabStop = false,
            Text = "Nhập tin nhắn...",
            TextAlign = ContentAlignment.MiddleLeft,
        };
        lblComposerPlaceholder.Click += (_, _) => txtMessage.Focus();
        pnlComposerInput.Controls.Add(lblComposerPlaceholder);
        lblComposerPlaceholder.BringToFront();
        txtMessage.TextChanged += (_, _) => UpdateComposerPlaceholder();

        lblChatSearchPlaceholder = new Label
        {
            AutoSize = false,
            BackColor = QuickBtnBgColor,
            Cursor = Cursors.IBeam,
            Name = "lblChatSearchPlaceholder",
            TabStop = false,
            Text = "Tìm kiếm trên Hermes",
            TextAlign = ContentAlignment.MiddleLeft,
        };
        lblChatSearchPlaceholder.Click += (_, _) => txtSearchChats.Focus();
        pnlChatSearchBox.Controls.Add(lblChatSearchPlaceholder);
        lblChatSearchPlaceholder.BringToFront();
        txtSearchChats.TextChanged += (_, _) => UpdateChatSearchPlaceholder();
    }

    internal void OpenChatSearch()
    {
        pnlChatInfo.Visible = true;
        UpdateInfoButtonHighlight();
        pnlInfoDetails.Visible = false;
        pnlChatSearch.Visible = true;
        txtSearchMessages.Text = string.Empty;
        RenderSearchResults();
        txtSearchMessages.Focus();
    }

    private void ApplySearchAndBadgeStyles()
    {
        pnlE2eeBadge.BackColor = QuickBtnBgColor;
        picE2eeLock.BackColor = QuickBtnBgColor;
        lblE2eeText.BackColor = QuickBtnBgColor;
        lblE2eeText.Font = tinyMutedFont;
        lblE2eeText.ForeColor = MutedTextColor;

        pnlChatSearch.BackColor = Color.White;
        pnlSearchHeader.BackColor = Color.White;
        btnCloseSearch.BackColor = Color.White;
        lblSearchTitle.BackColor = Color.White;
        lblSearchTitle.Font = searchTitleFont;
        lblSearchTitle.ForeColor = HeadingColor;
        pnlSearchHostRow.BackColor = Color.White;
        pnlSearchBox.BackColor = QuickBtnBgColor;
        picSearchIcon.BackColor = QuickBtnBgColor;
        txtSearchMessages.BackColor = QuickBtnBgColor;
        txtSearchMessages.Font = smallMutedFont;
        lblSearchCount.BackColor = QuickBtnBgColor;
        lblSearchCount.Font = tinyMutedFont;
        lblSearchCount.ForeColor = MutedTextColor;
        btnClearSearch.BackColor = QuickBtnBgColor;
        pnlSearchResults.BackColor = Color.White;
        EnableVerticalOnlyScroll(pnlSearchResults);
    }

    internal void CloseChatSearch()
    {
        pnlChatSearch.Visible = false;
        pnlInfoDetails.Visible = true;
    }

    private void RenderSearchResults()
    {
        string query = txtSearchMessages.Text.Trim();
        ClearPanelControls(pnlSearchResults);

        List<ChatMessage> matches = string.IsNullOrWhiteSpace(query)
            ? []
            : activeConversation.Messages
                .Where(m => !m.IsRecalled && m.Text.Contains(query, StringComparison.OrdinalIgnoreCase))
                .ToList();

        lblSearchCount.Text = $"{matches.Count} kết quả";

        int y = Scale(4);
        int rowWidth = Math.Max(Scale(180), pnlSearchResults.ClientSize.Width - Scale(14));
        foreach (ChatMessage msg in matches)
        {
            int avatarSize = Scale(32);
            var row = new Panel
            {
                Location = new Point(Scale(4), y),
                Size = new Size(rowWidth, Scale(54)),
                BackColor = Color.White,
                Cursor = Cursors.Hand,
            };
            var pic = new PictureBox
            {
                Image = TrackImage(ChatSampleData.CreateAvatarBitmap(msg.SenderInitials, msg.SenderAvatarColor, avatarSize, false)),
                Location = new Point(Scale(4), Scale(10)),
                Size = new Size(Scale(34), Scale(34)),
                SizeMode = PictureBoxSizeMode.CenterImage,
                BackColor = Color.White,
            };
            var lblSender = new Label
            {
                Text = msg.SenderName,
                Font = sectionFont,
                ForeColor = HeadingColor,
                BackColor = Color.White,
                Location = new Point(Scale(44), Scale(6)),
                Size = new Size(rowWidth - Scale(48), Scale(18)),
                AutoEllipsis = true,
            };
            var lblSnippet = new Label
            {
                Text = $"{msg.Text} · {msg.SearchTimestamp}",
                Font = smallMutedFont,
                ForeColor = MutedTextColor,
                BackColor = Color.White,
                Location = new Point(Scale(44), Scale(26)),
                Size = new Size(rowWidth - Scale(48), Scale(18)),
                AutoEllipsis = true,
            };

            EventHandler onPick = (_, _) => ScrollToAndHighlightMessage(msg.Id);
            row.Click += onPick;
            pic.Click += onPick;
            lblSender.Click += onPick;
            lblSnippet.Click += onPick;

            row.Controls.AddRange([lblSnippet, lblSender, pic]);
            pnlSearchResults.Controls.Add(row);
            y += row.Height + Scale(4);
        }
    }
}
