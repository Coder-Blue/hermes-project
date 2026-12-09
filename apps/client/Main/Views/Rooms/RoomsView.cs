using System.ComponentModel;

using client.Core;
using client.Core.Theme;
using client.Core.Ui;

namespace client.Main.Views.Rooms;

public partial class RoomsView : UserControl
{
    private static readonly string[] MatchModeLabels = RoomJoinSummary.ModeLabels;
    private static readonly string[] ParticipantOptions = ["3 người", "4 người", "5 người"];
    private static readonly string[] DatePreferenceOptions = ["Nam", "Nữ", "Hũ Diên"];

    private readonly AppFonts fonts = new();

    private Bitmap? cameraIcon;
    private Bitmap? deviceCameraIcon;
    private Bitmap? deviceMicIcon;
    private Bitmap? deviceSpeakerIcon;
    private Bitmap? joinVideoIcon;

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

    public event EventHandler<bool>? DateModeChanged;

    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    internal Action<string, string>? ShowDialogOverride { get; set; }

    internal void ApplyCustomLayoutStyles()
    {
        BackColor = AppPalette.Workspace;
        tblRooms.BackColor = AppPalette.Workspace;
        tblLeftColumn.BackColor = AppPalette.Workspace;

        pnlCameraPreview.BackColor = AppPalette.CameraSurface;
        pnlCameraPlaceholder.BackColor = AppPalette.CameraSurface;
        picCameraIcon.BackColor = AppPalette.CameraSurface;
        lblCameraPlaceholder.BackColor = AppPalette.CameraSurface;

        pnlDeviceControls.BackColor = AppPalette.Workspace;
        pnlCameraDevice.BackColor = AppPalette.Workspace;
        flpCameraLabel.BackColor = AppPalette.Workspace;
        picDeviceCameraIcon.BackColor = AppPalette.Workspace;
        lblCameraDevice.BackColor = AppPalette.Workspace;

        pnlMicDevice.BackColor = AppPalette.Workspace;
        flpMicLabel.BackColor = AppPalette.Workspace;
        picDeviceMicIcon.BackColor = AppPalette.Workspace;
        lblMicDevice.BackColor = AppPalette.Workspace;

        pnlSpeakerDevice.BackColor = AppPalette.Workspace;
        flpSpeakerLabel.BackColor = AppPalette.Workspace;
        picDeviceSpeakerIcon.BackColor = AppPalette.Workspace;
        lblSpeakerDevice.BackColor = AppPalette.Workspace;

        pnlRightHost.BackColor = AppPalette.Workspace;
        pnlRightHost.AutoScroll = false;

        CardSurface.Apply(pnlJoinControls);
        CardSurface.AttachShadow(pnlRightHost, pnlJoinControls);
        ButtonSurface.ApplyPrimary(btnJoinNow, fonts.Button);
        lblReadyHeading.BackColor = AppPalette.Surface;
        lblReadySubtitle.BackColor = AppPalette.Surface;
        lblMatchMode.BackColor = AppPalette.Surface;
        pnlGroupOptions.BackColor = AppPalette.Surface;
        lblParticipantCount.BackColor = AppPalette.Surface;
        pnlDateOptions.BackColor = AppPalette.Surface;
        lblDatePreference.BackColor = AppPalette.Surface;

        lblReadyHeading.Font = fonts.Heading;
        lblReadyHeading.ForeColor = AppPalette.TextPrimary;
        lblReadySubtitle.Font = fonts.Body;
        lblReadySubtitle.ForeColor = AppPalette.TextMuted;

        lblMatchMode.Font = fonts.BodyStrong;
        lblMatchMode.ForeColor = AppPalette.TextBody;
        lblParticipantCount.Font = fonts.BodyStrong;
        lblParticipantCount.ForeColor = AppPalette.TextBody;
        lblDatePreference.Font = fonts.BodyStrong;
        lblDatePreference.ForeColor = AppPalette.TextBody;

        lblCameraDevice.Font = fonts.BodyStrong;
        lblCameraDevice.ForeColor = AppPalette.TextBody;
        lblMicDevice.Font = fonts.BodyStrong;
        lblMicDevice.ForeColor = AppPalette.TextBody;
        lblSpeakerDevice.Font = fonts.BodyStrong;
        lblSpeakerDevice.ForeColor = AppPalette.TextBody;

        lblCameraPlaceholder.Font = fonts.CameraLabel;
        lblCameraPlaceholder.ForeColor = AppPalette.CameraText;

        ControlLayout.KeepRoundedCorners(cmbCamera, 10);
        ControlLayout.KeepRoundedCorners(cmbMicrophone, 10);
        ControlLayout.KeepRoundedCorners(cmbSpeaker, 10);
        ControlLayout.KeepRoundedCorners(cmbMatchMode, 10);
        ControlLayout.KeepRoundedCorners(cmbParticipantCount, 10);
        ControlLayout.KeepRoundedCorners(cmbDatePreference, 10);

        // Future webcam / WebView2 media surface will attach inside pnlCameraPreview here.
        UpdateCameraPreviewLayout();
        CenterJoinControls();
    }

