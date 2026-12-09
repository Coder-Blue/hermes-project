using client.Components.Layouts;
namespace client.Main.Views.Friends;

partial class FriendsView
{
    private void BuildNavigationMenu()
    {
        pnlSidebarMenu.Controls.Clear();
        navItems.Clear();

        for (int i = NavDefinitions.Length - 1; i >= 0; i--)
        {
            (FriendsSection section, string title, string iconKey) = NavDefinitions[i];

            var row = new Panel
            {
                Name = $"pnlNav{section}",
                Dock = DockStyle.Top,
                Height = Scale(46),
                BackColor = Color.White,
                Cursor = Cursors.Hand,
                Padding = new Padding(Scale(10), Scale(6), Scale(10), Scale(6)),
                Margin = new Padding(0, 0, 0, Scale(4)),
            };
            row.SizeChanged += (_, _) => ControlLayout.ApplyRoundedCorners(row, Scale(8));

            var pic = new PictureBox
            {
                Image = GetIcon($"{iconKey}-dark"),
                Dock = DockStyle.Left,
                Width = Scale(26),
                SizeMode = PictureBoxSizeMode.CenterImage,
                BackColor = Color.White,
                Cursor = Cursors.Hand,
                TabStop = false,
            };

            var lbl = new Label
            {
                Text = title,
                Dock = DockStyle.Fill,
                Padding = new Padding(Scale(8), 0, 0, 0),
                TextAlign = ContentAlignment.MiddleLeft,
                Font = navFont,
                ForeColor = HeadingColor,
                BackColor = Color.White,
                AutoEllipsis = true,
                Cursor = Cursors.Hand,
            };

            EventHandler onSelect = (_, _) => SelectSection(section);
            EventHandler onEnter = (_, _) =>
            {
                if (activeSection != section)
                {
                    SetNavRowColors(row, pic, lbl, HoverRowBgColor, HeadingColor, navFont);
                }
            };
            EventHandler onLeave = (_, _) =>
            {
                if (activeSection != section && !row.ClientRectangle.Contains(row.PointToClient(Cursor.Position)))
                {
                    SetNavRowColors(row, pic, lbl, Color.White, HeadingColor, navFont);
                }
            };

            foreach (Control c in new Control[] { row, pic, lbl })
            {
                c.Click += onSelect;
                c.MouseEnter += onEnter;
                c.MouseLeave += onLeave;
            }

            row.Controls.Add(lbl);
            row.Controls.Add(pic);
            pnlSidebarMenu.Controls.Add(row);
            navItems[section] = (row, pic, lbl);
        }
    }

    private void UpdateNavigationHighlight()
    {
        foreach ((FriendsSection section, string _, string iconKey) in NavDefinitions)
        {
            if (!navItems.TryGetValue(section, out (Panel Row, PictureBox Icon, Label Text) item))
            {
                continue;
            }

            bool isActive = section == activeSection;
            Color bg = isActive ? ActiveNavBgColor : Color.White;
            Color fg = isActive ? ActiveNavTextColor : HeadingColor;
            Font? font = isActive ? navActiveFont : navFont;
            item.Icon.Image = GetIcon(isActive ? $"{iconKey}-active" : $"{iconKey}-dark");
            SetNavRowColors(item.Row, item.Icon, item.Text, bg, fg, font);
            ControlLayout.ApplyRoundedCorners(item.Row, Scale(8));
        }
    }

    private static void SetNavRowColors(Panel row, PictureBox pic, Label lbl, Color bg, Color fg, Font? font)
    {
        row.BackColor = bg;
        pic.BackColor = bg;
        lbl.BackColor = bg;
        lbl.ForeColor = fg;
        if (font is not null)
        {
            lbl.Font = font;
        }
    }

    private void ConfigureToolbarOptionsForSection(FriendsSection section)
    {
        isSyncingControls = true;
        txtSearchFriend.Text = string.Empty;

        bool showToolbar = section == FriendsSection.FriendsList;
        tblFilterToolbar.Visible = showToolbar;

        if (section == FriendsSection.FriendsList)
        {
            txtSearchFriend.PlaceholderText = "Tìm bạn";
            cmbSortFriends.Items.Clear();
            cmbSortFriends.Items.AddRange(["Tên (A-Z)", "Tên (Z-A)"]);
            cmbSortFriends.SelectedIndex = 0;

            cmbFilterFriends.Items.Clear();
            cmbFilterFriends.Items.AddRange(["Tất cả", "Bạn mới", "Đang hoạt động"]);
            cmbFilterFriends.SelectedIndex = 0;
        }

        isSyncingControls = false;
    }

    private void GlobalSearch_SizeChanged(object? sender, EventArgs e) => ControlLayout.ApplyRoundedCorners(pnlGlobalSearchBox, Scale(8));

    private void txtGlobalSearch_TextChanged(object? sender, EventArgs e) => RenderActiveSection();

    private void txtSearchFriend_TextChanged(object? sender, EventArgs e)
    {
        if (!isSyncingControls)
        {
            RenderActiveSection();
        }
    }

    private void FilterOrSort_Changed(object? sender, EventArgs e)
    {
        if (!isSyncingControls)
        {
            RenderActiveSection();
        }
    }

    private void pnlListContainer_Resize(object? sender, EventArgs e)
    {
        if (IsHandleCreated && Visible)
        {
            RenderActiveSection();
        }
    }

    private void btnAddFriend_Click(object? sender, EventArgs e)
    {
        string? target = FriendDialogs.PromptAddFriend(this);
        if (string.IsNullOrWhiteSpace(target))
        {
            return;
        }

        string displayName = target.TrimStart('@');
        sentRequests.Insert(0, new FriendRequestItem
        {
            Name = displayName,
            Initials = FriendSampleData.BuildInitials(displayName),
            Handle = target.StartsWith('@') ? target : $"@{displayName.ToLowerInvariant().Replace(" ", string.Empty)}",
            AvatarColor = PrimaryButtonColor,
            TimeText = "Vừa xong",
            Note = "Đã gửi lời mời kết bạn",
        });

        ShowInfoDialog($"Đã gửi lời mời kết bạn đến {target}.", "Thêm bạn");
        if (activeSection == FriendsSection.FriendRequests)
        {
            RenderActiveSection();
        }
    }
}
