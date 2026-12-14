using client.Core.Theme;

namespace client.Components.Dialogs;

internal sealed record ReportDraft(string Category, string Description);

internal sealed record ReportCategoryOption(string Code, string Label)
{
    public override string ToString() => Label;
}

internal static class ReportDialog
{
    internal static IReadOnlyList<ReportCategoryOption> Options { get; } =
    [
        new("harassment", "Quấy rối"),
        new("hate_speech", "Thù ghét"),
        new("sexual_content", "Nội dung tình dục"),
        new("spam", "Spam"),
        new("underage_concern", "Người chưa đủ tuổi"),
        new("other", "Khác"),
    ];

    internal static ReportDraft? Show(IWin32Window owner, string title)
    {
        using var fonts = new AppFonts();
        using var dialog = new Form
        {
            Text = title,
            BackColor = AppPalette.Surface,
            ClientSize = new Size(440, 330),
            FormBorderStyle = FormBorderStyle.FixedDialog,
            MaximizeBox = false,
            MinimizeBox = false,
            ShowInTaskbar = false,
            StartPosition = FormStartPosition.CenterParent,
        };

        var layout = new TableLayoutPanel
        {
            ColumnCount = 1,
            Dock = DockStyle.Fill,
            Padding = new Padding(20),
            RowCount = 5,
        };
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
        layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
        layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));

        var categoryLabel = new Label
        {
            AutoSize = true,
            BackColor = AppPalette.Surface,
            Font = fonts.Body,
            ForeColor = AppPalette.TextBody,
            Text = "Danh mục",
        };
        var category = new ComboBox
        {
            AccessibleName = "Danh mục báo cáo",
            BackColor = AppPalette.SurfaceMuted,
            Dock = DockStyle.Top,
            DropDownStyle = ComboBoxStyle.DropDownList,
            Font = fonts.Body,
            ForeColor = AppPalette.TextPrimary,
            Margin = new Padding(0, 4, 0, 12),
        };
        category.Items.AddRange(Options.ToArray());
        category.SelectedIndex = 0;

        var descriptionLabel = new Label
        {
            AutoSize = true,
            BackColor = AppPalette.Surface,
            Font = fonts.Body,
            ForeColor = AppPalette.TextBody,
            Text = "Mô tả",
        };
        var description = new TextBox
        {
            AccessibleName = "Mô tả báo cáo",
            BackColor = AppPalette.SurfaceMuted,
            BorderStyle = BorderStyle.FixedSingle,
            Dock = DockStyle.Fill,
            Font = fonts.Body,
            ForeColor = AppPalette.TextPrimary,
            Margin = new Padding(0, 4, 0, 12),
            Multiline = true,
            ScrollBars = ScrollBars.Vertical,
        };

        var buttons = new FlowLayoutPanel
        {
            AutoSize = true,
            Dock = DockStyle.Fill,
            FlowDirection = FlowDirection.RightToLeft,
            Margin = new Padding(0, 8, 0, 0),
        };
        var submit = new Button
        {
            AccessibleName = "Gửi báo cáo",
            BackColor = AppPalette.Primary,
            FlatStyle = FlatStyle.Flat,
            Font = fonts.Button,
            ForeColor = AppPalette.TextInverse,
            Size = new Size(140, 40),
            Text = "Gửi báo cáo",
            UseVisualStyleBackColor = false,
        };
        submit.FlatAppearance.BorderSize = 0;
        var cancel = new Button
        {
            AccessibleName = "Hủy báo cáo",
            BackColor = AppPalette.SurfaceMuted,
            DialogResult = DialogResult.Cancel,
            FlatStyle = FlatStyle.Flat,
            Font = fonts.Body,
            ForeColor = AppPalette.TextBody,
            Size = new Size(100, 40),
            Text = "Hủy",
            UseVisualStyleBackColor = false,
        };
        cancel.FlatAppearance.BorderSize = 0;
        buttons.Controls.Add(submit);
        buttons.Controls.Add(cancel);

        submit.Click += (_, _) =>
        {
            if (string.IsNullOrWhiteSpace(description.Text))
            {
                description.Focus();
                return;
            }

            dialog.DialogResult = DialogResult.OK;
        };

        layout.Controls.Add(categoryLabel, 0, 0);
        layout.Controls.Add(category, 0, 1);
        layout.Controls.Add(descriptionLabel, 0, 2);
        layout.Controls.Add(description, 0, 3);
        layout.Controls.Add(buttons, 0, 4);
        dialog.Controls.Add(layout);
        dialog.AutoScaleDimensions = new SizeF(96F, 96F);
        dialog.AutoScaleMode = AutoScaleMode.Dpi;
        dialog.AcceptButton = submit;
        dialog.CancelButton = cancel;

        if (dialog.ShowDialog(owner) != DialogResult.OK ||
            category.SelectedItem is not ReportCategoryOption selected)
        {
            return null;
        }

        return new ReportDraft(selected.Code, description.Text.Trim());
    }
}
