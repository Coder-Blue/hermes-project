using System.Reflection;

namespace client.Infrastructure.Configuration;

public enum HermesAuthMode
{
    Dev,
    Firebase,
}

public sealed class HermesConfigurationException(string message) : Exception(message);

public sealed record HermesClientOptions(
    Uri ApiBaseUrl,
    HermesAuthMode AuthMode,
    string FirebaseApiKey,
    TimeSpan RequestTimeout)
{
    private const string DefaultApiUrl = "http://localhost:3000";
    private const string DefaultAuthMode = "dev";
    private const int DefaultTimeoutSeconds = 30;

    public static HermesClientOptions Load(Func<string, string?>? environment = null)
    {
        Func<string, string?> read = environment ?? Environment.GetEnvironmentVariable;
        string apiUrl = FirstValue(read("HERMES_API_URL"), Metadata("HermesApiUrl"), DefaultApiUrl);
        string authModeValue = FirstValue(
            read("HERMES_AUTH_MODE"),
            Metadata("HermesAuthMode"),
            DefaultAuthMode);
        string firebaseApiKey = FirstValue(
            read("HERMES_FIREBASE_API_KEY"),
            Metadata("HermesFirebaseApiKey"),
            string.Empty);
        int timeoutSeconds = ParseTimeout(read("HERMES_REQUEST_TIMEOUT_SECONDS"));

        if (!Uri.TryCreate(apiUrl, UriKind.Absolute, out Uri? apiBaseUrl) ||
            (apiBaseUrl.Scheme != Uri.UriSchemeHttp && apiBaseUrl.Scheme != Uri.UriSchemeHttps))
        {
            throw new HermesConfigurationException(
                "HERMES_API_URL phải là một địa chỉ http hoặc https hợp lệ.");
        }

        HermesAuthMode authMode = authModeValue.Trim().ToLowerInvariant() switch
        {
            "dev" => HermesAuthMode.Dev,
            "firebase" => HermesAuthMode.Firebase,
            _ => throw new HermesConfigurationException(
                "HERMES_AUTH_MODE chỉ nhận giá trị dev hoặc firebase."),
        };

        if (authMode == HermesAuthMode.Firebase && string.IsNullOrWhiteSpace(firebaseApiKey))
        {
            throw new HermesConfigurationException(
                "Cần cấu hình HERMES_FIREBASE_API_KEY khi dùng xác thực Firebase.");
        }

        return new HermesClientOptions(
            NormalizeBaseAddress(apiBaseUrl),
            authMode,
            firebaseApiKey.Trim(),
            TimeSpan.FromSeconds(timeoutSeconds));
    }

    private static Uri NormalizeBaseAddress(Uri baseAddress)
    {
        string text = baseAddress.AbsoluteUri;

        return text.EndsWith('/') ? baseAddress : new Uri($"{text}/");
    }

    private static string FirstValue(params string?[] values)
    {
        foreach (string? value in values)
        {
            if (!string.IsNullOrWhiteSpace(value))
            {
                return value.Trim();
            }
        }

        return string.Empty;
    }

    private static int ParseTimeout(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            return DefaultTimeoutSeconds;
        }

        if (!int.TryParse(raw, out int seconds) || seconds < 5 || seconds > 300)
        {
            throw new HermesConfigurationException(
                "HERMES_REQUEST_TIMEOUT_SECONDS phải nằm trong khoảng 5 đến 300 giây.");
        }

        return seconds;
    }

    private static string? Metadata(string key)
    {
        return typeof(HermesClientOptions).Assembly
            .GetCustomAttributes<AssemblyMetadataAttribute>()
            .FirstOrDefault(attribute => string.Equals(attribute.Key, key, StringComparison.Ordinal))
            ?.Value;
    }
}
