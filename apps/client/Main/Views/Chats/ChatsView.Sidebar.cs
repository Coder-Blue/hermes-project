using client.Components.Layouts;
using MaterialSkin.Controls;

namespace client.Main.Views.Chats;

partial class ChatsView
{
    private void RenderInfoSidebar()
    {
        if (!IsHandleCreated)
        {
            return;
        }

        pnlInfoDetails.SuspendLayout();
        int infoAvatarSize = Scale(60);
        picInfoAvatar.Height = infoAvatarSize;
        picInfoAvatar.Image = TrackImage(
            ChatSampleData.CreateAvatarBitmap(activeConversation.Initials, activeConversation.AvatarColor, infoAvatarSize, activeConversation.IsOnline));
        lblInfoName.Text = activeConversation.Name;
        lblInfoHandle.Text = activeConversation.UsernameHandle;
        lblInfoHandle.Visible = !activeConversation.IsGroup;
        lblInfoStatus.Text = activeConversation.StatusText;
        pnlE2eeBadge.Visible = !activeConversation.IsGroup;
        if (pnlE2eeBadge.Visible)
        {
            ControlLayout.ApplyRoundedCorners(pnlE2eeBadge, 12);
        }

        ClearPanelControls(flpQuickActions);
        if (!activeConversation.IsGroup)
        {
            flpQuickActions.Controls.Add(CreateQuickActionItem("Trang cá nhân", GetIcon("user"), OpenActiveProfileDialog));
        }

        flpQuickActions.Controls.Add(CreateQuickActionItem(
            activeConversation.IsMuted ? "Bật thông báo" : "Tắt thông báo",
            GetIcon(activeConversation.IsMuted ? "bell-off" : "bell"),
            () =>
            {
                activeConversation.IsMuted = !activeConversation.IsMuted;
                RenderInfoSidebar();
            }));

        flpQuickActions.Controls.Add(CreateQuickActionItem("Tìm kiếm", GetIcon("search"), OpenChatSearch));

        int totalQuickWidth = flpQuickActions.Controls.Cast<Control>().Sum(c => c.Width + c.Margin.Horizontal);
        int leftPad = Math.Max(Scale(6), (pnlChatInfo.ClientSize.Width - totalQuickWidth) / 2);
        flpQuickActions.Padding = new Padding(leftPad, Scale(6), Scale(6), Scale(8));

        ClearPanelControls(pnlInfoSections);
        string[] sections = activeConversation.IsGroup
            ? [
                "Thông tin về đoạn chat",
                "Tùy chỉnh đoạn chat",
                "Tùy chọn nhóm",
                "Thành viên trong đoạn chat",
                "File phương tiện, file và liên kết",
                "Quyền riêng tư và hỗ trợ",
            ]
            : [
                "Thông tin về đoạn chat",
                "Tùy chỉnh đoạn chat",
                "File phương tiện và file",
                "Quyền riêng tư và hỗ trợ",
            ];

        for (int i = sections.Length - 1; i >= 0; i--)
        {
            pnlInfoSections.Controls.Add(CreateInfoSectionRow(sections[i]));
        }

        pnlInfoDetails.ResumeLayout(true);
    }

    private Panel CreateQuickActionItem(string caption, Bitmap? icon, Action onClick)
    {
        int itemWidth = Scale(96);
        int itemHeight = Scale(82);
        int buttonSize = Scale(38);
        var item = new Panel
        {
            Size = new Size(itemWidth, itemHeight),
            BackColor = Color.White,
            Margin = new Padding(Scale(2), 0, Scale(2), 0),
        };
        var button = new Button
        {
            Image = icon,
            Size = new Size(buttonSize, buttonSize),
            Location = new Point((itemWidth - buttonSize) / 2, 0),
            BackColor = QuickBtnBgColor,
            FlatStyle = FlatStyle.Flat,
            Cursor = Cursors.Hand,
        };
        button.FlatAppearance.BorderSize = 0;
        button.Click += (_, _) => onClick();
        button.SizeChanged += (_, _) => ControlLayout.ApplyRoundedCorners(button, button.Height / 2);
        ControlLayout.ApplyRoundedCorners(button, button.Height / 2);

        var label = new Label
        {
            Text = caption,
            Font = smallMutedFont,
            ForeColor = HeadingColor,
            BackColor = Color.White,
            TextAlign = ContentAlignment.TopCenter,
            Location = new Point(0, Scale(42)),
            Size = new Size(itemWidth, Scale(38)),
        };
        item.Controls.Add(button);
        item.Controls.Add(label);
        return item;
    }

