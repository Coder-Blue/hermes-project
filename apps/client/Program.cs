using client.Auth.Login;
using client.Components.Dialogs;
using client.Core.Theme;
using client.Infrastructure.Composition;
using client.Infrastructure.Configuration;

namespace client;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        // ApplicationHighDpiMode=PerMonitorV2 in client.csproj configures Per-Monitor V2 DPI scaling inside Initialize().
        ApplicationConfiguration.Initialize();
        System.Windows.Forms.Application.SetDefaultFont(AppTypeface.Create(9.5F));

        try
        {
            HermesClientOptions options = HermesClientOptions.Load();
            using HermesClientComposition composition = HermesClientComposition.Create(options);

            System.Windows.Forms.Application.Run(
                new LoginForm(
                    composition.SessionService,
                    composition.Api,
                    composition.Realtime));
        }
        catch (HermesConfigurationException error)
        {
            AppDialog.ShowInfo(null, "Không thể khởi động Hermes", error.Message);
        }
    }
}
