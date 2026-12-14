using System.Drawing.Drawing2D;
using System.Runtime.InteropServices;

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
        : this(title, message, iconFileName, isConfirm: false)
    {
    }

    private AppDialog(string title, string message, string iconFileName, bool isConfirm)
    {
        Text = title;
        BackColor = AppPalette.Surface;
        ClientSize = new Size(560, 360);
        FormBorderStyle = FormBorderStyle.None;
        KeyPreview = true;
        MaximizeBox = false;
        MinimizeBox = false;
        ShowInTaskbar = false;
        StartPosition = FormStartPosition.CenterParent;
        ControlLayout.KeepRoundedCorners(this, 16);

        BuildLayout(title, message, iconFileName, isConfirm);
        AutoScaleDimensions = new SizeF(96F, 96F);
        AutoScaleMode = AutoScaleMode.Dpi;
        Paint += DrawBorder;
    }

    public static void ShowInfo(IWin32Window? owner, string title, string message)
    {
        using var dialog = new AppDialog(title, message, "shield-check.svg");
        ShowWithBackdrop(dialog, owner);
    }

    public static bool ShowConfirm(IWin32Window? owner, string title, string message)
    {
        using var dialog = new AppDialog(title, message, "shield-check.svg", isConfirm: true);
        return ShowWithBackdrop(dialog, owner) == DialogResult.OK;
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

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        ApplyRoundedWindow();
    }

    protected override void OnShown(EventArgs e)
    {
        base.OnShown(e);
        ApplyRoundedWindow();
    }

    private void ApplyRoundedWindow()
    {
        ControlLayout.ApplyRoundedCorners(this, 16);
        if (!OperatingSystem.IsWindowsVersionAtLeast(10, 0, 22000))
        {
            return;
        }

        int preference = 2;
        _ = DwmSetWindowAttribute(Handle, 33, ref preference, sizeof(int));
    }

    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(IntPtr windowHandle, int attribute, ref int value, int size);

    protected override bool ProcessCmdKey(ref Message message, Keys keyData)
    {
        if (keyData == Keys.Escape)
        {
            Close();
            return true;
        }

        return base.ProcessCmdKey(ref message, keyData);
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);

        if (disposing)
        {
            icon?.Dispose();
            fonts.Dispose();
        }
    }

    private static DialogResult ShowWithBackdrop(AppDialog dialog, IWin32Window? owner)
    {
        Form? ownerForm = ResolveOwner(owner);
        if (ownerForm is null)
        {
            CenterOnScreen(dialog);
            return dialog.ShowDialog();
        }

        using var backdrop = new DialogBackdrop(ownerForm);
        backdrop.Show(ownerForm);
        CenterOn(ownerForm, dialog);
        return dialog.ShowDialog(ownerForm);
    }

    private static Form? ResolveOwner(IWin32Window? owner)
    {
        if (owner is Form ownerForm)
        {
            return ownerForm;
        }

        Form? activeForm = Form.ActiveForm;
        if (activeForm is not null)
        {
            return activeForm;
        }

        return System.Windows.Forms.Application.OpenForms.Cast<Form>().LastOrDefault();
    }

    private static void CenterOn(Form host, Form dialog)
    {
        dialog.StartPosition = FormStartPosition.Manual;
        Rectangle bounds = host.Bounds;
        dialog.Location = new Point(
            bounds.Left + ((bounds.Width - dialog.Width) / 2),
            bounds.Top + ((bounds.Height - dialog.Height) / 2));
    }

    private static void CenterOnScreen(Form dialog)
    {
        Rectangle bounds = Screen.FromPoint(Cursor.Position).WorkingArea;
        dialog.StartPosition = FormStartPosition.Manual;
        dialog.Location = new Point(
            bounds.Left + ((bounds.Width - dialog.Width) / 2),
            bounds.Top + ((bounds.Height - dialog.Height) / 2));
    }

    private void BuildLayout(string title, string message, string iconFileName, bool isConfirm)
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
            BackColor = AppPalette.Surface,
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

        var actions = new FlowLayoutPanel
        {
            Anchor = AnchorStyles.None,
            AutoSize = true,
            BackColor = AppPalette.Surface,
            FlowDirection = FlowDirection.LeftToRight,
            Margin = new Padding(0),
            WrapContents = false,
        };

        if (isConfirm)
        {
            var cancelButton = CreateSecondaryButton("Hủy", DialogResult.Cancel, fonts);
            cancelButton.Margin = new Padding(0, 0, 12, 0);

            var confirmButton = new AppButton
            {
                AutoSize = false,
                DialogResult = DialogResult.OK,
                Margin = new Padding(0),
                Size = new Size(148, 44),
                Text = "Đồng ý",
            };
            ButtonSurface.ApplyPrimary(confirmButton, fonts.Button);

            actions.Controls.Add(cancelButton);
            actions.Controls.Add(confirmButton);
            AcceptButton = confirmButton;
            CancelButton = cancelButton;
        }
        else
        {
            var closeButton = new AppButton
            {
                AutoSize = false,
                DialogResult = DialogResult.OK,
                Margin = new Padding(0),
                Size = new Size(148, 44),
                Text = "Đóng",
            };
            ButtonSurface.ApplyPrimary(closeButton, fonts.Button);

            actions.Controls.Add(closeButton);
            AcceptButton = closeButton;
            CancelButton = closeButton;
        }

        root.Controls.Add(iconHolder, 0, 0);
        root.Controls.Add(titleLabel, 0, 1);
        root.Controls.Add(messageBox, 0, 2);
        root.Controls.Add(actions, 0, 3);
        Controls.Add(root);
    }

    private static Button CreateSecondaryButton(string text, DialogResult result, AppFonts fonts)
    {
        var button = new Button
        {
            AutoSize = false,
            BackColor = AppPalette.Surface,
            Cursor = Cursors.Hand,
            DialogResult = result,
            FlatStyle = FlatStyle.Flat,
            Font = fonts.Button,
            ForeColor = AppPalette.TextBody,
            Size = new Size(148, 44),
            Text = text,
        };
        button.FlatAppearance.BorderColor = AppPalette.Border;
        button.FlatAppearance.BorderSize = 1;
        ControlLayout.KeepRoundedCorners(button, 12);
        return button;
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
