using System.ComponentModel;
using System.Drawing.Drawing2D;

using client.Components.Layouts;
using client.Core;
using client.Core.Theme;

namespace client.Components.Inputs;

public sealed class RoundedSelect : Panel
{
    private const int CornerRadius = 12;
    private readonly List<string> items = [];
    private Bitmap? chevron;
    private string? selectedItem;
    private string? placeholder;
    private bool isHovered;
    private bool isFocused;

    public RoundedSelect()
    {
        SetStyle(
            ControlStyles.UserPaint
                | ControlStyles.AllPaintingInWmPaint
                | ControlStyles.OptimizedDoubleBuffer
                | ControlStyles.ResizeRedraw,
            true);

        BackColor = AppPalette.SurfaceMuted;
        Cursor = Cursors.Hand;
        Font = AppTypeface.Create(10.5F, FontStyle.Regular);
        Height = 26;
        TabStop = true;
        AccessibleRole = AccessibleRole.ComboBox;
        chevron = SvgIconHelper.LoadIcon("chevron-down.svg", 28, AppPalette.TextMuted);
        ControlLayout.KeepRoundedCorners(this, CornerRadius);
    }

    public event EventHandler? SelectedIndexChanged;

    public IReadOnlyList<string> Items => items;

    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    public string? Placeholder
    {
        get => placeholder;
        set
        {
            placeholder = value;
            Invalidate();
        }
    }

    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    public int SelectedIndex
    {
        get => selectedItem is null ? -1 : items.IndexOf(selectedItem);
        set
        {
            string? next = value >= 0 && value < items.Count ? items[value] : null;
            SetSelectedItem(next);
        }
    }

    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    public string? SelectedItem
    {
        get => selectedItem;
        set => SetSelectedItem(value);
    }

    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    public string Hint
    {
        get => Placeholder ?? string.Empty;
        set => Placeholder = value;
    }

    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    public int StartIndex
    {
        get => SelectedIndex;
        set => SelectedIndex = value;
    }

    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    public ComboBoxStyle DropDownStyle { get; set; } = ComboBoxStyle.DropDownList;

    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    public bool UseTallSize { get; set; }

    public void SetItems(params string[] values) => SetItems((IEnumerable<string>)values);

    public void SetItems(IEnumerable<string> values)
    {
        items.Clear();
        items.AddRange(values);
        if (selectedItem is not null && !items.Contains(selectedItem))
        {
            selectedItem = null;
        }

        Invalidate();
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        base.OnPaint(e);
        e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;

        Color background = isHovered || isFocused ? AppPalette.PrimarySoft : AppPalette.SurfaceMuted;
        using (GraphicsPath path = ControlLayout.CreateRoundedPath(ClientRectangle, CornerRadius))
        using (var brush = new SolidBrush(background))
        {
            e.Graphics.FillPath(brush, path);
        }

        int iconSize = chevron?.Width ?? 0;
        var textBounds = new Rectangle(14, 0, Math.Max(0, Width - iconSize - 34), Height);
        TextRenderer.DrawText(
            e.Graphics,
            selectedItem ?? placeholder ?? string.Empty,
            Font,
            textBounds,
            selectedItem is null ? AppPalette.TextMuted : AppPalette.TextPrimary,
            TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPadding);

        if (chevron is not null)
        {
            e.Graphics.DrawImage(
                chevron,
                new Rectangle(Width - iconSize - 14, (Height - iconSize) / 2, iconSize, iconSize));
        }

        if (isFocused)
        {
            using GraphicsPath focusPath = ControlLayout.CreateRoundedPath(
                new Rectangle(1, 1, Width - 2, Height - 2),
                CornerRadius);
            using var focusPen = new Pen(AppPalette.Primary, 1.5f);
            e.Graphics.DrawPath(focusPen, focusPath);
        }
    }

    protected override void OnClick(EventArgs e)
    {
        base.OnClick(e);
        ShowMenu();
    }

    protected override void OnKeyDown(KeyEventArgs e)
    {
        if (e.KeyCode is Keys.Enter or Keys.Space)
        {
            e.Handled = true;
            ShowMenu();
            return;
        }

        if (e.KeyCode is Keys.Down or Keys.Up)
        {
            e.Handled = true;
            int next = SelectedIndex + (e.KeyCode == Keys.Down ? 1 : -1);
            if (next >= 0 && next < items.Count)
            {
                SelectedIndex = next;
            }

            return;
        }

        base.OnKeyDown(e);
    }

    protected override void OnMouseEnter(EventArgs e)
    {
        isHovered = true;
        Invalidate();
        base.OnMouseEnter(e);
    }

    protected override void OnMouseLeave(EventArgs e)
    {
        isHovered = false;
        Invalidate();
        base.OnMouseLeave(e);
    }

    protected override void OnGotFocus(EventArgs e)
    {
        isFocused = true;
        Invalidate();
        base.OnGotFocus(e);
    }

    protected override void OnLostFocus(EventArgs e)
    {
        isFocused = false;
        Invalidate();
        base.OnLostFocus(e);
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (disposing)
        {
            chevron?.Dispose();
        }
    }

    private void SetSelectedItem(string? value)
    {
        if (selectedItem == value)
        {
            return;
        }

        selectedItem = value;
        Invalidate();
        if (value is not null)
        {
            SelectedIndexChanged?.Invoke(this, EventArgs.Empty);
        }
    }

    private void ShowMenu()
    {
        Focus();
        var menu = new ContextMenuStrip
        {
            BackColor = AppPalette.Surface,
            Font = this.Font,
            ShowImageMargin = false,
        };

        foreach (string item in items)
        {
            var menuItem = new ToolStripMenuItem(item)
            {
                Checked = item == selectedItem,
                ForeColor = AppPalette.TextPrimary,
            };
            menuItem.Click += (_, _) => SelectedItem = item;
            menu.Items.Add(menuItem);
        }

        menu.Closed += (_, _) =>
        {
            if (IsHandleCreated && !IsDisposed)
            {
                BeginInvoke(menu.Dispose);
            }
            else
            {
                menu.Dispose();
            }
        };
        menu.Show(this, new Point(0, Height));
    }
}
