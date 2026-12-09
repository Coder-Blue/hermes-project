using client.Components.Layouts;
using client.Main.Views.Chats;
namespace client.Main.Views.Friends;

partial class FriendsView
{
    private void RenderFriendRequests()
    {
        int total = receivedRequests.Count + sentRequests.Count;
        lblListSummary.Text = $"Lời mời kết bạn ({total})";

        string query = txtGlobalSearch.Text.Trim();
        List<FriendRequestItem> filteredReceived = string.IsNullOrWhiteSpace(query)
            ? receivedRequests
            : receivedRequests.Where(r => r.Name.Contains(query, StringComparison.OrdinalIgnoreCase)).ToList();

        List<FriendRequestItem> filteredSent = string.IsNullOrWhiteSpace(query)
            ? sentRequests
            : sentRequests.Where(r => r.Name.Contains(query, StringComparison.OrdinalIgnoreCase)).ToList();

        visibleItemCount = filteredReceived.Count + filteredSent.Count;

        int rowWidth = GetRowWidth();
        int y = Scale(4);

        AddGroupHeader($"Lời mời đã nhận ({filteredReceived.Count})", rowWidth, ref y);
        if (filteredReceived.Count == 0)
        {
            AddEmptyStateLabel("Không có lời mời kết bạn nào đang chờ.", rowWidth, ref y);
        }
        else
        {
            foreach (FriendRequestItem req in filteredReceived)
            {
                AddReceivedRequestRow(req, rowWidth, ref y);
            }
        }

        y += Scale(8);
        AddGroupHeader($"Lời mời đã gửi ({filteredSent.Count})", rowWidth, ref y);
        if (filteredSent.Count == 0)
        {
            AddEmptyStateLabel("Bạn chưa gửi lời mời kết bạn nào.", rowWidth, ref y);
        }
        else
        {
            foreach (FriendRequestItem req in filteredSent)
            {
                AddSentRequestRow(req, rowWidth, ref y);
            }
        }
    }

    private void AddReceivedRequestRow(FriendRequestItem request, int width, ref int y)
    {
        int avatarSize = Scale(44);
        var row = CreateBaseItemRow(width, Scale(76), y);
        var picAvatar = new PictureBox
        {
            Image = TrackImage(ChatSampleData.CreateAvatarBitmap(request.Initials, request.AvatarColor, avatarSize, false)),
            Location = new Point(Scale(8), Scale(16)),
            Size = new Size(avatarSize, avatarSize),
            SizeMode = PictureBoxSizeMode.CenterImage,
            BackColor = Color.White,
            TabStop = false,
        };

        int acceptWidth = Scale(126);
        int declineWidth = Scale(108);
        int buttonsArea = acceptWidth + declineWidth + Scale(24);
        int textWidth = Math.Max(Scale(120), width - buttonsArea - Scale(74));

        var lblName = new Label
        {
            Text = request.Name,
            Font = itemNameFont,
            ForeColor = HeadingColor,
            BackColor = Color.White,
            Location = new Point(Scale(64), Scale(12)),
            Size = new Size(textWidth, Scale(24)),
            AutoEllipsis = true,
        };

        var lblSub = new Label
        {
            Text = $"{request.TimeText} · {request.Note}",
            Font = itemSubFont,
            ForeColor = MutedTextColor,
            BackColor = Color.White,
            Location = new Point(Scale(64), Scale(38)),
            Size = new Size(textWidth, Scale(28)),
            AutoEllipsis = true,
        };

        int declineX = width - declineWidth - Scale(8);
        int acceptX = declineX - acceptWidth - Scale(8);
        var btnAccept = CreateActionButton("Chấp nhận", GetIcon("check-white"), PrimaryButtonColor, Color.White, acceptX, Scale(20), acceptWidth);
        btnAccept.Click += (_, _) => AcceptFriendRequest(request);

        var btnDecline = CreateActionButton("Từ chối", GetIcon("x-dark"), SearchBgColor, HeadingColor, declineX, Scale(20), declineWidth);
        btnDecline.Click += (_, _) =>
        {
            receivedRequests.Remove(request);
            RenderActiveSection();
        };

        row.Controls.AddRange([picAvatar, lblName, lblSub, btnAccept, btnDecline]);
        pnlListContainer.Controls.Add(row);
        y += row.Height + Scale(4);
    }

    private void AddSentRequestRow(FriendRequestItem request, int width, ref int y)
    {
        int avatarSize = Scale(42);
        var row = CreateBaseItemRow(width, Scale(68), y);
        var picAvatar = new PictureBox
        {
            Image = TrackImage(ChatSampleData.CreateAvatarBitmap(request.Initials, request.AvatarColor, avatarSize, false)),
            Location = new Point(Scale(8), Scale(14)),
            Size = new Size(avatarSize, avatarSize),
            SizeMode = PictureBoxSizeMode.CenterImage,
            BackColor = Color.White,
            TabStop = false,
        };

        int recallWidth = Scale(148);
        int textWidth = Math.Max(Scale(120), width - recallWidth - Scale(86));
        var lblName = new Label
        {
            Text = request.Name,
            Font = itemNameFont,
            ForeColor = HeadingColor,
            BackColor = Color.White,
            Location = new Point(Scale(62), Scale(12)),
            Size = new Size(textWidth, Scale(24)),
            AutoEllipsis = true,
        };

        var lblSub = new Label
        {
            Text = $"{request.TimeText} · {request.Note}",
            Font = itemSubFont,
            ForeColor = MutedTextColor,
            BackColor = Color.White,
            Location = new Point(Scale(62), Scale(37)),
            Size = new Size(textWidth, Scale(22)),
            AutoEllipsis = true,
        };

        var btnRecall = CreateActionButton("Thu hồi lời mời", null, SearchBgColor, HeadingColor, width - recallWidth - Scale(8), Scale(16), recallWidth);
        btnRecall.Click += (_, _) => RecallSentRequest(request);

        row.Controls.AddRange([picAvatar, lblName, lblSub, btnRecall]);
        pnlListContainer.Controls.Add(row);
        y += row.Height + Scale(4);
    }

    private Button CreateActionButton(string text, Bitmap? icon, Color backColor, Color foreColor, int x, int y, int width)
    {
        var btn = new Button
        {
            Text = text,
            Image = icon,
            ImageAlign = ContentAlignment.MiddleLeft,
            TextAlign = ContentAlignment.MiddleCenter,
            TextImageRelation = icon is null ? TextImageRelation.Overlay : TextImageRelation.ImageBeforeText,
            Font = buttonFont,
            BackColor = backColor,
            ForeColor = foreColor,
            Location = new Point(x, y),
            Size = new Size(width, Scale(36)),
            FlatStyle = FlatStyle.Flat,
            Cursor = Cursors.Hand,
            Padding = new Padding(Scale(10), 0, Scale(10), 0),
        };
        btn.FlatAppearance.BorderSize = 0;
        ControlLayout.ApplyRoundedCorners(btn, Scale(6));
        return btn;
    }

    private void AcceptFriendRequest(FriendRequestItem request)
    {
        receivedRequests.Remove(request);
        friends.Add(new FriendItem
        {
            Name = request.Name,
            Initials = request.Initials,
            Handle = request.Handle,
            AvatarColor = request.AvatarColor,
            IsOnline = true,
            IsNewFriend = true,
            StatusText = "Đang hoạt động",
        });
        RenderActiveSection();
    }

    private void RecallSentRequest(FriendRequestItem request)
    {
        sentRequests.Remove(request);
        RenderActiveSection();
    }
}
