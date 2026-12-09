using client.Core.Theme;

namespace client.Main.Views.Chats;

public partial class ChatsView : UserControl
{
    public ChatsView()
    {
        InitializeComponent();
        emptyState.Configure(
            "message-circle.svg",
            "Chưa có cuộc trò chuyện",
            "Khi bạn và một người cùng chọn kết nối, cuộc trò chuyện sẽ xuất hiện ở đây.");
        ApplyCustomLayoutStyles();
    }

    internal void ApplyCustomLayoutStyles()
    {
        BackColor = AppPalette.Workspace;
        emptyState.ApplyPalette();
    }
}
