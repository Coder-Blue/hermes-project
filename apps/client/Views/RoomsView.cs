using System.ComponentModel;
using System.Drawing.Drawing2D;

namespace client.Views;

public partial class RoomsView : UserControl
{
    private const string ModeSingle = "Ghép đơn";
    private const string ModeGroup = "Ghép nhiều";
    private const string ModeLove = "Love mode";

    private static readonly Color WorkspaceBgColor = Color.FromArgb(248, 250, 252);
    private static readonly Color CameraBgColor = Color.FromArgb(30, 41, 59);
    private static readonly Color CameraIconColor = Color.FromArgb(148, 163, 184);
    private static readonly Color CameraLabelColor = Color.FromArgb(203, 213, 225);
    private static readonly Color HeadingColor = Color.FromArgb(26, 32, 44);
    private static readonly Color LabelColor = Color.FromArgb(51, 65, 85);
    private static readonly Color DeviceIconColor = Color.FromArgb(71, 85, 105);

    private Bitmap? cameraIcon;
    private Bitmap? deviceCameraIcon;
    private Bitmap? deviceMicIcon;
    private Bitmap? deviceSpeakerIcon;
    private Bitmap? joinVideoIcon;

    private Font? headingFont;
    private Font? labelFont;
    private Font? deviceLabelFont;
    private Font? cameraLabelFont;

    private bool resourcesDisposed;

    public RoomsView()
    {
        InitializeComponent();
        LoadSvgIcons();
        PopulateSelectors();
        ApplyCustomLayoutStyles();
        UpdateCameraPreviewLayout();
        CenterJoinControls();
    }

    public event EventHandler<bool>? LoveModeChanged;

    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    internal Action<string, string>? ShowDialogOverride { get; set; }

    internal void ApplyCustomLayoutStyles()
    {
        BackColor = WorkspaceBgColor;
        tblRooms.BackColor = WorkspaceBgColor;
        tblLeftColumn.BackColor = WorkspaceBgColor;

        pnlCameraPreview.BackColor = CameraBgColor;
        pnlCameraPlaceholder.BackColor = CameraBgColor;
        picCameraIcon.BackColor = CameraBgColor;
        lblCameraPlaceholder.BackColor = CameraBgColor;

        pnlDeviceControls.BackColor = WorkspaceBgColor;
        pnlCameraDevice.BackColor = WorkspaceBgColor;
        flpCameraLabel.BackColor = WorkspaceBgColor;
        picDeviceCameraIcon.BackColor = WorkspaceBgColor;
        lblCameraDevice.BackColor = WorkspaceBgColor;

        pnlMicDevice.BackColor = WorkspaceBgColor;
        flpMicLabel.BackColor = WorkspaceBgColor;
        picDeviceMicIcon.BackColor = WorkspaceBgColor;
        lblMicDevice.BackColor = WorkspaceBgColor;

        pnlSpeakerDevice.BackColor = WorkspaceBgColor;
        flpSpeakerLabel.BackColor = WorkspaceBgColor;
        picDeviceSpeakerIcon.BackColor = WorkspaceBgColor;
        lblSpeakerDevice.BackColor = WorkspaceBgColor;

        pnlRightHost.BackColor = WorkspaceBgColor;
        pnlRightHost.AutoScroll = false;
        pnlRightHost.HorizontalScroll.Enabled = false;
        pnlRightHost.HorizontalScroll.Visible = false;
        pnlRightHost.HorizontalScroll.Maximum = 0;
        pnlRightHost.AutoScroll = true;

        pnlJoinControls.BackColor = Color.White;
        lblReadyHeading.BackColor = Color.White;
        lblMatchMode.BackColor = Color.White;
        pnlGroupOptions.BackColor = Color.White;
        lblParticipantCount.BackColor = Color.White;
        pnlLoveOptions.BackColor = Color.White;
        lblLoveGender.BackColor = Color.White;

        headingFont ??= new Font("Segoe UI Semibold", 20F, FontStyle.Bold);
        labelFont ??= new Font("Segoe UI Semibold", 9.5F, FontStyle.Bold);
        deviceLabelFont ??= new Font("Segoe UI Semibold", 9F, FontStyle.Bold);
        cameraLabelFont ??= new Font("Segoe UI", 11F, FontStyle.Regular);

        lblReadyHeading.Font = headingFont;
        lblReadyHeading.ForeColor = HeadingColor;

        lblMatchMode.Font = labelFont;
        lblMatchMode.ForeColor = LabelColor;

        lblParticipantCount.Font = labelFont;
        lblParticipantCount.ForeColor = LabelColor;

        lblLoveGender.Font = labelFont;
        lblLoveGender.ForeColor = LabelColor;

        lblCameraDevice.Font = deviceLabelFont;
        lblCameraDevice.ForeColor = LabelColor;

        lblMicDevice.Font = deviceLabelFont;
        lblMicDevice.ForeColor = LabelColor;

        lblSpeakerDevice.Font = deviceLabelFont;
        lblSpeakerDevice.ForeColor = LabelColor;

        lblCameraPlaceholder.Font = cameraLabelFont;
        lblCameraPlaceholder.ForeColor = CameraLabelColor;

        // Future webcam / WebView2 media surface will attach inside pnlCameraPreview here.
        UpdateCameraPreviewLayout();
        CenterJoinControls();
    }