    private Panel CreateInfoSectionRow(string title)
    {
        bool isExpanded = expandedSections.Contains(title);
        var container = new Panel
        {
            Dock = DockStyle.Top,
            AutoSize = true,
            AutoSizeMode = AutoSizeMode.GrowAndShrink,
            BackColor = Color.White,
            Tag = title,
            Padding = new Padding(0, 2, 0, 2),
        };

        var header = new Panel
        {
            Dock = DockStyle.Top,
            Height = Scale(36),
            BackColor = Color.White,
            Cursor = Cursors.Hand,
            Padding = new Padding(Scale(4), 0, Scale(4), 0),
        };
        var lblTitle = new Label
        {
            Text = title,
            Font = sectionFont,
            ForeColor = HeadingColor,
            BackColor = Color.White,
            Dock = DockStyle.Fill,
            TextAlign = ContentAlignment.MiddleLeft,
            AutoEllipsis = true,
            Cursor = Cursors.Hand,
        };
        var picChevron = new PictureBox
        {
            Image = GetIcon(isExpanded ? "chevron-up" : "chevron-down"),
            Dock = DockStyle.Right,
            Size = new Size(Scale(34), Scale(36)),
            SizeMode = PictureBoxSizeMode.CenterImage,
            BackColor = Color.White,
            Cursor = Cursors.Hand,
        };

        var subPanel = new Panel
        {
            Dock = DockStyle.Top,
            AutoSize = true,
            AutoSizeMode = AutoSizeMode.GrowAndShrink,
            BackColor = Color.White,
            Padding = new Padding(Scale(4), Scale(2), Scale(4), Scale(6)),
            Visible = isExpanded,
        };
        PopulateSectionContent(subPanel, title);

        EventHandler toggle = (_, _) =>
        {
            bool next = !subPanel.Visible;
            subPanel.Visible = next;
            picChevron.Image = GetIcon(next ? "chevron-up" : "chevron-down");
            if (next)
            {
                expandedSections.Add(title);
            }
            else
            {
                expandedSections.Remove(title);
            }
        };
        header.Click += toggle;
        lblTitle.Click += toggle;
        picChevron.Click += toggle;

        header.Controls.Add(lblTitle);
        header.Controls.Add(picChevron);
        container.Controls.Add(subPanel);
        container.Controls.Add(header);
        return container;
    }

