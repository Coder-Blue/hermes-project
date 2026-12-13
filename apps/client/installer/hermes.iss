; Hermes per-user installer for the win-x64 client.
; Build with:
;   ISCC.exe /DAppVersion=1.2.3 /DPublishDir=<absolute publish directory> hermes.iss

#ifndef AppVersion
  #define AppVersion "0.0.0"
#endif

#ifndef PublishDir
  #define PublishDir "..\..\..\artifacts\client"
#endif

#ifndef OutputDir
  #define OutputDir "..\..\..\artifacts"
#endif

[Setup]
AppId={{C43784E1-9F16-462D-9B74-0FCF37A9D7E4}
AppName=Hermes
AppVersion={#AppVersion}
AppVerName=Hermes {#AppVersion}
AppPublisher=Hermes
DefaultDirName={localappdata}\Programs\Hermes
DefaultGroupName=Hermes
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
OutputDir={#OutputDir}
OutputBaseFilename=Hermes-{#AppVersion}-win-x64-setup
SetupIconFile=..\Assets\Favicons\hermes-multi.ico
UninstallDisplayIcon={app}\client.exe
UninstallDisplayName=Hermes
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
CloseApplications=yes

[Languages]
Name: "vietnamese"; MessagesFile: "compiler:Default.isl"

[Messages]
SetupAppTitle=Cài đặt
SetupWindowTitle=Cài đặt %1
WelcomeLabel1=Chào mừng đến với trình cài đặt [name]
WelcomeLabel2=Trình cài đặt sẽ cài [name] lên máy tính của bạn.%n%nNhấn Tiếp tục để tiếp tục.
SelectDirLabel3=Trình cài đặt sẽ cài [name] vào thư mục sau.
SelectDirBrowseLabel=Nhấn Tiếp tục để tiếp tục. Nếu muốn chọn thư mục khác, nhấn Duyệt.
ReadyLabel1=[name] đã sẵn sàng được cài đặt.
ReadyLabel2a=Nhấn Cài đặt để bắt đầu, hoặc Quay lại để xem lại cài đặt.
InstallingLabel=Đang cài đặt [name], vui lòng chờ...
FinishedHeadingLabel=Hoàn tất cài đặt [name]
FinishedLabel=Hermes đã được cài đặt. Nhấn Hoàn tất để đóng.
ButtonNext=Tiếp tục
ButtonBack=Quay lại
ButtonInstall=Cài đặt
ButtonFinish=Hoàn tất
ButtonCancel=Hủy
ButtonBrowse=Duyệt...
ButtonYes=Có
ButtonNo=Không
ButtonOK=Đồng ý
CreateDesktopIcon=Tạo biểu tượng ngoài màn hình
AdditionalIcons=Biểu tượng bổ sung:
LaunchProgram=Chạy Hermes
UninstallProgram=Gỡ cài đặt Hermes
ConfirmUninstall=Bạn có chắc muốn gỡ cài đặt %1 và các thành phần của nó?

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
; The publish directory already contains the staged Assets/Icons and Assets/Font trees.
Source: "{#PublishDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\..\..\LICENSE"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\Hermes"; Filename: "{app}\client.exe"; WorkingDir: "{app}"
Name: "{group}\{cm:UninstallProgram,Hermes}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\Hermes"; Filename: "{app}\client.exe"; WorkingDir: "{app}"; Tasks: desktopicon

[Run]
Filename: "{app}\client.exe"; Description: "{cm:LaunchProgram,Hermes}"; WorkingDir: "{app}"; Flags: nowait postinstall skipifsilent
