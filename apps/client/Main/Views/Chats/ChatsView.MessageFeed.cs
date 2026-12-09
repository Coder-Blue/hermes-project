using client.Components.Layouts;
using client.Core.Theme;
using MaterialSkin;

namespace client.Main.Views.Chats;

public partial class ChatsView
{
    private bool isRenderingFeed;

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

            int feedWidth = Math.Max(Scale(260), pnlMessageFeed.ClientSize.Width - Scale(36));
            int maxBubbleWidth = Math.Clamp((int)(feedWidth * 0.65), Scale(180), Scale(480));
            int y = Scale(10);

            ChatMessage? lastOutgoing = activeConversation.Messages.LastOrDefault(message => message.IsOutgoing);

            foreach (ChatMessage message in activeConversation.Messages)
            {
                if (!string.IsNullOrWhiteSpace(message.TimeSeparator))
                {
                    var timeLabel = new Label
                    {
                        BackColor = AppPalette.Surface,
                        Font = fonts.Caption,
                        ForeColor = AppPalette.TextMuted,
                        Location = new Point(Scale(16), y),
                        Size = new Size(feedWidth, Scale(20)),
                        Text = message.TimeSeparator,
                        TextAlign = ContentAlignment.MiddleCenter,
                    };
                    pnlMessageFeed.Controls.Add(timeLabel);
                    y += Scale(26);
                }

                y = AddMessageRow(message, feedWidth, maxBubbleWidth, y, ReferenceEquals(message, lastOutgoing));
            }

            pnlMessageFeed.AutoScrollMinSize = new Size(0, y + Scale(12));
        }
        finally
        {
            pnlMessageFeed.ResumeLayout(true);
            isRenderingFeed = false;
        }

        ScrollFeedToBottom();
    }

    private int AddMessageRow(ChatMessage message, int feedWidth, int maxBubbleWidth, int startY, bool showDeliveryStatus)
    {
        int y = startY;
        int leftEdge = Scale(16);
        int avatarSize = Scale(30);
        int incomingLeft = leftEdge + avatarSize + Scale(8);
        Color outgoingColor = MaterialSkinManager.Instance.ColorScheme.PrimaryColor;

        if (!message.IsOutgoing && activeConversation.IsGroup)
        {
            Size senderSize = TextRenderer.MeasureText(message.SenderName, fonts.Caption);
            var senderLabel = new Label
            {
                AutoSize = false,
                BackColor = AppPalette.Surface,
                Font = fonts.Caption,
                ForeColor = AppPalette.TextMuted,
                Location = new Point(incomingLeft + Scale(4), y),
                Size = senderSize,
                Text = message.SenderName,
            };
            pnlMessageFeed.Controls.Add(senderLabel);
            y += senderSize.Height + Scale(2);
        }

        if (!string.IsNullOrWhiteSpace(message.ReplyLabel))
        {
            Size replySize = TextRenderer.MeasureText(message.ReplyLabel, fonts.Caption);
            var replyLabel = new Label
            {
                AutoSize = false,
                BackColor = AppPalette.Surface,
                Font = fonts.Caption,
                ForeColor = AppPalette.TextMuted,
                Size = replySize,
                Text = message.ReplyLabel,
            };
            int replyX = message.IsOutgoing
                ? Math.Max(leftEdge, leftEdge + feedWidth - replySize.Width - Scale(4))
                : incomingLeft + Scale(4);
            replyLabel.Location = new Point(replyX, y);
            pnlMessageFeed.Controls.Add(replyLabel);
            y += replySize.Height + Scale(2);
        }

        Size textSize = TextRenderer.MeasureText(
            message.Text,
            fonts.Body,
            new Size(maxBubbleWidth - Scale(24), 0),
            TextFormatFlags.WordBreak);
        var bodyLabel = new Label
        {
            AutoSize = false,
            BackColor = message.IsOutgoing ? outgoingColor : AppPalette.SurfaceMuted,
            Font = fonts.Body,
            ForeColor = message.IsOutgoing ? AppPalette.TextInverse : AppPalette.TextPrimary,
            Location = new Point(Scale(12), Scale(8)),
            Size = textSize,
            Text = message.Text,
        };
        var bubble = new Panel
        {
            BackColor = message.IsOutgoing ? outgoingColor : AppPalette.SurfaceMuted,
            Size = new Size(textSize.Width + Scale(24), textSize.Height + Scale(16)),
        };
        bubble.Controls.Add(bodyLabel);
        ControlLayout.ApplyRoundedCorners(bubble, Scale(14));

        if (message.IsOutgoing)
        {
            bubble.Location = new Point(Math.Max(leftEdge, leftEdge + feedWidth - bubble.Width), y);
            pnlMessageFeed.Controls.Add(bubble);
        }
        else
        {
            var avatarBox = new PictureBox
            {
                BackColor = AppPalette.Surface,
                Image = TrackImage(
                    ChatAvatarFactory.Create(
                        message.SenderInitials,
                        message.SenderAvatarColor,
                        avatarSize,
                        isOnline: false)),
                Location = new Point(leftEdge, y + Math.Max(0, bubble.Height - avatarSize)),
                Size = new Size(avatarSize, avatarSize),
                SizeMode = PictureBoxSizeMode.CenterImage,
            };
            bubble.Location = new Point(incomingLeft, y);
            pnlMessageFeed.Controls.Add(avatarBox);
            pnlMessageFeed.Controls.Add(bubble);
        }

        y += bubble.Height + Scale(4);

        if (showDeliveryStatus && !string.IsNullOrWhiteSpace(message.DeliveryStatus))
        {
            Size statusSize = TextRenderer.MeasureText(message.DeliveryStatus, fonts.Caption);
            var statusLabel = new Label
            {
                AutoSize = false,
                BackColor = AppPalette.Surface,
                Font = fonts.Caption,
                ForeColor = AppPalette.TextMuted,
                Size = statusSize,
                Text = message.DeliveryStatus,
            };
            statusLabel.Location = new Point(
                Math.Max(leftEdge, leftEdge + feedWidth - statusSize.Width - Scale(4)),
                y);
            pnlMessageFeed.Controls.Add(statusLabel);
            y += statusSize.Height + Scale(4);
        }

        return y + Scale(6);
    }

    private void ScrollFeedToBottom()
    {
        if (pnlMessageFeed.VerticalScroll.Visible)
        {
            pnlMessageFeed.AutoScrollPosition = new Point(0, pnlMessageFeed.VerticalScroll.Maximum);
        }
    }
}