    private void LoadSvgIcons()
    {
        cameraIcon = SvgIconHelper.LoadIcon("camera.svg", 48, AppPalette.IconMuted);
        deviceCameraIcon = SvgIconHelper.LoadIcon("camera.svg", 16, AppPalette.DeviceIcon);
        deviceMicIcon = SvgIconHelper.LoadIcon("mic.svg", 16, AppPalette.DeviceIcon);
        deviceSpeakerIcon = SvgIconHelper.LoadIcon("volume-2.svg", 16, AppPalette.DeviceIcon);
        joinVideoIcon = SvgIconHelper.LoadIcon("video.svg", 24, AppPalette.TextInverse);

        picCameraIcon.Image = cameraIcon;
        picDeviceCameraIcon.Image = deviceCameraIcon;
        picDeviceMicIcon.Image = deviceMicIcon;
        picDeviceSpeakerIcon.Image = deviceSpeakerIcon;
        btnJoinNow.Icon = joinVideoIcon;
    }

    private void PopulateSelectors()
    {
        // Replace these demo values with real Windows audio and video device enumeration later.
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
        cmbMatchMode.Items.AddRange(MatchModeLabels);
        cmbMatchMode.SelectedIndex = 0;

        cmbParticipantCount.Items.Clear();
        cmbParticipantCount.Items.AddRange(ParticipantOptions);
        cmbParticipantCount.SelectedIndex = 1;

        cmbDatePreference.Items.Clear();
        cmbDatePreference.Items.AddRange(DatePreferenceOptions);
        cmbDatePreference.SelectedIndex = 0;
    }

    private RoomsMatchMode SelectedMatchMode => RoomJoinSummary.FromIndex(cmbMatchMode.SelectedIndex);

    private void cmbMatchMode_SelectedIndexChanged(object? sender, EventArgs e)
    {
        RoomsMatchMode mode = SelectedMatchMode;
        bool isGroupMode = mode == RoomsMatchMode.Group;
        bool isDateMode = mode == RoomsMatchMode.Date;

        pnlGroupOptions.Visible = isGroupMode;
        pnlDateOptions.Visible = isDateMode;

        CenterJoinControls();
        DateModeChanged?.Invoke(this, isDateMode);
    }

    private void btnJoinNow_Click(object? sender, EventArgs e)
    {
        string summary = RoomJoinSummary.Format(
            SelectedMatchMode,
            cmbParticipantCount.SelectedItem?.ToString(),
            cmbDatePreference.SelectedItem?.ToString(),
            cmbCamera.SelectedItem?.ToString() ?? string.Empty,
            cmbMicrophone.SelectedItem?.ToString() ?? string.Empty,
            cmbSpeaker.SelectedItem?.ToString() ?? string.Empty);

        // Replace this demo dialog with the real matchmaking and room request later.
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

        ControlLayout.ApplyRoundedCorners(pnlCameraPreview, 16);
    }

    private void CenterJoinControls()
    {
        ControlLayout.CenterIn(pnlJoinControls, pnlRightHost, minTopPadding: 16);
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

        fonts.Dispose();

        Region? region = pnlCameraPreview.Region;
        pnlCameraPreview.Region = null;
        region?.Dispose();
    }
}
