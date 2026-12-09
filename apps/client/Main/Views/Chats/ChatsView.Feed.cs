using client.Components.Layouts;
namespace client.Main.Views.Chats;

partial class ChatsView
{
    private void RenderConversationList()
    {
        string query = txtSearchChats.Text.Trim();
        List<ChatConversation> filtered = string.IsNullOrWhiteSpace(query)
            ? conversations
            : conversations
                .Where(c => c.Name.Contains(query, StringComparison.OrdinalIgnoreCase))
                .ToList();

        pnlConversationItems.SuspendLayout();
        ClearPanelControls(pnlConversationItems);

        int y = Scale(4);
        int rowWidth = Math.Max(Scale(180), pnlConversationItems.ClientSize.Width - Scale(14));
        foreach (ChatConversation conv in filtered)
        {
            Panel row = CreateConversationRow(conv, rowWidth, y);
            pnlConversationItems.Controls.Add(row);
            y += row.Height + Scale(4);
        }

        pnlConversationItems.ResumeLayout(true);
    }

    private Panel CreateConversationRow(ChatConversation conv, int width, int top)
    {
        bool isSelected = ReferenceEquals(conv, activeConversation);
        Color rowBg = isSelected ? SelectedItemBgColor : Color.White;

        int avatarSize = Scale(40);
        var row = new Panel
        {
            Location = new Point(Scale(6), top),
            Size = new Size(width, Scale(58)),
            BackColor = rowBg,
            Cursor = Cursors.Hand,
            Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right,
        };

        Bitmap avatar = TrackImage(ChatSampleData.CreateAvatarBitmap(conv.Initials, conv.AvatarColor, avatarSize, conv.IsOnline));
        var picAvatar = new PictureBox
        {
            Image = avatar,
            Size = new Size(avatarSize, avatarSize),
            Location = new Point(Scale(8), Scale(9)),
            SizeMode = PictureBoxSizeMode.CenterImage,
            BackColor = rowBg,
            Cursor = Cursors.Hand,
        };

        var lblName = new Label
        {
            Text = conv.Name,
            Font = nameBoldFont,
            ForeColor = HeadingColor,
            BackColor = rowBg,
            Location = new Point(Scale(56), Scale(10)),
            Size = new Size(width - Scale(64), Scale(19)),
            AutoEllipsis = true,
            Cursor = Cursors.Hand,
        };

        var lblPreview = new Label
        {
            Text = $"{conv.LastPreview} · {conv.Timestamp}",
            Font = smallMutedFont,
            ForeColor = MutedTextColor,
            BackColor = rowBg,
            Location = new Point(Scale(56), Scale(31)),
            Size = new Size(width - Scale(64), Scale(17)),
            AutoEllipsis = true,
            Cursor = Cursors.Hand,
        };

        EventHandler onSelect = (_, _) => SelectConversation(conv);
        row.Click += onSelect;
        picAvatar.Click += onSelect;
        lblName.Click += onSelect;
        lblPreview.Click += onSelect;

        row.Controls.Add(lblPreview);
        row.Controls.Add(lblName);
        row.Controls.Add(picAvatar);
        return row;
    }

    private void RenderMessageFeed()
    {
        if (isRenderingFeed)
        {
            return;
        }

        isRenderingFeed = true;
        pnlMessageFeed.SuspendLayout();
        try
        {
            ClearPanelControls(pnlMessageFeed);
            messageRowLookup.Clear();

            int feedWidth = Math.Max(260, pnlMessageFeed.ClientSize.Width - 36);
            int maxBubbleWidth = Math.Clamp((int)(feedWidth * 0.62), 180, 460);
            int y = 10;

            ChatMessage? lastOutgoing = activeConversation.Messages.LastOrDefault(m => m.IsOutgoing);

            foreach (ChatMessage msg in activeConversation.Messages)
            {
                if (!string.IsNullOrWhiteSpace(msg.TimeSeparator))
                {
                    var lblTime = new Label
                    {
                        Text = msg.TimeSeparator,
                        Font = smallMutedFont,
                        ForeColor = MutedTextColor,
                        BackColor = Color.White,
                        TextAlign = ContentAlignment.MiddleCenter,
                        Location = new Point(16, y),
                        Size = new Size(feedWidth, 20),
                    };
                    pnlMessageFeed.Controls.Add(lblTime);
                    y += 26;
                }

                Panel rowPanel = CreateMessageRowPanel(msg, feedWidth, maxBubbleWidth, ReferenceEquals(msg, lastOutgoing));
                rowPanel.Location = new Point(16, y);
                pnlMessageFeed.Controls.Add(rowPanel);
                messageRowLookup[msg.Id] = rowPanel;
                y += rowPanel.Height + 6;
            }

            pnlMessageFeed.AutoScrollMinSize = new Size(0, y + 12);
        }
        finally
        {
            pnlMessageFeed.ResumeLayout(true);
            isRenderingFeed = false;
        }

        ScrollFeedToBottom();
    }

