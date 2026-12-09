using client.Components.Dialogs;
using client.Main.Views.Chats;
namespace client.Main.Views.Friends;

partial class FriendsView
{
    private void RenderActiveSection()
    {
        if (isRenderingList)
        {
            return;
        }

        isRenderingList = true;
        pnlListContainer.SuspendLayout();
        ClearPanelControls(pnlListContainer);
        visibleGroupHeaders.Clear();
        visibleItemCount = 0;

        try
        {
            switch (activeSection)
            {
                case FriendsSection.FriendsList:
                    RenderFriendsList();
                    break;
                case FriendsSection.FriendRequests:
                    RenderFriendRequests();
                    break;
            }
        }
        finally
        {
            pnlListContainer.ResumeLayout(true);
            isRenderingList = false;
        }
    }

    private string GetEffectiveSearchQuery()
    {
        string local = txtSearchFriend.Text.Trim();
        return string.IsNullOrWhiteSpace(local) ? txtGlobalSearch.Text.Trim() : local;
    }

    private int GetRowWidth()
    {
        int available = pnlListContainer.ClientSize.Width;
        if (available <= 0)
        {
            available = Math.Max(Scale(460), pnlFriendsContent.Width - Scale(76));
        }

        return Math.Max(Scale(320), available - Scale(20));
    }

    private void RenderFriendsList()
    {
        lblListSummary.Text = $"Bạn bè ({friends.Count})";

        string query = GetEffectiveSearchQuery();
        string sortOption = cmbSortFriends.SelectedItem as string ?? "Tên (A-Z)";
        string filterOption = cmbFilterFriends.SelectedItem as string ?? "Tất cả";

        IEnumerable<FriendItem> filtered = friends;
        if (!string.IsNullOrWhiteSpace(query))
        {
            filtered = filtered.Where(f =>
                f.Name.Contains(query, StringComparison.OrdinalIgnoreCase)
                || f.Handle.Contains(query, StringComparison.OrdinalIgnoreCase));
        }

        if (filterOption == "Bạn mới")
        {
            filtered = filtered.Where(f => f.IsNewFriend);
        }
        else if (filterOption == "Đang hoạt động")
        {
            filtered = filtered.Where(f => f.IsOnline);
        }

        List<FriendItem> matching = filtered.ToList();
        visibleItemCount = matching.Count;

        int rowWidth = GetRowWidth();
        int y = Scale(4);

        if (matching.Count == 0)
        {
            AddEmptyStateLabel("Không tìm thấy bạn bè phù hợp.", rowWidth, ref y);
            return;
        }

        bool descending = sortOption == "Tên (Z-A)";

        List<FriendItem> newFriends = matching.Where(f => f.IsNewFriend).ToList();
        newFriends = descending
            ? newFriends.OrderByDescending(f => f.Name, StringComparer.CurrentCultureIgnoreCase).ToList()
            : newFriends.OrderBy(f => f.Name, StringComparer.CurrentCultureIgnoreCase).ToList();

        if (newFriends.Count > 0)
        {
            AddGroupHeader("Bạn mới", rowWidth, ref y);
            foreach (FriendItem friend in newFriends)
            {
                AddFriendRow(friend, rowWidth, ref y);
            }
        }

        if (filterOption == "Bạn mới")
        {
            return;
        }

        IEnumerable<IGrouping<string, FriendItem>> groupsByLetter = matching
            .Where(f => !f.IsNewFriend)
            .GroupBy(f => FriendSampleData.GetGroupingLetter(f.Name));

        groupsByLetter = descending
            ? groupsByLetter.OrderByDescending(g => g.Key, StringComparer.OrdinalIgnoreCase)
            : groupsByLetter.OrderBy(g => g.Key, StringComparer.OrdinalIgnoreCase);

        foreach (IGrouping<string, FriendItem> letterGroup in groupsByLetter)
        {
            AddGroupHeader(letterGroup.Key, rowWidth, ref y);
            IOrderedEnumerable<FriendItem> ordered = descending
                ? letterGroup.OrderByDescending(f => f.Name, StringComparer.CurrentCultureIgnoreCase)
                : letterGroup.OrderBy(f => f.Name, StringComparer.CurrentCultureIgnoreCase);

            foreach (FriendItem friend in ordered)
            {
                AddFriendRow(friend, rowWidth, ref y);
            }
        }
    }

    private void AddFriendRow(FriendItem friend, int width, ref int y)
    {
        int avatarSize = Scale(42);
        var row = CreateBaseItemRow(width, Scale(60), y);

        var picAvatar = new PictureBox
        {
            Image = TrackImage(ChatSampleData.CreateAvatarBitmap(friend.Initials, friend.AvatarColor, avatarSize, friend.IsOnline)),
            Location = new Point(Scale(8), Scale(10)),
            Size = new Size(avatarSize, avatarSize),
            SizeMode = PictureBoxSizeMode.CenterImage,
            BackColor = Color.White,
            TabStop = false,
        };

        var lblName = new Label
        {
            Text = friend.Name,
            Font = itemNameFont,
            ForeColor = HeadingColor,
            BackColor = Color.White,
            Location = new Point(Scale(62), Scale(18)),
            Size = new Size(Math.Max(Scale(140), width - Scale(124)), Scale(26)),
            AutoEllipsis = true,
            TextAlign = ContentAlignment.MiddleLeft,
        };

        var btnMore = CreateMoreButton(width - Scale(42), Scale(14));
        btnMore.Click += (_, _) => ShowFriendOptionsMenu(friend, btnMore);

        WireRowHover(row, [picAvatar, lblName, btnMore]);
        row.Controls.AddRange([picAvatar, lblName, btnMore]);
        pnlListContainer.Controls.Add(row);
        y += row.Height + Scale(2);
    }

