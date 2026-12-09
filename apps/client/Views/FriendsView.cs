namespace client.Views;

public partial class FriendsView : UserControl
{
    private static readonly Color WorkspaceBgColor = Color.FromArgb(248, 250, 252);

    public FriendsView()
    {
        InitializeComponent();
        ApplyCustomLayoutStyles();
    }

    // TODO: Thiết kế giao diện sau
    internal void ApplyCustomLayoutStyles()
    {
        BackColor = WorkspaceBgColor;
    }
}