    private void LoadSvgIcons()
    {
        cameraIcon = SvgIconHelper.LoadIcon("camera.svg", 48, CameraIconColor);
        deviceCameraIcon = SvgIconHelper.LoadIcon("camera.svg", 16, DeviceIconColor);
        deviceMicIcon = SvgIconHelper.LoadIcon("mic.svg", 16, DeviceIconColor);
        deviceSpeakerIcon = SvgIconHelper.LoadIcon("volume-2.svg", 16, DeviceIconColor);
        joinVideoIcon = SvgIconHelper.LoadIcon("video.svg", 20, Color.White);

        picCameraIcon.Image = cameraIcon;
        picDeviceCameraIcon.Image = deviceCameraIcon;
        picDeviceMicIcon.Image = deviceMicIcon;
        picDeviceSpeakerIcon.Image = deviceSpeakerIcon;
        btnJoinNow.Icon = joinVideoIcon;
    }

    private void PopulateSelectors()
    {
        // Plug in real Windows audio/video device enumeration here later (e.g., MediaCapture / MMDeviceEnumerator).
        cmbCamera.Items.Clear();
        cmbCamera.Items.AddRange(["Camera mặc định", "Webcam tích hợp"]);
        cmbCamera.SelectedIndex = 0;

        cmbMicrophone.Items.Clear();
        cmbMicrophone.Items.AddRange(["Micro mặc định", "Micro tai nghe"]);
        cmbMicrophone.SelectedIndex = 0;

        cmbSpeaker.Items.Clear();
        cmbSpeaker.Items.AddRange(["Loa mặc định", "Tai nghe"]);
        cmbSpeaker.SelectedIndex = 0;

        cmbMatchMode.Items.Clear();
        cmbMatchMode.Items.AddRange([ModeSingle, ModeGroup, ModeLove]);
        cmbMatchMode.SelectedIndex = 0;

        cmbParticipantCount.Items.Clear();
        cmbParticipantCount.Items.AddRange(["3 người", "4 người", "5 người", "6 người", "7 người", "8 người"]);
        cmbParticipantCount.SelectedIndex = 1; // Default "4 người"

        cmbLoveGender.Items.Clear();
        cmbLoveGender.Items.AddRange(["Nam", "Nữ", "Hũ Diên"]);
        cmbLoveGender.SelectedIndex = 0;
    }

    private void cmbMatchMode_SelectedIndexChanged(object? sender, EventArgs e)
    {
        string selectedMode = cmbMatchMode.SelectedItem?.ToString() ?? ModeSingle;

        bool isGroupMode = selectedMode == ModeGroup;
        bool isLoveMode = selectedMode == ModeLove;

        pnlGroupOptions.Visible = isGroupMode;
        pnlLoveOptions.Visible = isLoveMode;

        CenterJoinControls();
        LoveModeChanged?.Invoke(this, isLoveMode);
    }

