using System.ComponentModel;

using client.Components.Feedback;

namespace client.Main.Views.Friends;

partial class FriendsView
{
    private IContainer components = null;

    private EmptyStateView emptyState;

    protected override void Dispose(bool disposing)
    {
        if (disposing && (components != null))
        {
            components.Dispose();
        }

        base.Dispose(disposing);
    }

    private void InitializeComponent()
    {
        components = new Container();
        emptyState = new EmptyStateView();
        SuspendLayout();

        // emptyState
        emptyState.Dock = DockStyle.Fill;
        emptyState.Margin = new Padding(0);
        emptyState.Name = "emptyState";
        emptyState.TabIndex = 0;

        // FriendsView
        AutoScaleDimensions = new SizeF(96F, 96F);
        AutoScaleMode = AutoScaleMode.Dpi;
        BackColor = Color.FromArgb(248, 250, 252);
        Controls.Add(emptyState);
        Name = "FriendsView";
        Size = new Size(1180, 660);

        ResumeLayout(false);
    }
}
