namespace client.Main.Media;

internal static class MediaOrigin
{
    internal const string Host = "hermes.media";

    internal static bool IsAllowed(string? uri) =>
        Uri.TryCreate(uri, UriKind.Absolute, out Uri? parsed) &&
        parsed.Scheme == Uri.UriSchemeHttps &&
        parsed.Host == Host &&
        parsed.IsDefaultPort &&
        parsed.UserInfo.Length == 0;
}
