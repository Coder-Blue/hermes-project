using client.Core.Theme;
using System.ComponentModel;

using client.Components.Buttons;
using client.Components.Dialogs;
using client.Components.Inputs;
using client.Components.Layouts;

using MaterialSkin.Controls;

namespace client.Main.Views.Rooms;

partial class RoomsView
{
    private IContainer components = null;

    private TableLayoutPanel tblRooms;
    private TableLayoutPanel tblLeftColumn;
    private Panel pnlCameraPreview;
    private TableLayoutPanel pnlCameraPlaceholder;
    private PictureBox picCameraIcon;
    private Label lblCameraPlaceholder;

    private TableLayoutPanel pnlDeviceControls;
    private Panel pnlCameraDevice;
    private FlowLayoutPanel flpCameraLabel;
    private PictureBox picDeviceCameraIcon;
    private Label lblCameraDevice;
    private RoundedSelect cmbCamera;

    private Panel pnlMicDevice;
    private FlowLayoutPanel flpMicLabel;
    private PictureBox picDeviceMicIcon;
    private Label lblMicDevice;
    private RoundedSelect cmbMicrophone;

    private Panel pnlSpeakerDevice;
    private FlowLayoutPanel flpSpeakerLabel;
    private PictureBox picDeviceSpeakerIcon;
    private Label lblSpeakerDevice;
    private RoundedSelect cmbSpeaker;

    private Panel pnlRightHost;
    private TableLayoutPanel pnlJoinControls;
    private Label lblReadyHeading;
    private Label lblReadySubtitle;
    private AppButton btnJoinNow;
    private Label lblMatchMode;
    private RoundedSelect cmbMatchMode;

    private Panel pnlGroupOptions;
    private Label lblParticipantCount;
    private RoundedSelect cmbParticipantCount;

    private Panel pnlDateOptions;
    private Label lblDatePreference;
    private RoundedSelect cmbDatePreference;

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
        tblRooms = new TableLayoutPanel();
        tblLeftColumn = new TableLayoutPanel();
        pnlCameraPreview = new Panel();
        pnlCameraPlaceholder = new TableLayoutPanel();
        picCameraIcon = new PictureBox();
        lblCameraPlaceholder = new Label();
        pnlDeviceControls = new TableLayoutPanel();
        pnlCameraDevice = new Panel();
        flpCameraLabel = new FlowLayoutPanel();
        picDeviceCameraIcon = new PictureBox();
        lblCameraDevice = new Label();
        cmbCamera = new RoundedSelect();
        pnlMicDevice = new Panel();
        flpMicLabel = new FlowLayoutPanel();
        picDeviceMicIcon = new PictureBox();
        lblMicDevice = new Label();
        cmbMicrophone = new RoundedSelect();
        pnlSpeakerDevice = new Panel();
        flpSpeakerLabel = new FlowLayoutPanel();
        picDeviceSpeakerIcon = new PictureBox();
        lblSpeakerDevice = new Label();
        cmbSpeaker = new RoundedSelect();
        pnlRightHost = new Panel();
        pnlJoinControls = new TableLayoutPanel();
        lblReadyHeading = new Label();
        lblReadySubtitle = new Label();
        btnJoinNow = new AppButton();
        lblMatchMode = new Label();
        cmbMatchMode = new RoundedSelect();
        pnlGroupOptions = new Panel();
        lblParticipantCount = new Label();
        cmbParticipantCount = new RoundedSelect();
        pnlDateOptions = new Panel();
        lblDatePreference = new Label();
        cmbDatePreference = new RoundedSelect();