    private Panel CreateMessageRowPanel(ChatMessage msg, int feedWidth, int maxBubbleWidth, bool showDeliveryStatus)
    {
        var rowPanel = new Panel { Width = feedWidth, BackColor = Color.White };
        const int avatarSize = 28;
        int incomingLeft = avatarSize + 8;
        int y = 0;

        if (!msg.IsOutgoing && activeConversation.IsGroup)
        {
            var lblSender = new Label
            {
                Text = msg.SenderName,
                Font = smallMutedFont,
                ForeColor = MutedTextColor,
                BackColor = Color.White,
                AutoSize = true,
                Location = new Point(incomingLeft + 4, y),
            };
            rowPanel.Controls.Add(lblSender);
            y += lblSender.PreferredHeight + 2;
        }

        // Stacked Reply Visual Layout: header with reply arrow -> tucked muted quote bubble -> main bubble
        if (!string.IsNullOrWhiteSpace(msg.ReplyLabel))
        {
            var flpReplyHeader = new FlowLayoutPanel
            {
                AutoSize = true,
                AutoSizeMode = AutoSizeMode.GrowAndShrink,
                BackColor = Color.White,
                WrapContents = false,
                Margin = Padding.Empty,
                Padding = Padding.Empty,
            };
            flpReplyHeader.Controls.Add(new PictureBox
            {
                Image = GetIcon("corner-reply"),
                Size = new Size(Scale(20), Scale(20)),
                SizeMode = PictureBoxSizeMode.CenterImage,
                Margin = new Padding(0, 1, Scale(4), 0),
                BackColor = Color.White,
            });
            flpReplyHeader.Controls.Add(new Label
            {
                Text = msg.ReplyLabel,
                Font = smallMutedFont,
                ForeColor = MutedTextColor,
                BackColor = Color.White,
                AutoSize = true,
                Margin = Padding.Empty,
            });
            int headerW = flpReplyHeader.PreferredSize.Width;
            flpReplyHeader.Location = new Point(msg.IsOutgoing ? Math.Max(0, feedWidth - headerW - 4) : incomingLeft + 4, y);
            rowPanel.Controls.Add(flpReplyHeader);
            y += flpReplyHeader.PreferredSize.Height + 3;

            if (!string.IsNullOrWhiteSpace(msg.ReplyQuoteText))
            {
                var lblQuote = new Label
                {
                    Text = msg.ReplyQuoteText,
                    Font = smallMutedFont,
                    ForeColor = MutedTextColor,
                    BackColor = ReplyQuoteBgColor,
                    AutoSize = true,
                    MaximumSize = new Size(maxBubbleWidth - 28, 0),
                    Location = new Point(10, 6),
                };
                Size quoteSize = lblQuote.PreferredSize;
                var pnlQuote = new Panel
                {
                    BackColor = ReplyQuoteBgColor,
                    Size = new Size(quoteSize.Width + 20, quoteSize.Height + 16),
                };
                pnlQuote.Controls.Add(lblQuote);
                ControlLayout.ApplyRoundedCorners(pnlQuote, 12);
                pnlQuote.Location = new Point(msg.IsOutgoing ? Math.Max(0, feedWidth - pnlQuote.Width) : incomingLeft, y);
                rowPanel.Controls.Add(pnlQuote);
                // Tuck closely above the main reply bubble (slight 6px overlap)
                y += pnlQuote.Height - 6;
            }
        }

        Panel bubble = CreateMessageBubble(msg, maxBubbleWidth);
        int bubbleX = msg.IsOutgoing ? Math.Max(0, feedWidth - bubble.Width) : incomingLeft;
        bubble.Location = new Point(bubbleX, y);
        rowPanel.Controls.Add(bubble);
        bubble.BringToFront();

        if (!msg.IsOutgoing)
        {
            var picAvatar = new PictureBox
            {
                Image = TrackImage(ChatSampleData.CreateAvatarBitmap(msg.SenderInitials, msg.SenderAvatarColor, avatarSize, false)),
                Size = new Size(avatarSize, avatarSize),
                Location = new Point(0, y + Math.Max(0, bubble.Height - avatarSize)),
                SizeMode = PictureBoxSizeMode.CenterImage,
                BackColor = Color.White,
            };
            rowPanel.Controls.Add(picAvatar);
        }

        // Hover Action Bar right next to the message bubble (left for outgoing, right for incoming)
        FlowLayoutPanel actionBar = CreateHoverActionBar(msg);
        int actionX = msg.IsOutgoing
            ? Math.Max(0, bubble.Left - actionBar.Width - 6)
            : Math.Min(feedWidth - actionBar.Width, bubble.Right + 6);
        actionBar.Location = new Point(actionX, y + Math.Max(0, (bubble.Height - actionBar.Height) / 2));
        actionBar.Visible = false;
        rowPanel.Controls.Add(actionBar);
        actionBar.BringToFront();

        y += bubble.Height + 3;

        if (!string.IsNullOrWhiteSpace(msg.Reaction))
        {
            var lblReact = new Label
            {
                Text = $"{msg.Reaction} 1",
                Font = smallMutedFont,
                ForeColor = HeadingColor,
                BackColor = SoftSurfaceColor,
                AutoSize = true,
                Padding = new Padding(6, 2, 6, 2),
                BorderStyle = BorderStyle.FixedSingle,
            };
            int reactX = msg.IsOutgoing
                ? Math.Max(0, feedWidth - lblReact.PreferredWidth - 4)
                : incomingLeft + 4;
            lblReact.Location = new Point(reactX, y);
            rowPanel.Controls.Add(lblReact);
            y += lblReact.PreferredHeight + 3;
        }

        if (showDeliveryStatus && !string.IsNullOrWhiteSpace(msg.DeliveryStatus))
        {
            var lblStatus = new Label
            {
                Text = msg.DeliveryStatus,
                Font = smallMutedFont,
                ForeColor = MutedTextColor,
                BackColor = Color.White,
                AutoSize = true,
            };
            lblStatus.Location = new Point(Math.Max(0, feedWidth - lblStatus.PreferredWidth - 4), y);
            rowPanel.Controls.Add(lblStatus);
            y += lblStatus.PreferredHeight + 2;
        }

        rowPanel.Height = y + 2;
        WireAntiFlickerHover(rowPanel, actionBar);
        return rowPanel;
    }

