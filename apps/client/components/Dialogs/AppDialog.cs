using System.Drawing.Drawing2D;

using client.Components.Buttons;
using client.Components.Layouts;
using client.Core;
using client.Core.Theme;

namespace client.Components.Dialogs;

public sealed class AppDialog : Form
{
    private readonly AppFonts fonts = new();
    private Bitmap? icon;

    private AppDialog(string title, string message, string iconFileName)
    {
        Text = title;
        AutoScaleDimensions = new SizeF(96F, 96F);
        AutoScaleMode = AutoScaleMode.Dpi;
        BackColor = AppPalette.Surface;
        ClientSize = new Size(560, 330);
        FormBorderStyle = FormBorderStyle.None;
        KeyPreview = true;
        MaximizeBox = false;
        MinimizeBox = false;
        ShowInTaskbar = false;
        StartPosition = FormStartPosition.CenterParent;
        ControlLayout.KeepRoundedCorners(this, 16);

        BuildLayout(title, message, iconFileName);
        Paint += DrawBorder;
    }

    public static void ShowInfo(IWin32Window? owner, string title, string message)
    {
        using var dialog = new AppDialog(title, message, "shield-check.svg");
        if (owner is null)
        {
            dialog.ShowDialog();
        }
        else
        {
            dialog.ShowDialog(owner);
        }
    }

    protected override CreateParams CreateParams
    {
        get
        {
            CreateParams parameters = base.CreateParams;
            parameters.ClassStyle |= 0x00020000;
            return parameters;
        }
    }

    protected override bool ProcessCmdKey(ref Message message, Keys keyData)
    {
        if (keyData is Keys.Escape or Keys.Enter)
        {
            Close();
            return true;
        }

        return base.ProcessCmdKey(ref message, keyData);
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            icon?.Dispose();
            fonts.Dispose();
        }

        base.Dispose(disposing);
    }

    private void BuildLayout(string title, string message, string iconFileName)
    {
        var root = new TableLayoutPanel
        {
            BackColor = AppPalette.Surface,
            ColumnCount = 1,
            Dock = DockStyle.Fill,
            Padding = new Padding(28),
            RowCount = 4,
        };
        root.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
        root.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        root.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        root.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
        root.RowStyles.Add(new RowStyle(SizeType.AutoSize));

        icon = SvgIconHelper.LoadIcon(iconFileName, 28, AppPalette.Primary);

        var iconHolder = new Panel
        {
            Anchor = AnchorStyles.None,
            BackColor = AppPalette.PrimarySoft,
            Margin = new Padding(0, 0, 0, 14),
            Size = new Size(56, 56),
        };
        ControlLayout.KeepRoundedCorners(iconHolder, 16);

        var iconBox = new PictureBox
        {
            BackColor = AppPalette.PrimarySoft,
            Dock = DockStyle.Fill,
            Image = icon,
            Margin = new Padding(0),
            SizeMode = PictureBoxSizeMode.CenterImage,
            TabStop = false,
        };
        iconHolder.Controls.Add(iconBox);

        var titleLabel = new Label
        {
            Anchor = AnchorStyles.None,
            AutoSize = true,
            Font = fonts.DialogTitle,
            ForeColor = AppPalette.TextPrimary,
            Margin = new Padding(0, 0, 0, 8),
            Text = title,
            TextAlign = ContentAlignment.MiddleCenter,
        };

        var messageBox = new TextBox
        {
            Anchor = AnchorStyles.None,
            BackColor = AppPalette.Surface,
            BorderStyle = BorderStyle.None,
            Cursor = Cursors.Default,
            Font = fonts.Body,
            ForeColor = AppPalette.TextMuted,
            Margin = new Padding(0, 0, 0, 20),
            Multiline = true,
            ReadOnly = true,
            ScrollBars = ScrollBars.None,
            Size = new Size(504, 90),
            TabStop = false,
            Text = message,
            TextAlign = HorizontalAlignment.Center,
            WordWrap = true,
        };

        var closeButton = new AppButton
        {
            Anchor = AnchorStyles.None,
            AutoSize = false,
            DialogResult = DialogResult.OK,
            Margin = new Padding(0),
            Size = new Size(148, 44),
            Text = "Đóng",
        };
        ButtonSurface.ApplyPrimary(closeButton, fonts.Button);

        root.Controls.Add(iconHolder, 0, 0);
        root.Controls.Add(titleLabel, 0, 1);
        root.Controls.Add(messageBox, 0, 2);
        root.Controls.Add(closeButton, 0, 3);
        Controls.Add(root);
        AcceptButton = closeButton;
        CancelButton = closeButton;
    }

    private void DrawBorder(object? sender, PaintEventArgs e)
    {
        e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
        using GraphicsPath path = ControlLayout.CreateRoundedPath(
            new Rectangle(0, 0, ClientSize.Width - 1, ClientSize.Height - 1),
            16);
        using var pen = new Pen(AppPalette.Border);
        e.Graphics.DrawPath(pen, path);
    }
}
