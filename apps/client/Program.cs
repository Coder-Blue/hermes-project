using client.Auth.Login;

namespace client;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        // ApplicationHighDpiMode=PerMonitorV2 in client.csproj configures Per-Monitor V2 DPI scaling inside Initialize().
        ApplicationConfiguration.Initialize();
        Application.Run(new LoginForm());
    }
}
