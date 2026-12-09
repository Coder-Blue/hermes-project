using client.Core.Theme;
using System.ComponentModel;

namespace client.Components.Auth;

partial class AuthPreviewPane
{
    private IContainer components = null;

    private PictureBox picAppPreview;
    private TableLayoutPanel pnlBrandContentHost;
    private TableLayoutPanel pnlBrandContent;
    private Panel pnlBrandMark;
    private PictureBox picBrandMark;
    private Label lblBrandName;
    private Label lblBrandTagline;
    private Label lblAgeNote;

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
        picAppPreview = new PictureBox();
        pnlBrandContentHost = new TableLayoutPanel();
        pnlBrandContent = new TableLayoutPanel();
        pnlBrandMark = new Panel();
        picBrandMark = new PictureBox();
        lblBrandName = new Label();
        lblBrandTagline = new Label();
        lblAgeNote = new Label();

        pnlBrandContentHost.SuspendLayout();
        pnlBrandContent.SuspendLayout();
        pnlBrandMark.SuspendLayout();
        ((ISupportInitialize)picAppPreview).BeginInit();
        ((ISupportInitialize)picBrandMark).BeginInit();
        SuspendLayout();

        // picAppPreview (Docked image slot for a future app screenshot)
        picAppPreview.BackColor = Color.FromArgb(67, 56, 202);
        picAppPreview.Dock = DockStyle.Fill;
        picAppPreview.Margin = new Padding(0);
        picAppPreview.Name = "picAppPreview";
        picAppPreview.SizeMode = PictureBoxSizeMode.Zoom;
        picAppPreview.TabIndex = 0;
        picAppPreview.TabStop = false;
        picAppPreview.Visible = false;

        // pnlBrandContentHost (1x1 centering container for the fallback brand panel)
        pnlBrandContentHost.BackColor = Color.FromArgb(67, 56, 202);
        pnlBrandContentHost.ColumnCount = 1;
        pnlBrandContentHost.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
        pnlBrandContentHost.Controls.Add(pnlBrandContent, 0, 0);
        pnlBrandContentHost.Dock = DockStyle.Fill;
        pnlBrandContentHost.Margin = new Padding(0);
        pnlBrandContentHost.Name = "pnlBrandContentHost";
        pnlBrandContentHost.RowCount = 1;
        pnlBrandContentHost.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
        pnlBrandContentHost.TabIndex = 1;

        // pnlBrandContent (Centered brand mark, name, tagline, and age note)
        pnlBrandContent.Anchor = AnchorStyles.None;
        pnlBrandContent.AutoSize = true;
        pnlBrandContent.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        pnlBrandContent.BackColor = Color.FromArgb(67, 56, 202);
        pnlBrandContent.ColumnCount = 1;
        pnlBrandContent.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
        pnlBrandContent.Controls.Add(pnlBrandMark, 0, 0);
        pnlBrandContent.Controls.Add(lblBrandName, 0, 1);
        pnlBrandContent.Controls.Add(lblBrandTagline, 0, 2);
        pnlBrandContent.Controls.Add(lblAgeNote, 0, 3);
        pnlBrandContent.Margin = new Padding(0);
        pnlBrandContent.Name = "pnlBrandContent";
        pnlBrandContent.RowCount = 4;
        pnlBrandContent.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlBrandContent.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlBrandContent.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlBrandContent.RowStyles.Add(new RowStyle(SizeType.AutoSize));

        // pnlBrandMark holds the Hermes mark directly on the brand surface.
        pnlBrandMark.Anchor = AnchorStyles.None;
        pnlBrandMark.BackColor = Color.FromArgb(67, 56, 202);
        pnlBrandMark.Controls.Add(picBrandMark);
        pnlBrandMark.Margin = new Padding(0, 0, 0, 28);
        pnlBrandMark.Name = "pnlBrandMark";
        pnlBrandMark.Size = new Size(112, 112);

        // picBrandMark
        picBrandMark.BackColor = Color.FromArgb(67, 56, 202);
        picBrandMark.Dock = DockStyle.Fill;
        picBrandMark.Margin = new Padding(0);
        picBrandMark.Name = "picBrandMark";
        picBrandMark.SizeMode = PictureBoxSizeMode.Zoom;
        picBrandMark.TabIndex = 0;
        picBrandMark.TabStop = false;

        // lblBrandName
        lblBrandName.Anchor = AnchorStyles.None;
        lblBrandName.AutoSize = true;
        lblBrandName.BackColor = Color.FromArgb(67, 56, 202);
        lblBrandName.Font = AppTypeface.Create(30F, FontStyle.Bold);
        lblBrandName.ForeColor = Color.White;
        lblBrandName.Margin = new Padding(0, 0, 0, 6);
        lblBrandName.Name = "lblBrandName";
        lblBrandName.TabIndex = 1;
        lblBrandName.Text = "Hermes";
        lblBrandName.TextAlign = ContentAlignment.MiddleCenter;

        // lblBrandTagline
        lblBrandTagline.Anchor = AnchorStyles.None;
        lblBrandTagline.AutoSize = true;
        lblBrandTagline.BackColor = Color.FromArgb(67, 56, 202);
        lblBrandTagline.Font = AppTypeface.Create(12F, FontStyle.Regular);
        lblBrandTagline.ForeColor = Color.FromArgb(224, 231, 255);
        lblBrandTagline.Margin = new Padding(0, 0, 0, 28);
        lblBrandTagline.MaximumSize = new Size(400, 0);
        lblBrandTagline.Name = "lblBrandTagline";
        lblBrandTagline.TabIndex = 2;
        lblBrandTagline.Text = "Gặp gỡ mới mẻ. Kết nối an toàn.";
        lblBrandTagline.TextAlign = ContentAlignment.MiddleCenter;

        // lblAgeNote
        lblAgeNote.Anchor = AnchorStyles.None;
        lblAgeNote.AutoSize = true;
        lblAgeNote.BackColor = Color.FromArgb(67, 56, 202);
        lblAgeNote.Font = AppTypeface.Create(9F, FontStyle.Regular);
        lblAgeNote.ForeColor = Color.FromArgb(199, 210, 254);
        lblAgeNote.Margin = new Padding(0);
        lblAgeNote.Name = "lblAgeNote";
        lblAgeNote.TabIndex = 3;
        lblAgeNote.Text = "Dành cho người từ 18 tuổi";

        // AuthPreviewPane
        AutoScaleDimensions = new SizeF(96F, 96F);
        AutoScaleMode = AutoScaleMode.Dpi;
        BackColor = Color.FromArgb(67, 56, 202);
        Controls.Add(picAppPreview);
        Controls.Add(pnlBrandContentHost);
        Name = "authPreviewPane";
        Padding = new Padding(40);
        Size = new Size(537, 593);

        pnlBrandContentHost.ResumeLayout(false);
        pnlBrandContentHost.PerformLayout();
        pnlBrandContent.ResumeLayout(false);
        pnlBrandContent.PerformLayout();
        pnlBrandMark.ResumeLayout(false);
        ((ISupportInitialize)picAppPreview).EndInit();
        ((ISupportInitialize)picBrandMark).EndInit();
        ResumeLayout(false);
    }
}
