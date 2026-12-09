using client.Core.Theme;

namespace client.Main.Views.Friends;

public partial class FriendsView : UserControl
{
    public FriendsView()
    {
        InitializeComponent();
        emptyState.Configure(
            "users.svg",
            "Chưa có bạn bè",
            "Những người bạn cùng chọn kết nối sau một lần trò chuyện sẽ xuất hiện ở đây.");
        ApplyCustomLayoutStyles();
    }

    internal void ApplyCustomLayoutStyles()
    {
        BackColor = AppPalette.Workspace;
        emptyState.ApplyPalette();
    }
}