    private Panel CreateMessageBubble(ChatMessage msg, int maxBubbleWidth)
    {
        Color bubbleBg = msg.IsRecalled
            ? SoftSurfaceColor
            : msg.IsOutgoing ? OutgoingBubbleColor : IncomingBubbleColor;
        Color textColor = msg.IsRecalled
            ? MutedTextColor
            : msg.IsOutgoing ? Color.White : HeadingColor;

        if (msg.IsVoiceMessage && !msg.IsRecalled)
        {
            var voiceBubble = new Panel { BackColor = bubbleBg, Size = new Size(164, 36), Cursor = Cursors.Hand };
            var picPlay = new PictureBox
            {
                Image = GetIcon(msg.IsOutgoing ? "play-white" : "play-dark"),
                Size = new Size(Scale(24), Scale(24)),
                Location = new Point(Scale(10), Scale(8)),
                SizeMode = PictureBoxSizeMode.CenterImage,
                BackColor = bubbleBg,
            };
            var lblVoice = new Label
            {
                Text = $"Tin nhắn thoại · {msg.VoiceDuration ?? "0:05"}",
                Font = bodyFont,
                ForeColor = textColor,
                BackColor = bubbleBg,
                AutoSize = true,
                Location = new Point(34, 9),
            };
            voiceBubble.Controls.Add(picPlay);
            voiceBubble.Controls.Add(lblVoice);
            voiceBubble.Click += (_, _) => ShowInfoDialog($"Đang phát tin nhắn thoại ({msg.VoiceDuration ?? "0:05"})...", "Tin nhắn thoại");
            ControlLayout.ApplyRoundedCorners(voiceBubble, 14);
            return voiceBubble;
        }

        string displayText = msg.IsEdited && !msg.IsRecalled ? $"{msg.Text} (đã chỉnh sửa)" : msg.Text;
        var lblBody = new Label
        {
            Text = displayText,
            Font = msg.IsRecalled ? italicMutedFont : bodyFont,
            ForeColor = textColor,
            BackColor = bubbleBg,
            AutoSize = true,
            MaximumSize = new Size(maxBubbleWidth - 24, 0),
            Location = new Point(12, 8),
        };
        Size textSize = lblBody.PreferredSize;
        var bubble = new Panel
        {
            BackColor = bubbleBg,
            Size = new Size(textSize.Width + 24, textSize.Height + 16),
        };
        bubble.Controls.Add(lblBody);
        ControlLayout.ApplyRoundedCorners(bubble, 14);
        return bubble;
    }

