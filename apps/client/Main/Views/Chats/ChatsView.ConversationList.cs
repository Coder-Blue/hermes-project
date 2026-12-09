using client.Components.Layouts;
using client.Core.Theme;

namespace client.Main.Views.Chats;

public partial class ChatsView
{
    private void RenderConversationList()
    {
        string query = txtSearchChats.Text.Trim();
        List<ChatConversation> filtered = string.IsNullOrWhiteSpace(query)
            ? conversations
            : conversations
                .Where(conversation => conversation.Name.Contains(query, StringComparison.OrdinalIgnoreCase))
                .ToList();

        pnlConversationItems.SuspendLayout();
        ClearPanelControls(pnlConversationItems);

        int y = Scale(4);
        int rowWidth = Math.Max(Scale(180), pnlConversationItems.ClientSize.Width - Scale(14));
        foreach (ChatConversation conversation in filtered)
        {
            Panel row = CreateConversationRow(conversation, rowWidth, y);
            pnlConversationItems.Controls.Add(row);
            y += row.Height + Scale(4);
        }

        pnlConversationItems.ResumeLayout(true);
    }

    private Panel CreateConversationRow(ChatConversation conversation, int width, int top)
    {
        bool isSelected = ReferenceEquals(conversation, activeConversation);
        Color rowBackground = isSelected ? AppPalette.PrimarySoft : AppPalette.Surface;

        var row = new Panel
        {
            Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right,
            BackColor = rowBackground,
            Cursor = Cursors.Hand,
            Location = new Point(Scale(6), top),
            Size = new Size(width, Scale(62)),
        };
        ControlLayout.ApplyRoundedCorners(row, Scale(10));

        int avatarSize = Scale(42);
        Bitmap avatar = TrackImage(
            ChatAvatarFactory.Create(conversation.Initials, conversation.AvatarColor, avatarSize, conversation.IsOnline));
        var avatarBox = new PictureBox
        {
            BackColor = rowBackground,
            Cursor = Cursors.Hand,
            Image = avatar,
            Location = new Point(Scale(10), Scale(10)),
            Size = new Size(avatarSize, avatarSize),
            SizeMode = PictureBoxSizeMode.CenterImage,
        };

        var nameLabel = new Label
        {
            AutoEllipsis = true,
            BackColor = rowBackground,
            Cursor = Cursors.Hand,
            Font = fonts.BodyStrong,
            ForeColor = AppPalette.TextPrimary,
            Location = new Point(Scale(60), Scale(11)),
            Size = new Size(width - Scale(68), Scale(20)),
            Text = conversation.Name,
        };

        var previewLabel = new Label
        {
            AutoEllipsis = true,
            BackColor = rowBackground,
            Cursor = Cursors.Hand,
            Font = fonts.Caption,
            ForeColor = AppPalette.TextMuted,
            Location = new Point(Scale(60), Scale(34)),
            Size = new Size(width - Scale(68), Scale(18)),
            Text = $"{conversation.LastPreview} · {conversation.Timestamp}",
        };

        EventHandler select = (_, _) => SelectConversation(conversation);
        row.Click += select;
        avatarBox.Click += select;
        nameLabel.Click += select;
        previewLabel.Click += select;

        row.Controls.Add(previewLabel);
        row.Controls.Add(nameLabel);
        row.Controls.Add(avatarBox);
        return row;
    }
}