    private void PopulateSectionContent(Panel subPanel, string title)
    {
        List<Control> rows = [];
        switch (title)
        {
            case "Thông tin về đoạn chat":
                rows.Add(CreateSettingActionRow("pin", "Xem tin nhắn đã ghim", null, () =>
                {
                    string content = string.IsNullOrWhiteSpace(activeConversation.PinnedContent)
                        ? "Chưa có tin nhắn nào được ghim."
                        : $"{activeConversation.PinnedSender}: {activeConversation.PinnedContent}";
                    ShowInfoDialog(content, "Tin nhắn đã ghim");
                }));
                break;

            case "Tùy chỉnh đoạn chat":
                if (activeConversation.IsGroup)
                {
                    rows.Add(CreateSettingActionRow("pencil", "Đổi tên đoạn chat", null, () =>
                    {
                        string? name = ChatDialogs.PromptText(this, "Đổi tên đoạn chat", "Nhập tên nhóm mới:", activeConversation.Name);
                        if (!string.IsNullOrWhiteSpace(name))
                        {
                            activeConversation.Name = name;
                            RenderConversationList();
                            LoadActiveConversation();
                        }
                    }));
                    rows.Add(CreateSettingActionRow("image", "Thay đổi ảnh", null, () => ShowInfoDialog("Chọn ảnh nhóm mới (tính năng đang phát triển).", "Thay đổi ảnh")));
                }

                rows.Add(CreateSettingActionRow("palette", "Đổi chủ đề", null, () => ShowInfoDialog("Chọn chủ đề đoạn chat (tính năng đang phát triển).", "Đổi chủ đề")));
                rows.Add(CreateSettingActionRow("smile", "Thay đổi biểu tượng cảm xúc", null, () => ShowInfoDialog("Chọn biểu tượng cảm xúc nhanh (tính năng đang phát triển).", "Biểu tượng cảm xúc")));
                rows.Add(CreateSettingActionRow("type", "Chỉnh sửa biệt danh", null, () => ShowInfoDialog("Chỉnh sửa biệt danh thành viên (tính năng đang phát triển).", "Chỉnh sửa biệt danh")));
                break;

            case "Tùy chọn nhóm":
                rows.Add(CreateAdminApprovalRow());
                break;

            case "Thành viên trong đoạn chat":
                foreach (ChatMember member in activeConversation.Members)
                {
                    rows.Add(CreateMemberRow(member));
                }

                rows.Add(CreateSettingActionRow("user-plus", "Thêm người", null, () =>
                    ShowInfoDialog("Chọn bạn bè để thêm vào nhóm (tính năng đang phát triển).", "Thêm người")));
                break;

            case "File phương tiện, file và liên kết":
                rows.Add(CreateSettingActionRow("image", "File phương tiện", null, () => ShowInfoDialog("Chưa có hình ảnh hoặc video được chia sẻ.", "File phương tiện")));
                rows.Add(CreateSettingActionRow("file-text", "File", null, () => ShowInfoDialog("Chưa có tệp nào được chia sẻ.", "File")));
                rows.Add(CreateSettingActionRow("link", "Liên kết", null, () => ShowInfoDialog("https://docs.hermes.app/nt106", "Liên kết")));
                break;

            case "File phương tiện và file":
                rows.Add(CreateSettingActionRow("image", "File phương tiện", null, () => ShowInfoDialog("Chưa có hình ảnh hoặc video được chia sẻ.", "File phương tiện")));
                rows.Add(CreateSettingActionRow("file-text", "File", null, () => ShowInfoDialog("Chưa có tệp nào được chia sẻ.", "File")));
                break;

            case "Quyền riêng tư và hỗ trợ":
                if (activeConversation.IsGroup)
                {
                    rows.Add(CreateSettingActionRow("bell", "Thông báo về đoạn chat", activeConversation.IsMuted ? "Đang tắt" : "Đang bật", () =>
                    {
                        activeConversation.IsMuted = !activeConversation.IsMuted;
                        RenderInfoSidebar();
                    }));
                }
                else
                {
                    rows.Add(CreateSettingActionRow(activeConversation.IsMuted ? "bell-off" : "bell", "Tắt thông báo", activeConversation.IsMuted ? "Đang tắt" : "Đang bật", () =>
                    {
                        activeConversation.IsMuted = !activeConversation.IsMuted;
                        RenderInfoSidebar();
                    }));
                }

                rows.Add(CreateSettingActionRow("shield", "Quyền với tin nhắn", null, () => ShowInfoDialog("Cài đặt quyền nhắn tin (tính năng đang phát triển).", "Quyền với tin nhắn")));
                rows.Add(CreateSettingActionRow("eye", "Thông báo đã đọc", activeConversation.ReadReceiptsEnabled ? "Bật" : "Tắt", () =>
                {
                    activeConversation.ReadReceiptsEnabled = !activeConversation.ReadReceiptsEnabled;
                    RenderInfoSidebar();
                }));

                if (!activeConversation.IsGroup)
                {
                    rows.Add(CreateSettingActionRow("lock-dark", "Xác minh mã hóa đầu cuối", null, () => ShowInfoDialog("Đoạn chat này được bảo vệ bằng mã hóa đầu cuối.", "Mã hóa đầu cuối")));
                    rows.Add(CreateSettingActionRow("circle-slash", "Hạn chế", null, () => ShowInfoDialog($"Đã hạn chế tài khoản {activeConversation.Name} (bản thử nghiệm).", "Hạn chế")));
                    rows.Add(CreateSettingActionRow("minus-circle", "Chặn", null, () => ShowInfoDialog($"Đã chặn {activeConversation.Name} (bản thử nghiệm).", "Chặn")));
                }

                rows.Add(CreateSettingActionRow("alert-octagon", "Báo cáo", "Góp ý và báo cáo cuộc trò chuyện", () =>
                    ShowInfoDialog("Đã mở biểu mẫu báo cáo cuộc trò chuyện (bản thử nghiệm).", "Báo cáo"), isDanger: true));

                if (activeConversation.IsGroup)
                {
                    rows.Add(CreateSettingActionRow("log-out", "Rời nhóm", null, () =>
                        ShowInfoDialog($"Bạn đã chọn rời khỏi nhóm {activeConversation.Name} (bản thử nghiệm).", "Rời nhóm"), isDanger: true));
                }

                break;
        }

        for (int i = rows.Count - 1; i >= 0; i--)
        {
            subPanel.Controls.Add(rows[i]);
        }
    }