    private void AddGroupHeader(string text, int width, ref int y)
    {
        visibleGroupHeaders.Add(text);
        var lbl = new Label
        {
            Text = text,
            Font = groupHeaderFont,
            ForeColor = MutedTextColor,
            BackColor = Color.White,
            Location = new Point(Scale(4), y),
            Size = new Size(width - Scale(8), Scale(30)),
            TextAlign = ContentAlignment.BottomLeft,
            Padding = new Padding(Scale(4), 0, 0, Scale(4)),
        };
        pnlListContainer.Controls.Add(lbl);
        y += lbl.Height + Scale(4);
    }

    private void AddEmptyStateLabel(string text, int width, ref int y)
    {
        var lbl = new Label
        {
            Text = text,
            Font = itemSubFont,
            ForeColor = MutedTextColor,
            BackColor = Color.White,
            Location = new Point(Scale(8), y),
            Size = new Size(width - Scale(16), Scale(38)),
            TextAlign = ContentAlignment.MiddleLeft,
        };
        pnlListContainer.Controls.Add(lbl);
        y += lbl.Height + Scale(6);
    }

    private Panel CreateBaseItemRow(int width, int height, int y)
    {
        var row = new Panel
        {
            Location = new Point(Scale(4), y),
            Size = new Size(width, height),
            BackColor = Color.White,
        };
        row.Paint += DrawBottomBorder;
        return row;
    }

    private Button CreateMoreButton(int x, int y)
    {
        var btn = new Button
        {
            Image = GetIcon("more-horiz"),
            Location = new Point(x, y),
            Size = new Size(Scale(34), Scale(32)),
            FlatStyle = FlatStyle.Flat,
            BackColor = Color.White,
            Cursor = Cursors.Hand,
        };
        btn.FlatAppearance.BorderSize = 0;
        btn.FlatAppearance.MouseOverBackColor = SearchBgColor;
        tipFriends.SetToolTip(btn, "Tùy chọn");
        return btn;
    }

    private static void WireRowHover(Panel row, Control[] children)
    {
        EventHandler onEnter = (_, _) =>
        {
            row.BackColor = HoverRowBgColor;
            foreach (Control child in children)
            {
                child.BackColor = HoverRowBgColor;
            }
        };

        EventHandler onLeave = (_, _) =>
        {
            if (row.ClientRectangle.Contains(row.PointToClient(Cursor.Position)))
            {
                return;
            }

            row.BackColor = Color.White;
            foreach (Control child in children)
            {
                child.BackColor = Color.White;
            }
        };

        row.MouseEnter += onEnter;
        row.MouseLeave += onLeave;
        foreach (Control child in children)
        {
            child.MouseEnter += onEnter;
            child.MouseLeave += onLeave;
        }
    }

    private void ShowFriendOptionsMenu(FriendItem friend, Control anchor)
    {
        var menu = new ContextMenuStrip();
        menu.Items.Add("Xem thông tin", GetIcon("user"), (_, _) =>
            FriendDialogs.ShowFriendProfileDialog(
                this,
                friend,
                () => ShowInfoDialog($"Đang mở đoạn chat với {friend.Name}...", "Nhắn tin"),
                () => ShowInfoDialog($"Đang bắt đầu cuộc gọi video với {friend.Name}...", "Gọi video")));
        menu.Items.Add("Nhắn tin", GetIcon("message"), (_, _) =>
            ShowInfoDialog($"Đang mở đoạn chat với {friend.Name}...", "Nhắn tin"));
        menu.Items.Add("Gọi video", GetIcon("video"), (_, _) =>
            ShowInfoDialog($"Đang bắt đầu cuộc gọi video với {friend.Name}...", "Gọi video"));
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("Chặn", GetIcon("block"), (_, _) =>
            ShowInfoDialog($"Đã chặn {friend.Name} (bản thử nghiệm).", "Chặn"));
        menu.Items.Add("Xóa kết bạn", GetIcon("unfriend"), (_, _) =>
        {
            bool confirmed = AppDialog.ShowConfirm(
                this,
                "Xóa kết bạn",
                $"Bạn có chắc chắn muốn xóa kết bạn với {friend.Name}?");
            if (confirmed)
            {
                friends.Remove(friend);
                RenderActiveSection();
            }
        });
        menu.Closed += (_, _) => menu.Dispose();
        menu.Show(anchor, new Point(0, anchor.Height));
    }
}
