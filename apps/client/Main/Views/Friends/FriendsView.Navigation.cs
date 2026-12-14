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
                Height = Scale(50),
                BackColor = Color.White,
                Cursor = Cursors.Hand,
                Padding = new Padding(Scale(12), Scale(6), Scale(12), Scale(6)),
                Margin = new Padding(0, 0, 0, Scale(4)),
            };
            var pic = new PictureBox
            {
                Image = GetIcon($"{iconKey}-dark"),
                Dock = DockStyle.Left,
                Width = 26,
                SizeMode = PictureBoxSizeMode.CenterImage,
                BackColor = Color.White,
                Cursor = Cursors.Hand,
                TabStop = false,
            };

            var lbl = new Label
            {
                Text = title,
                AutoSize = false,
                TextAlign = ContentAlignment.MiddleLeft,
                Font = navFont,
                ForeColor = HeadingColor,
                BackColor = Color.White,
                AutoEllipsis = true,
                Cursor = Cursors.Hand,
            };

            bool isLayingOutRow = false;
            void LayoutRow()
            {
                if (isLayingOutRow)
                {
                    return;
                }

                isLayingOutRow = true;
                try
                {
                    ControlLayout.ApplyRoundedCorners(row, Scale(12));
                    int left = pic.Right + Scale(10);
                    lbl.Bounds = new Rectangle(
                        left,
                        0,
                        Math.Max(0, row.ClientSize.Width - left - row.Padding.Right),
                        row.ClientSize.Height);
                }
                finally
                {
                    isLayingOutRow = false;
                }
            }

            row.SizeChanged += (_, _) => LayoutRow();
            row.Layout += (_, _) => LayoutRow();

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
            LayoutRow();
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
            ControlLayout.ApplyRoundedCorners(item.Row, Scale(12));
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
            cmbSortFriends.SetItems("Tên (A-Z)", "Tên (Z-A)");
            cmbSortFriends.SelectedIndex = 0;

            cmbFilterFriends.SetItems("Tất cả", "Bạn mới", "Đang hoạt động");
            cmbFilterFriends.SelectedIndex = 0;
        }

        isSyncingControls = false;
    }

    private void SearchHost_Resize(object? sender, EventArgs e) => LayoutSearchInputs();

    private void EnsureSearchPlaceholders()
    {
        if (lblGlobalSearchPlaceholder is null)
        {
            lblGlobalSearchPlaceholder = CreateSearchPlaceholder(pnlGlobalSearchBox, txtGlobalSearch, "Tìm kiếm");
            lblSearchFriendPlaceholder = CreateSearchPlaceholder(pnlSearchFriendBox, txtSearchFriend, "Tìm bạn");
        }

        ApplySearchPlaceholderStyle(lblGlobalSearchPlaceholder);
        ApplySearchPlaceholderStyle(lblSearchFriendPlaceholder!);
    }

    private void ApplySearchPlaceholderStyle(Label placeholder)
    {
        placeholder.BackColor = Color.Transparent;
        placeholder.Font = itemSubFont;
        placeholder.ForeColor = MutedTextColor;
    }

    private Label CreateSearchPlaceholder(Panel host, TextBox input, string text)
    {
        var label = new Label
        {
            AutoSize = false,
            BackColor = Color.Transparent,
            Cursor = Cursors.IBeam,
            Font = itemSubFont,
            ForeColor = MutedTextColor,
            Name = $"{input.Name}Placeholder",
            TabStop = false,
            Text = text,
            TextAlign = ContentAlignment.MiddleLeft,
        };
        label.Click += (_, _) => input.Focus();
        input.TextChanged += (_, _) => UpdateSearchPlaceholders();
        host.Controls.Add(label);
        label.BringToFront();
        return label;
    }

    private void LayoutSearchInputs()
    {
        CenterSearchText(pnlGlobalSearchBox, picGlobalSearch, txtGlobalSearch, lblGlobalSearchPlaceholder);
        CenterSearchText(pnlSearchFriendBox, picSearchFriend, txtSearchFriend, lblSearchFriendPlaceholder);
        UpdateSearchPlaceholders();
    }

    private void UpdateSearchPlaceholders()
    {
        if (lblGlobalSearchPlaceholder is not null)
        {
            lblGlobalSearchPlaceholder.Visible = txtGlobalSearch.TextLength == 0;
        }

        if (lblSearchFriendPlaceholder is not null)
        {
            lblSearchFriendPlaceholder.Visible = txtSearchFriend.TextLength == 0;
        }
    }

    private void CenterSearchText(Panel host, PictureBox icon, TextBox input, Label? placeholder)
    {
        int height = Math.Max(input.PreferredHeight, icon.Height);
        int left = icon.Right + Scale(4);
        int width = Math.Max(0, host.ClientSize.Width - host.Padding.Right - left);
        input.SetBounds(left, icon.Top, width, height);

        if (placeholder is not null)
        {
            int textHeight = Math.Max(Scale(20), TextRenderer.MeasureText(placeholder.Text, placeholder.Font).Height);
            placeholder.Bounds = new Rectangle(
                left,
                icon.Top + Math.Max(0, (icon.Height - textHeight) / 2) - Scale(2),
                Math.Max(0, host.ClientSize.Width - host.Padding.Right - left),
                textHeight);
            placeholder.Visible = input.TextLength == 0;
        }
    }

    private void CenterSearchText(Panel host, PictureBox icon, TextBox input)
    {
        int height = Math.Max(input.PreferredHeight, icon.Height);
        int left = icon.Right + Scale(4);
        int width = Math.Max(0, host.ClientSize.Width - host.Padding.Right - left);
        input.SetBounds(left, icon.Top, width, height);
    }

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
        if (api is not null)
        {
            ShowInfoDialog(
                "Kết bạn qua Spark: sau khi cuộc gọi kết thúc, chọn Kết bạn để gửi lời mời riêng tư. " +
                "Hermes không tìm người dùng theo số điện thoại hay email.",
                "Thêm bạn");
            return;
        }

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