    private Panel CreateSettingActionRow(string iconKey, string labelText, string? subtitle, Action onClick, bool isDanger = false)
    {
        bool hasSubtitle = !string.IsNullOrWhiteSpace(subtitle);
        var row = new Panel
        {
            Dock = DockStyle.Top,
            Height = hasSubtitle ? Scale(44) : Scale(34),
            BackColor = Color.White,
            Cursor = Cursors.Hand,
            Padding = new Padding(Scale(4), Scale(3), Scale(4), Scale(3)),
        };
        var pic = new PictureBox
        {
            Image = GetIcon(iconKey),
            Dock = DockStyle.Left,
            Width = Scale(24),
            SizeMode = PictureBoxSizeMode.CenterImage,
            BackColor = Color.White,
            Cursor = Cursors.Hand,
        };
        var textPanel = new Panel
        {
            Dock = DockStyle.Fill,
            BackColor = Color.White,
            Padding = new Padding(Scale(6), 0, 0, 0),
            Cursor = Cursors.Hand,
        };
        var lblMain = new Label
        {
            Text = labelText,
            Font = smallMutedFont,
            ForeColor = isDanger ? DangerRedColor : HeadingColor,
            BackColor = Color.White,
            Dock = hasSubtitle ? DockStyle.Top : DockStyle.Fill,
            Height = Scale(18),
            TextAlign = ContentAlignment.MiddleLeft,
            AutoEllipsis = true,
            Cursor = Cursors.Hand,
        };
        textPanel.Controls.Add(lblMain);

        if (hasSubtitle)
        {
            var lblSub = new Label
            {
                Text = subtitle,
                Font = tinyMutedFont,
                ForeColor = MutedTextColor,
                BackColor = Color.White,
                Dock = DockStyle.Fill,
                TextAlign = ContentAlignment.TopLeft,
                AutoEllipsis = true,
                Cursor = Cursors.Hand,
            };
            lblSub.Click += (_, _) => onClick();
            textPanel.Controls.Add(lblSub);
            lblSub.BringToFront();
        }

        EventHandler click = (_, _) => onClick();
        row.Click += click;
        pic.Click += click;
        textPanel.Click += click;
        lblMain.Click += click;
        row.Controls.Add(textPanel);
        row.Controls.Add(pic);
        return row;
    }