    private FlowLayoutPanel CreateHoverActionBar(ChatMessage msg)
    {
        var bar = new FlowLayoutPanel
        {
            Size = new Size(84, 28),
            BackColor = Color.White,
            WrapContents = false,
            Margin = Padding.Empty,
            Padding = Padding.Empty,
        };

        Button btnReact = CreateSmallActionButton("smile-small", "Bày tỏ cảm xúc", () => ShowReactionMenu(bar, msg));
        Button btnReply = CreateSmallActionButton("reply-small", "Trả lời", () => StartReplyToMessage(msg));
        Button btnMore = CreateSmallActionButton("more-vert", "Xem thêm", () => ShowMessageMoreMenu(bar, msg));

        bar.Controls.Add(btnReact);
        bar.Controls.Add(btnReply);
        bar.Controls.Add(btnMore);
        return bar;
    }

    private Button CreateSmallActionButton(string iconKey, string tooltip, Action onClick)
    {
        var btn = new Button
        {
            Image = GetIcon(iconKey),
            Size = new Size(Scale(30), Scale(30)),
            BackColor = Color.White,
            FlatStyle = FlatStyle.Flat,
            Cursor = Cursors.Hand,
            Margin = new Padding(Scale(1), 0, Scale(1), 0),
        };
        btn.FlatAppearance.BorderSize = 0;
        btn.FlatAppearance.MouseOverBackColor = QuickBtnBgColor;
        tipChats.SetToolTip(btn, tooltip);
        btn.Click += (_, _) => onClick();
        return btn;
    }

    private void ShowReactionMenu(Control anchor, ChatMessage msg)
    {
        var menu = new ContextMenuStrip();
        foreach (string reaction in new[] { "Thích", "Tim", "Haha", "Wow", "Buồn" })
        {
            string choice = reaction;
            menu.Items.Add(choice, null, (_, _) => ToggleMessageReaction(msg, choice));
        }

        menu.Closed += (_, _) => menu.Dispose();
        menu.Show(anchor, new Point(0, anchor.Height));
    }

    private void ShowMessageMoreMenu(Control anchor, ChatMessage msg)
    {
        var menu = new ContextMenuStrip();

        var itemEdit = new ToolStripMenuItem("Chỉnh sửa", GetIcon("pencil"), (_, _) => EditMessage(msg))
        {
            Enabled = msg.IsOutgoing && !msg.IsRecalled,
        };
        var itemRecall = new ToolStripMenuItem("Thu hồi", GetIcon("x"), (_, _) => RecallMessage(msg))
        {
            Enabled = msg.IsOutgoing && !msg.IsRecalled,
        };
        var itemForward = new ToolStripMenuItem("Chuyển tiếp", GetIcon("reply-small"), (_, _) => ForwardMessage(msg))
        {
            Enabled = !msg.IsRecalled,
        };
        var itemPin = new ToolStripMenuItem("Ghim", GetIcon("pin"), (_, _) => PinMessage(msg))
        {
            Enabled = !msg.IsRecalled,
        };

        menu.Items.AddRange([itemEdit, itemRecall, itemForward, itemPin]);
        menu.Closed += (_, _) => menu.Dispose();
        menu.Show(anchor, new Point(0, anchor.Height));
    }

    private static void WireAntiFlickerHover(Panel rowPanel, Control actionBar)
    {
        void ShowBar(object? sender, EventArgs e) => actionBar.Visible = true;
        void TryHideBar(object? sender, EventArgs e)
        {
            Point cursorPos = rowPanel.PointToClient(Cursor.Position);
            if (!rowPanel.ClientRectangle.Contains(cursorPos))
            {
                actionBar.Visible = false;
            }
        }

        AttachRecursive(rowPanel, ShowBar, TryHideBar);
    }

    private static void AttachRecursive(Control control, EventHandler onEnter, EventHandler onLeave)
    {
        control.MouseEnter += onEnter;
        control.MouseLeave += onLeave;
        foreach (Control child in control.Controls)
        {
            AttachRecursive(child, onEnter, onLeave);
        }
    }

    private void ScrollFeedToBottom()
    {
        if (pnlMessageFeed.VerticalScroll.Visible)
        {
            pnlMessageFeed.AutoScrollPosition = new Point(0, pnlMessageFeed.VerticalScroll.Maximum);
        }
    }

    private void ScrollToAndHighlightMessage(string messageId)
    {
        if (!messageRowLookup.TryGetValue(messageId, out Control? row))
        {
            return;
        }

        pnlMessageFeed.ScrollControlIntoView(row);
        row.BackColor = HighlightRowBgColor;

        var timer = new System.Windows.Forms.Timer { Interval = 1400 };
        timer.Tick += (_, _) =>
        {
            timer.Stop();
            timer.Dispose();
            if (!row.IsDisposed)
            {
                row.BackColor = Color.White;
            }
        };
        timer.Start();
    }
}
