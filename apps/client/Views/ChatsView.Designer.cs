using System.ComponentModel;

namespace client.Views;

partial class ChatsView
{
    private IContainer components = null;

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
        SuspendLayout();

        // TODO: Thiết kế giao diện sau
        AutoScaleDimensions = new SizeF(96F, 96F);
        AutoScaleMode = AutoScaleMode.Dpi;
        BackColor = Color.FromArgb(248, 250, 252);
        Name = "ChatsView";
        Size = new Size(1180, 660);

        ResumeLayout(false);
    }
}
