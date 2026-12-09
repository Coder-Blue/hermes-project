namespace client.Views;

public partial class ChatsView : UserControl
{
    private static readonly Color WorkspaceBgColor = Color.FromArgb(248, 250, 252);

    public ChatsView()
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