    private Panel CreateAdminApprovalRow()
    {
        var row = new Panel
        {
            Dock = DockStyle.Top,
            Height = Scale(92),
            BackColor = Color.White,
            Padding = new Padding(Scale(4)),
        };
        var sw = new MaterialSwitch
        {
            Dock = DockStyle.Right,
            Width = Scale(54),
            Checked = activeConversation.RequiresAdminApproval,
            Text = string.Empty,
        };
        sw.CheckedChanged += (_, _) => activeConversation.RequiresAdminApproval = sw.Checked;

        var textPanel = new Panel { Dock = DockStyle.Fill, BackColor = Color.White, Padding = new Padding(0, 0, 4, 0) };
        var lblTitle = new Label
        {
            Text = "Cần quản trị viên phê duyệt",
            Font = sectionFont,
            ForeColor = HeadingColor,
            BackColor = Color.White,
            Dock = DockStyle.Top,
            Height = Scale(40),
        };
        var lblSub = new Label
        {
            Text = "Quản trị viên cần phê duyệt tất cả yêu cầu tham gia nhóm chat.",
            Font = tinyMutedFont,
            ForeColor = MutedTextColor,
            BackColor = Color.White,
            Dock = DockStyle.Fill,
        };
        textPanel.Controls.Add(lblSub);
        textPanel.Controls.Add(lblTitle);
        row.Controls.Add(textPanel);
        row.Controls.Add(sw);
        return row;
    }

    private Panel CreateMemberRow(ChatMember member)
    {
        int memberAvatarSize = Scale(30);
        var row = new Panel
        {
            Dock = DockStyle.Top,
            Height = Scale(44),
            BackColor = Color.White,
            Padding = new Padding(Scale(2), Scale(4), Scale(2), Scale(4)),
        };
        var pic = new PictureBox
        {
            Image = TrackImage(ChatSampleData.CreateAvatarBitmap(member.Initials, member.AvatarColor, memberAvatarSize, false)),
            Dock = DockStyle.Left,
            Width = Scale(34),
            SizeMode = PictureBoxSizeMode.CenterImage,
            BackColor = Color.White,
        };
        var btnMore = new Button
        {
            Image = GetIcon("more-horiz"),
            Dock = DockStyle.Right,
            Width = Scale(26),
            FlatStyle = FlatStyle.Flat,
            BackColor = Color.White,
            Cursor = Cursors.Hand,
        };
        btnMore.FlatAppearance.BorderSize = 0;
        btnMore.FlatAppearance.MouseOverBackColor = QuickBtnBgColor;
        btnMore.FlatAppearance.MouseDownBackColor = SelectedItemBgColor;
        ControlLayout.KeepRoundedCorners(btnMore, 8);
        btnMore.Click += (_, _) =>
        {
            var menu = new ContextMenuStrip();
            menu.Items.Add("Xem trang cá nhân", GetIcon("user"), (_, _) => ShowInfoDialog($"Trang cá nhân của {member.Name} ({member.Handle}).", "Trang cá nhân"));
            menu.Items.Add("Chỉ định làm quản trị viên", GetIcon("shield"), (_, _) => ShowInfoDialog($"Đã chỉ định {member.Name} làm quản trị viên (bản thử nghiệm).", "Quản trị viên"));
            menu.Items.Add("Xóa khỏi nhóm", GetIcon("log-out"), (_, _) =>
            {
                activeConversation.Members.Remove(member);
                RenderInfoSidebar();
            });
            menu.Closed += (_, _) => menu.Dispose();
            menu.Show(btnMore, new Point(0, btnMore.Height));
        };

        var textPanel = new Panel { Dock = DockStyle.Fill, BackColor = Color.White, Padding = new Padding(4, 0, 4, 0) };
        var lblName = new Label
        {
            Text = member.Name,
            Font = sectionFont,
            ForeColor = HeadingColor,
            BackColor = Color.White,
            Dock = DockStyle.Top,
            Height = Scale(18),
            AutoEllipsis = true,
        };
        var lblSub = new Label { Text = member.Subtitle, Font = tinyMutedFont, ForeColor = MutedTextColor, BackColor = Color.White, Dock = DockStyle.Fill, AutoEllipsis = true };
        textPanel.Controls.Add(lblSub);
        textPanel.Controls.Add(lblName);

        row.Controls.Add(textPanel);
        row.Controls.Add(pic);
        row.Controls.Add(btnMore);
        return row;
    }
}
