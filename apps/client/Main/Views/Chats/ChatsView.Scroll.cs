namespace client.Main.Views.Chats;

partial class ChatsView
{
    private void PositionFeedTopMask()
    {
        if (pnlFeedTopMask is null || pnlMessageFeed is null)
        {
            return;
        }

        int width = Math.Max(0, pnlMessageFeed.Width - Scale(18));
        pnlFeedTopMask.Bounds = new Rectangle(pnlMessageFeed.Left, pnlMessageFeed.Top, width, Scale(8));
        pnlFeedTopMask.BringToFront();
    }

    private void ScrollFeedToBottom()
    {
        if (!pnlMessageFeed.VerticalScroll.Visible)
        {
            return;
        }

        int viewport = pnlMessageFeed.ClientSize.Height;
        int contentHeight = pnlMessageFeed.AutoScrollMinSize.Height;
        int bottomOffset = Math.Max(0, contentHeight - viewport);

        pnlMessageFeed.AutoScrollPosition = new Point(0, bottomOffset);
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
