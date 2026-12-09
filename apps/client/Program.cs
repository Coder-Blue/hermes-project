using client.Auth.Login;
using client.Core.Theme;

namespace client;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        // ApplicationHighDpiMode=PerMonitorV2 in client.csproj configures Per-Monitor V2 DPI scaling inside Initialize().
        ApplicationConfiguration.Initialize();
        Application.SetDefaultFont(AppTypeface.Create(9.5F));
        Application.Run(new LoginForm());
    }
}