    private void btnJoinNow_Click(object? sender, EventArgs e)
    {
        string selectedMode = cmbMatchMode.SelectedItem?.ToString() ?? ModeSingle;
        string modeDetail = selectedMode switch
        {
            ModeGroup => $"{ModeGroup} ({cmbParticipantCount.SelectedItem})",
            ModeLove => $"{ModeLove} (Tìm kiếm: {cmbLoveGender.SelectedItem})",
            _ => ModeSingle,
        };

        string summary =
            $"Chế độ: {modeDetail}\n" +
            $"Camera: {cmbCamera.SelectedItem}\n" +
            $"Micro: {cmbMicrophone.SelectedItem}\n" +
            $"Loa: {cmbSpeaker.SelectedItem}";

        // Replace this demo popup with backend matchmaking / room creation API logic later.
        ShowInfoDialog(summary, "Tham gia phòng");
    }

    private void pnlCameraPreview_Resize(object? sender, EventArgs e)
    {
        UpdateCameraPreviewLayout();
    }

    private void pnlRightHost_Resize(object? sender, EventArgs e)
    {
        CenterJoinControls();
    }

    private void UpdateCameraPreviewLayout()
    {
        pnlCameraPlaceholder.Location = new Point(
            (pnlCameraPreview.ClientSize.Width - pnlCameraPlaceholder.Width) / 2,
            (pnlCameraPreview.ClientSize.Height - pnlCameraPlaceholder.Height) / 2);

        ApplyRoundedCorners(pnlCameraPreview, 16);
    }

    private void CenterJoinControls()
    {
        const int minTopPadding = 16;

        int x = Math.Max(0, (pnlRightHost.ClientSize.Width - pnlJoinControls.Width) / 2);
        int y = Math.Max(minTopPadding, (pnlRightHost.ClientSize.Height - pnlJoinControls.Height) / 2);

        pnlJoinControls.Location = new Point(
            x + pnlRightHost.AutoScrollPosition.X,
            y + pnlRightHost.AutoScrollPosition.Y);
    }

    private static void ApplyRoundedCorners(Control control, int cornerRadius)
    {
        if (control.Width <= 0 || control.Height <= 0)
        {
            return;
        }

        int diameter = cornerRadius * 2;
        using var path = new GraphicsPath();
        path.AddArc(0, 0, diameter, diameter, 180, 90);
        path.AddArc(control.Width - diameter, 0, diameter, diameter, 270, 90);
        path.AddArc(control.Width - diameter, control.Height - diameter, diameter, diameter, 0, 90);
        path.AddArc(0, control.Height - diameter, diameter, diameter, 90, 90);
        path.CloseFigure();

        Region? previousRegion = control.Region;
        control.Region = new Region(path);
        previousRegion?.Dispose();
    }

    private void ShowInfoDialog(string message, string title)
    {
        if (ShowDialogOverride is not null)
        {
            ShowDialogOverride(message, title);
            return;
        }

        MessageBox.Show(this, message, title, MessageBoxButtons.OK, MessageBoxIcon.Information);
    }

    private void DisposeManagedResources()
    {
        if (resourcesDisposed)
        {
            return;
        }

        resourcesDisposed = true;

        // Detach icons from controls before disposing bitmaps because MaterialSkin.2 keeps ThemeChanged listeners.
        picCameraIcon.Image = null;
        picDeviceCameraIcon.Image = null;
        picDeviceMicIcon.Image = null;
        picDeviceSpeakerIcon.Image = null;
        btnJoinNow.Icon = null;

        cameraIcon?.Dispose();
        deviceCameraIcon?.Dispose();
        deviceMicIcon?.Dispose();
        deviceSpeakerIcon?.Dispose();
        joinVideoIcon?.Dispose();

        headingFont?.Dispose();
        labelFont?.Dispose();
        deviceLabelFont?.Dispose();
        cameraLabelFont?.Dispose();

        Region? region = pnlCameraPreview.Region;
        pnlCameraPreview.Region = null;
        region?.Dispose();
    }
}
