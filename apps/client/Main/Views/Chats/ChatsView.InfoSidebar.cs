using client.Components.Layouts;
using client.Core.Theme;

namespace client.Main.Views.Chats;

public partial class ChatsView
{
    private void RenderInfoSidebar()
    {
        pnlChatInfo.SuspendLayout();
        int avatarSize = Scale(64);
        picInfoAvatar.Height = avatarSize;
        picInfoAvatar.Image = TrackImage(
            ChatAvatarFactory.Create(
                activeConversation.Initials,
                activeConversation.AvatarColor,
                avatarSize,
                activeConversation.IsOnline));
        lblInfoName.Text = activeConversation.Name;
        lblInfoStatus.Text = activeConversation.StatusText;

        ClearPanelControls(flpQuickActions);
        if (!activeConversation.IsGroup)
        {
            flpQuickActions.Controls.Add(CreateQuickActionItem("Trang cá nhân", userIcon, () =>
                ShowInfoDialog(
                    $"Hồ sơ của {activeConversation.Name} (tính năng đang phát triển).",
                    "Trang cá nhân")));
        }

        flpQuickActions.Controls.Add(CreateQuickActionItem(
            activeConversation.IsMuted ? "Bật thông báo" : "Tắt thông báo",
            activeConversation.IsMuted ? bellOffIcon : bellIcon,
            () =>
            {
                activeConversation.IsMuted = !activeConversation.IsMuted;
                RenderInfoSidebar();
            }));

        flpQuickActions.Controls.Add(CreateQuickActionItem("Tìm kiếm", quickSearchIcon, () =>
            ShowInfoDialog(
                $"Tìm kiếm tin nhắn trong \"{activeConversation.Name}\" (tính năng đang phát triển).",
                "Tìm kiếm")));

        int totalQuickWidth = flpQuickActions.Controls.Cast<Control>().Sum(control => control.Width + control.Margin.Horizontal);
        int leftPadding = Math.Max(Scale(8), (pnlChatInfo.ClientSize.Width - totalQuickWidth) / 2);
        flpQuickActions.Padding = new Padding(leftPadding, Scale(6), Scale(8), Scale(10));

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

        for (int index = sections.Length - 1; index >= 0; index--)
        {
            pnlInfoSections.Controls.Add(CreateInfoSectionRow(sections[index]));
        }

        pnlChatInfo.ResumeLayout(true);
    }

    private Panel CreateQuickActionItem(string caption, Bitmap? icon, Action onClick)
    {
        int itemWidth = Scale(76);
        int buttonSize = Scale(38);
        var item = new Panel
        {
            BackColor = AppPalette.Surface,
            Margin = new Padding(Scale(2), 0, Scale(2), 0),
            Size = new Size(itemWidth, Scale(82)),
        };

        var button = new Button
        {
            BackColor = AppPalette.PrimarySoft,
            Cursor = Cursors.Hand,
            FlatStyle = FlatStyle.Flat,
            Image = icon,
            Location = new Point((itemWidth - buttonSize) / 2, 0),
            Size = new Size(buttonSize, buttonSize),
        };
        button.FlatAppearance.BorderSize = 0;
        button.FlatAppearance.MouseOverBackColor = AppPalette.PrimarySoft;
        button.Click += (_, _) => onClick();
        ControlLayout.KeepRoundedCorners(button, buttonSize / 2);

        var label = new Label
        {
            BackColor = AppPalette.Surface,
            Font = fonts.Caption,
            ForeColor = AppPalette.TextBody,
            Location = new Point(0, Scale(42)),
            Size = new Size(itemWidth, Scale(38)),
            Text = caption,
            TextAlign = ContentAlignment.TopCenter,
        };

        item.Controls.Add(button);
        item.Controls.Add(label);
        return item;
    }

    private Panel CreateInfoSectionRow(string title)
    {
        var container = new Panel
        {
            AutoSize = true,
            AutoSizeMode = AutoSizeMode.GrowAndShrink,
            BackColor = AppPalette.Surface,
            Dock = DockStyle.Top,
            Padding = new Padding(0, 2, 0, 2),
            Tag = title,
        };

        var header = new Panel
        {
            BackColor = AppPalette.Surface,
            Cursor = Cursors.Hand,
            Dock = DockStyle.Top,
            Height = Scale(38),
            Padding = new Padding(Scale(6), 0, Scale(6), 0),
        };

        var titleLabel = new Label
        {
            AutoEllipsis = true,
            BackColor = AppPalette.Surface,
            Cursor = Cursors.Hand,
            Dock = DockStyle.Fill,
            Font = fonts.BodyStrong,
            ForeColor = AppPalette.TextPrimary,
            Text = title,
            TextAlign = ContentAlignment.MiddleLeft,
        };

        var chevronBox = new PictureBox
        {
            BackColor = AppPalette.Surface,
            Cursor = Cursors.Hand,
            Dock = DockStyle.Right,
            Image = chevronDownIcon,
            Size = new Size(Scale(22), Scale(38)),
            SizeMode = PictureBoxSizeMode.CenterImage,
        };

        var subPanel = new Panel
        {
            AutoSize = true,
            AutoSizeMode = AutoSizeMode.GrowAndShrink,
            BackColor = AppPalette.SurfaceMuted,
            Dock = DockStyle.Top,
            Padding = new Padding(Scale(12), Scale(6), Scale(10), Scale(6)),
            Visible = false,
        };

        string[] subItems = GetSectionSubItems(title);
        for (int index = subItems.Length - 1; index >= 0; index--)
        {
            string itemText = subItems[index];
            var subLabel = new Label
            {
                BackColor = AppPalette.SurfaceMuted,
                Cursor = Cursors.Hand,
                Dock = DockStyle.Top,
                Font = fonts.Caption,
                ForeColor = AppPalette.TextMuted,
                Height = Scale(26),
                Text = itemText,
                TextAlign = ContentAlignment.MiddleLeft,
            };
            subLabel.Click += (_, _) => ShowInfoDialog($"{itemText} (tính năng đang phát triển).", title);
            subPanel.Controls.Add(subLabel);
        }

        EventHandler toggle = (_, _) => subPanel.Visible = !subPanel.Visible;
        header.Click += toggle;
        titleLabel.Click += toggle;
        chevronBox.Click += toggle;

        header.Controls.Add(titleLabel);
        header.Controls.Add(chevronBox);
        container.Controls.Add(subPanel);
        container.Controls.Add(header);
        return container;
    }

    private string[] GetSectionSubItems(string title) => title switch
    {
        "Thành viên trong đoạn chat" => activeConversation.Members.Count > 0
            ? activeConversation.Members.ToArray()
            : ["Bạn"],
        "Quyền riêng tư và hỗ trợ" => activeConversation.IsGroup
            ? ["Rời khỏi nhóm", "Báo cáo"]
            : ["Chặn", "Báo cáo"],
        "Thông tin về đoạn chat" => [
            activeConversation.PinnedContent is not null
                ? "Xem tin nhắn đã ghim"
                : "Chưa có tin nhắn đã ghim",
        ],
        "Tùy chỉnh đoạn chat" => ["Đổi chủ đề", "Đổi biệt danh"],
        "Tùy chọn nhóm" => ["Phê duyệt thành viên mới", "Liên kết mời tham gia"],
        _ => ["Chưa có tệp hoặc ảnh nào được chia sẻ"],
    };
}
