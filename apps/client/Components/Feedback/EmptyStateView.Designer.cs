using client.Core.Theme;
using System.ComponentModel;

namespace client.Components.Feedback;

partial class EmptyStateView
{
    private IContainer components = null;

    private TableLayoutPanel tblEmptyState;
    private TableLayoutPanel pnlEmptyContent;
    private Panel pnlEmptyIconHolder;
    private PictureBox picEmptyIcon;
    private Label lblEmptyHeading;
    private Label lblEmptyDescription;

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            DisposeManagedResources();
            if (components != null)
            {
                components.Dispose();
            }
        }

        base.Dispose(disposing);

        if (disposing)
        {
            DisposeFonts();
        }
    }

    private void InitializeComponent()
    {
        components = new Container();
        tblEmptyState = new TableLayoutPanel();
        pnlEmptyContent = new TableLayoutPanel();
        pnlEmptyIconHolder = new Panel();
        picEmptyIcon = new PictureBox();
        lblEmptyHeading = new Label();
        lblEmptyDescription = new Label();

        tblEmptyState.SuspendLayout();
        pnlEmptyContent.SuspendLayout();
        pnlEmptyIconHolder.SuspendLayout();
        ((ISupportInitialize)picEmptyIcon).BeginInit();
        SuspendLayout();

        // tblEmptyState (1x1 centering grid)
        tblEmptyState.ColumnCount = 1;
        tblEmptyState.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
        tblEmptyState.Controls.Add(pnlEmptyContent, 0, 0);
        tblEmptyState.Dock = DockStyle.Fill;
        tblEmptyState.Margin = new Padding(0);
        tblEmptyState.Name = "tblEmptyState";
        tblEmptyState.Padding = new Padding(32);
        tblEmptyState.RowCount = 1;
        tblEmptyState.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

        // pnlEmptyContent (Centered icon, heading, and description)
        pnlEmptyContent.Anchor = AnchorStyles.None;
        pnlEmptyContent.AutoSize = true;
        pnlEmptyContent.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        pnlEmptyContent.ColumnCount = 1;
        pnlEmptyContent.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
        pnlEmptyContent.Controls.Add(pnlEmptyIconHolder, 0, 0);
        pnlEmptyContent.Controls.Add(lblEmptyHeading, 0, 1);
        pnlEmptyContent.Controls.Add(lblEmptyDescription, 0, 2);
        pnlEmptyContent.Margin = new Padding(0);
        pnlEmptyContent.MaximumSize = new Size(460, 0);
        pnlEmptyContent.Name = "pnlEmptyContent";
        pnlEmptyContent.RowCount = 3;
        pnlEmptyContent.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlEmptyContent.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlEmptyContent.RowStyles.Add(new RowStyle(SizeType.AutoSize));

        // pnlEmptyIconHolder (Soft rounded badge behind the empty-state icon)
        pnlEmptyIconHolder.Anchor = AnchorStyles.None;
        pnlEmptyIconHolder.BackColor = Color.FromArgb(238, 242, 255);
        pnlEmptyIconHolder.Controls.Add(picEmptyIcon);
        pnlEmptyIconHolder.Margin = new Padding(0, 0, 0, 18);
        pnlEmptyIconHolder.Name = "pnlEmptyIconHolder";
        pnlEmptyIconHolder.Size = new Size(88, 88);

        // picEmptyIcon
        picEmptyIcon.BackColor = Color.FromArgb(238, 242, 255);
        picEmptyIcon.Dock = DockStyle.Fill;
        picEmptyIcon.Margin = new Padding(0);
        picEmptyIcon.Name = "picEmptyIcon";
        picEmptyIcon.SizeMode = PictureBoxSizeMode.CenterImage;
        picEmptyIcon.TabIndex = 0;
        picEmptyIcon.TabStop = false;

        // lblEmptyHeading
        lblEmptyHeading.Anchor = AnchorStyles.None;
        lblEmptyHeading.AutoSize = true;
        lblEmptyHeading.Font = AppTypeface.Create(14F, FontStyle.Bold);
        lblEmptyHeading.ForeColor = Color.FromArgb(26, 32, 44);
        lblEmptyHeading.Margin = new Padding(0, 0, 0, 6);
        lblEmptyHeading.Name = "lblEmptyHeading";
        lblEmptyHeading.TabIndex = 1;
        lblEmptyHeading.TextAlign = ContentAlignment.MiddleCenter;

        // lblEmptyDescription
        lblEmptyDescription.Anchor = AnchorStyles.None;
        lblEmptyDescription.AutoSize = true;
        lblEmptyDescription.Font = AppTypeface.Create(9.5F, FontStyle.Regular);
        lblEmptyDescription.ForeColor = Color.FromArgb(100, 116, 139);
        lblEmptyDescription.Margin = new Padding(0);
        lblEmptyDescription.MaximumSize = new Size(400, 0);
        lblEmptyDescription.Name = "lblEmptyDescription";
        lblEmptyDescription.TabIndex = 2;
        lblEmptyDescription.TextAlign = ContentAlignment.MiddleCenter;

        // EmptyStateView
        AutoScaleDimensions = new SizeF(96F, 96F);
        AutoScaleMode = AutoScaleMode.Dpi;
        BackColor = Color.FromArgb(248, 250, 252);
        Controls.Add(tblEmptyState);
        Name = "emptyStateView";
        Size = new Size(1180, 660);

        tblEmptyState.ResumeLayout(false);
        tblEmptyState.PerformLayout();
        pnlEmptyContent.ResumeLayout(false);
        pnlEmptyContent.PerformLayout();
        pnlEmptyIconHolder.ResumeLayout(false);
        ((ISupportInitialize)picEmptyIcon).EndInit();
        ResumeLayout(false);
    }
}