        tblRooms.SuspendLayout();
        tblLeftColumn.SuspendLayout();
        pnlCameraPreview.SuspendLayout();
        pnlCameraPlaceholder.SuspendLayout();
        ((ISupportInitialize)picCameraIcon).BeginInit();
        pnlDeviceControls.SuspendLayout();
        pnlCameraDevice.SuspendLayout();
        flpCameraLabel.SuspendLayout();
        ((ISupportInitialize)picDeviceCameraIcon).BeginInit();
        pnlMicDevice.SuspendLayout();
        flpMicLabel.SuspendLayout();
        ((ISupportInitialize)picDeviceMicIcon).BeginInit();
        pnlSpeakerDevice.SuspendLayout();
        flpSpeakerLabel.SuspendLayout();
        ((ISupportInitialize)picDeviceSpeakerIcon).BeginInit();
        pnlRightHost.SuspendLayout();
        pnlJoinControls.SuspendLayout();
        pnlGroupOptions.SuspendLayout();
        pnlDateOptions.SuspendLayout();
        SuspendLayout();

        // tblRooms (58% Camera + Devices / 42% Join & Matchmaking Controls)
        tblRooms.ColumnCount = 2;
        tblRooms.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 58F));
        tblRooms.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 42F));
        tblRooms.Controls.Add(tblLeftColumn, 0, 0);
        tblRooms.Controls.Add(pnlRightHost, 1, 0);
        tblRooms.Dock = DockStyle.Fill;
        tblRooms.Margin = new Padding(0);
        tblRooms.Name = "tblRooms";
        tblRooms.Padding = new Padding(28);
        tblRooms.RowCount = 1;
        tblRooms.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

        // tblLeftColumn (Row 0: Camera Preview 100%, Row 1: Device Controls AutoSize)
        tblLeftColumn.ColumnCount = 1;
        tblLeftColumn.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
        tblLeftColumn.Controls.Add(pnlCameraPreview, 0, 0);
        tblLeftColumn.Controls.Add(pnlDeviceControls, 0, 1);
        tblLeftColumn.Dock = DockStyle.Fill;
        tblLeftColumn.Margin = new Padding(0, 0, 24, 0);
        tblLeftColumn.Name = "tblLeftColumn";
        tblLeftColumn.RowCount = 2;
        tblLeftColumn.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
        tblLeftColumn.RowStyles.Add(new RowStyle(SizeType.AutoSize));

        // pnlCameraPreview
        pnlCameraPreview.BackColor = Color.FromArgb(30, 41, 59);
        pnlCameraPreview.Controls.Add(pnlCameraPlaceholder);
        pnlCameraPreview.Dock = DockStyle.Fill;
        pnlCameraPreview.Margin = new Padding(0, 0, 0, 16);
        pnlCameraPreview.Name = "pnlCameraPreview";
        pnlCameraPreview.Resize += pnlCameraPreview_Resize;

        // pnlCameraPlaceholder
        pnlCameraPlaceholder.AutoSize = true;
        pnlCameraPlaceholder.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        pnlCameraPlaceholder.ColumnCount = 1;
        pnlCameraPlaceholder.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
        pnlCameraPlaceholder.Controls.Add(picCameraIcon, 0, 0);
        pnlCameraPlaceholder.Controls.Add(lblCameraPlaceholder, 0, 1);
        pnlCameraPlaceholder.Name = "pnlCameraPlaceholder";
        pnlCameraPlaceholder.RowCount = 2;
        pnlCameraPlaceholder.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlCameraPlaceholder.RowStyles.Add(new RowStyle(SizeType.AutoSize));

        picCameraIcon.Anchor = AnchorStyles.None;
        picCameraIcon.Margin = new Padding(0, 0, 0, 10);
        picCameraIcon.Name = "picCameraIcon";
        picCameraIcon.Size = new Size(48, 48);
        picCameraIcon.SizeMode = PictureBoxSizeMode.CenterImage;
        picCameraIcon.TabStop = false;

        lblCameraPlaceholder.Anchor = AnchorStyles.None;
        lblCameraPlaceholder.AutoSize = true;
        lblCameraPlaceholder.Margin = new Padding(6, 0, 6, 0);
        lblCameraPlaceholder.Name = "lblCameraPlaceholder";
        lblCameraPlaceholder.Text = "Xem trước camera";
        lblCameraPlaceholder.TextAlign = ContentAlignment.MiddleCenter;

        // pnlDeviceControls (3 equal columns: Camera, Micro, Loa)
        pnlDeviceControls.AutoSize = true;
        pnlDeviceControls.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        pnlDeviceControls.ColumnCount = 3;
        pnlDeviceControls.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 33.33F));
        pnlDeviceControls.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 33.33F));
        pnlDeviceControls.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 33.34F));
        pnlDeviceControls.Controls.Add(pnlCameraDevice, 0, 0);
        pnlDeviceControls.Controls.Add(pnlMicDevice, 1, 0);
        pnlDeviceControls.Controls.Add(pnlSpeakerDevice, 2, 0);
        pnlDeviceControls.Dock = DockStyle.Fill;
        pnlDeviceControls.Margin = new Padding(0);
        pnlDeviceControls.Name = "pnlDeviceControls";
        pnlDeviceControls.RowCount = 1;
        pnlDeviceControls.RowStyles.Add(new RowStyle(SizeType.AutoSize));

        // 1. Camera selector
        pnlCameraDevice.AutoSize = true;
        pnlCameraDevice.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        pnlCameraDevice.Controls.Add(cmbCamera);
        pnlCameraDevice.Controls.Add(flpCameraLabel);
        pnlCameraDevice.Dock = DockStyle.Fill;
        pnlCameraDevice.Margin = new Padding(0, 0, 10, 0);
        pnlCameraDevice.Name = "pnlCameraDevice";

        flpCameraLabel.AutoSize = true;
        flpCameraLabel.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        flpCameraLabel.Controls.Add(picDeviceCameraIcon);
        flpCameraLabel.Controls.Add(lblCameraDevice);
        flpCameraLabel.Dock = DockStyle.Top;
        flpCameraLabel.Name = "flpCameraLabel";
        flpCameraLabel.Padding = new Padding(0, 0, 0, 4);
        flpCameraLabel.WrapContents = false;

        picDeviceCameraIcon.Margin = new Padding(0, 2, 6, 0);
        picDeviceCameraIcon.Name = "picDeviceCameraIcon";
        picDeviceCameraIcon.Size = new Size(16, 16);
        picDeviceCameraIcon.SizeMode = PictureBoxSizeMode.Zoom;
        picDeviceCameraIcon.TabStop = false;

        lblCameraDevice.AutoSize = true;
        lblCameraDevice.Margin = new Padding(0);
        lblCameraDevice.Name = "lblCameraDevice";
        lblCameraDevice.Text = "Camera";

        cmbCamera.AccessibleName = "Camera";
        cmbCamera.Dock = DockStyle.Top;
        cmbCamera.DropDownStyle = ComboBoxStyle.DropDownList;
        cmbCamera.Name = "cmbCamera";
        cmbCamera.Size = new Size(180, 24);
        cmbCamera.TabIndex = 0;
        cmbCamera.UseTallSize = false;

        // 2. Micro selector
        pnlMicDevice.AutoSize = true;
        pnlMicDevice.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        pnlMicDevice.Controls.Add(cmbMicrophone);
        pnlMicDevice.Controls.Add(flpMicLabel);
        pnlMicDevice.Dock = DockStyle.Fill;
        pnlMicDevice.Margin = new Padding(5, 0, 5, 0);
        pnlMicDevice.Name = "pnlMicDevice";

        flpMicLabel.AutoSize = true;
        flpMicLabel.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        flpMicLabel.Controls.Add(picDeviceMicIcon);
        flpMicLabel.Controls.Add(lblMicDevice);
        flpMicLabel.Dock = DockStyle.Top;
        flpMicLabel.Name = "flpMicLabel";
        flpMicLabel.Padding = new Padding(0, 0, 0, 4);
        flpMicLabel.WrapContents = false;

        picDeviceMicIcon.Margin = new Padding(0, 2, 6, 0);
        picDeviceMicIcon.Name = "picDeviceMicIcon";
        picDeviceMicIcon.Size = new Size(16, 16);
        picDeviceMicIcon.SizeMode = PictureBoxSizeMode.Zoom;
        picDeviceMicIcon.TabStop = false;

        lblMicDevice.AutoSize = true;
        lblMicDevice.Margin = new Padding(0);
        lblMicDevice.Name = "lblMicDevice";
        lblMicDevice.Text = "Micro (Đầu vào)";

        cmbMicrophone.AccessibleName = "Micro";
        cmbMicrophone.Dock = DockStyle.Top;
        cmbMicrophone.DropDownStyle = ComboBoxStyle.DropDownList;
        cmbMicrophone.Name = "cmbMicrophone";
        cmbMicrophone.Size = new Size(180, 24);
        cmbMicrophone.TabIndex = 1;
        cmbMicrophone.UseTallSize = false;

        // 3. Speaker selector
        pnlSpeakerDevice.AutoSize = true;
        pnlSpeakerDevice.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        pnlSpeakerDevice.Controls.Add(cmbSpeaker);
        pnlSpeakerDevice.Controls.Add(flpSpeakerLabel);
        pnlSpeakerDevice.Dock = DockStyle.Fill;
        pnlSpeakerDevice.Margin = new Padding(10, 0, 0, 0);
        pnlSpeakerDevice.Name = "pnlSpeakerDevice";

        flpSpeakerLabel.AutoSize = true;
        flpSpeakerLabel.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        flpSpeakerLabel.Controls.Add(picDeviceSpeakerIcon);
        flpSpeakerLabel.Controls.Add(lblSpeakerDevice);
        flpSpeakerLabel.Dock = DockStyle.Top;
        flpSpeakerLabel.Name = "flpSpeakerLabel";
        flpSpeakerLabel.Padding = new Padding(0, 0, 0, 4);
        flpSpeakerLabel.WrapContents = false;

        picDeviceSpeakerIcon.Margin = new Padding(0, 2, 6, 0);
        picDeviceSpeakerIcon.Name = "picDeviceSpeakerIcon";
        picDeviceSpeakerIcon.Size = new Size(16, 16);
        picDeviceSpeakerIcon.SizeMode = PictureBoxSizeMode.Zoom;
        picDeviceSpeakerIcon.TabStop = false;

        lblSpeakerDevice.AutoSize = true;
        lblSpeakerDevice.Margin = new Padding(0);
        lblSpeakerDevice.Name = "lblSpeakerDevice";
        lblSpeakerDevice.Text = "Loa (Đầu ra)";

        cmbSpeaker.AccessibleName = "Loa";
        cmbSpeaker.Dock = DockStyle.Top;
        cmbSpeaker.DropDownStyle = ComboBoxStyle.DropDownList;
        cmbSpeaker.Name = "cmbSpeaker";
        cmbSpeaker.Size = new Size(180, 24);
        cmbSpeaker.TabIndex = 2;
        cmbSpeaker.UseTallSize = false;

        // pnlRightHost (Scrollable right column centering pnlJoinControls)
        pnlRightHost.AutoScroll = false;
        pnlRightHost.AutoScrollMargin = new Size(0, 20);
        pnlRightHost.Controls.Add(pnlJoinControls);
        pnlRightHost.Dock = DockStyle.Fill;
        pnlRightHost.Margin = new Padding(0);
        pnlRightHost.Name = "pnlRightHost";
        pnlRightHost.Resize += pnlRightHost_Resize;

        // pnlJoinControls (Fixed-max-width join & matchmaking container)
        pnlJoinControls.AutoSize = true;
        pnlJoinControls.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        pnlJoinControls.BackColor = Color.White;
        pnlJoinControls.ColumnCount = 1;
        pnlJoinControls.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 340F));
        pnlJoinControls.Controls.Add(lblReadyHeading, 0, 0);
        pnlJoinControls.Controls.Add(lblReadySubtitle, 0, 1);
        pnlJoinControls.Controls.Add(btnJoinNow, 0, 2);
        pnlJoinControls.Controls.Add(lblMatchMode, 0, 3);
        pnlJoinControls.Controls.Add(cmbMatchMode, 0, 4);
        pnlJoinControls.Controls.Add(pnlGroupOptions, 0, 5);
        pnlJoinControls.Controls.Add(pnlDateOptions, 0, 6);
        pnlJoinControls.Location = new Point(24, 60);
        pnlJoinControls.Margin = new Padding(0);
        pnlJoinControls.Name = "pnlJoinControls";
        pnlJoinControls.Padding = new Padding(24);
        pnlJoinControls.RowCount = 7;
        pnlJoinControls.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlJoinControls.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlJoinControls.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlJoinControls.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlJoinControls.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlJoinControls.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        pnlJoinControls.RowStyles.Add(new RowStyle(SizeType.AutoSize));

        lblReadyHeading.AutoSize = true;
        lblReadyHeading.Dock = DockStyle.Fill;
        lblReadyHeading.Margin = new Padding(0, 0, 0, 4);
        lblReadyHeading.Name = "lblReadyHeading";
        lblReadyHeading.Text = "Sẵn sàng tham gia?";
        lblReadyHeading.TextAlign = ContentAlignment.MiddleLeft;

        // lblReadySubtitle
        lblReadySubtitle.AutoSize = true;
        lblReadySubtitle.Dock = DockStyle.Fill;
        lblReadySubtitle.Font = AppTypeface.Create(9.5F, FontStyle.Regular);
        lblReadySubtitle.ForeColor = Color.FromArgb(100, 116, 139);
        lblReadySubtitle.Margin = new Padding(0, 0, 0, 22);
        lblReadySubtitle.Name = "lblReadySubtitle";
        lblReadySubtitle.Text = "Chọn cách bạn muốn gặp gỡ hôm nay.";

        btnJoinNow.AutoSize = false;
        btnJoinNow.CharacterCasing = MaterialButton.CharacterCasingEnum.Normal;
        btnJoinNow.Dock = DockStyle.Fill;
        btnJoinNow.HighEmphasis = true;
        btnJoinNow.Margin = new Padding(0, 0, 0, 24);
        btnJoinNow.Name = "btnJoinNow";
        btnJoinNow.Size = new Size(340, 48);
        btnJoinNow.TabIndex = 0;
        btnJoinNow.Text = "Tham gia ngay";
        btnJoinNow.Type = MaterialButton.MaterialButtonType.Contained;
        btnJoinNow.UseAccentColor = false;
        btnJoinNow.Click += btnJoinNow_Click;

        lblMatchMode.AutoSize = true;
        lblMatchMode.Dock = DockStyle.Fill;
        lblMatchMode.Margin = new Padding(0, 0, 0, 6);
        lblMatchMode.Name = "lblMatchMode";
        lblMatchMode.Text = "Chế độ ghép";

        cmbMatchMode.AccessibleName = "Chế độ ghép";
        cmbMatchMode.Dock = DockStyle.Fill;
        cmbMatchMode.DropDownStyle = ComboBoxStyle.DropDownList;
        cmbMatchMode.Margin = new Padding(0, 0, 0, 16);
        cmbMatchMode.Name = "cmbMatchMode";
        cmbMatchMode.Size = new Size(340, 24);
        cmbMatchMode.TabIndex = 1;
        cmbMatchMode.SelectedIndexChanged += cmbMatchMode_SelectedIndexChanged;

        pnlGroupOptions.AutoSize = true;
        pnlGroupOptions.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        pnlGroupOptions.Controls.Add(cmbParticipantCount);
        pnlGroupOptions.Controls.Add(lblParticipantCount);
        pnlGroupOptions.Dock = DockStyle.Fill;
        pnlGroupOptions.Margin = new Padding(0, 0, 0, 4);
        pnlGroupOptions.Name = "pnlGroupOptions";
        pnlGroupOptions.Visible = false;

        lblParticipantCount.AutoSize = true;
        lblParticipantCount.Dock = DockStyle.Top;
        lblParticipantCount.Name = "lblParticipantCount";
        lblParticipantCount.Padding = new Padding(0, 0, 0, 6);
        lblParticipantCount.Text = "Số người tham gia";

        cmbParticipantCount.AccessibleName = "Số người tham gia";
        cmbParticipantCount.Dock = DockStyle.Top;
        cmbParticipantCount.DropDownStyle = ComboBoxStyle.DropDownList;
        cmbParticipantCount.Name = "cmbParticipantCount";
        cmbParticipantCount.Size = new Size(340, 24);
        cmbParticipantCount.TabIndex = 2;

        pnlDateOptions.AutoSize = true;
        pnlDateOptions.AutoSizeMode = AutoSizeMode.GrowAndShrink;
        pnlDateOptions.Controls.Add(cmbDatePreference);
        pnlDateOptions.Controls.Add(lblDatePreference);
        pnlDateOptions.Dock = DockStyle.Fill;
        pnlDateOptions.Margin = new Padding(0, 0, 0, 4);
        pnlDateOptions.Name = "pnlDateOptions";
        pnlDateOptions.Visible = false;

        lblDatePreference.AutoSize = true;
        lblDatePreference.Dock = DockStyle.Top;
        lblDatePreference.Name = "lblDatePreference";
        lblDatePreference.Padding = new Padding(0, 0, 0, 6);
        lblDatePreference.Text = "Bạn muốn tìm người yêu là?";

        cmbDatePreference.AccessibleName = "Bạn muốn tìm ai";
        cmbDatePreference.Dock = DockStyle.Top;
        cmbDatePreference.DropDownStyle = ComboBoxStyle.DropDownList;
        cmbDatePreference.Name = "cmbDatePreference";
        cmbDatePreference.Size = new Size(340, 24);
        cmbDatePreference.TabIndex = 3;

        // RoomsView
        AutoScaleDimensions = new SizeF(96F, 96F);
        AutoScaleMode = AutoScaleMode.Dpi;
        BackColor = Color.FromArgb(248, 250, 252);
        Controls.Add(tblRooms);
        Name = "RoomsView";
        Size = new Size(1180, 660);

        tblRooms.ResumeLayout(false);
        tblLeftColumn.ResumeLayout(false);
        tblLeftColumn.PerformLayout();
        pnlCameraPreview.ResumeLayout(false);
        pnlCameraPreview.PerformLayout();
        pnlCameraPlaceholder.ResumeLayout(false);
        pnlCameraPlaceholder.PerformLayout();
        ((ISupportInitialize)picCameraIcon).EndInit();
        pnlDeviceControls.ResumeLayout(false);
        pnlDeviceControls.PerformLayout();
        pnlCameraDevice.ResumeLayout(false);
        pnlCameraDevice.PerformLayout();
        flpCameraLabel.ResumeLayout(false);
        flpCameraLabel.PerformLayout();
        ((ISupportInitialize)picDeviceCameraIcon).EndInit();
        pnlMicDevice.ResumeLayout(false);
        pnlMicDevice.PerformLayout();
        flpMicLabel.ResumeLayout(false);
        flpMicLabel.PerformLayout();
        ((ISupportInitialize)picDeviceMicIcon).EndInit();
        pnlSpeakerDevice.ResumeLayout(false);
        pnlSpeakerDevice.PerformLayout();
        flpSpeakerLabel.ResumeLayout(false);
        flpSpeakerLabel.PerformLayout();
        ((ISupportInitialize)picDeviceSpeakerIcon).EndInit();
        pnlRightHost.ResumeLayout(false);
        pnlRightHost.PerformLayout();
        pnlJoinControls.ResumeLayout(false);
        pnlJoinControls.PerformLayout();
        pnlGroupOptions.ResumeLayout(false);
        pnlGroupOptions.PerformLayout();
        pnlDateOptions.ResumeLayout(false);
        pnlDateOptions.PerformLayout();
        ResumeLayout(false);
    }
}
