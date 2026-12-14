using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using client.Application.Ports;

namespace client.Infrastructure.Auth;

internal sealed class DpapiSessionStorage : ISessionStorage
{
    private static readonly byte[] Entropy = Encoding.UTF8.GetBytes("Hermes.Session.v1");

    private readonly string filePath;

    public DpapiSessionStorage(string? filePath = null)
    {
        this.filePath = filePath ?? Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "Hermes",
            "session.dat");
    }

    public AuthCredential? Load()
    {
        try
        {
            if (!File.Exists(filePath))
            {
                return null;
            }

            byte[] encrypted = File.ReadAllBytes(filePath);
            byte[] plain = ProtectedData.Unprotect(encrypted, Entropy, DataProtectionScope.CurrentUser);
            StoredAuthCredential? stored = JsonSerializer.Deserialize(
                plain,
                SessionStorageJsonContext.Default.StoredAuthCredential);

            if (stored is null ||
                string.IsNullOrWhiteSpace(stored.IdToken) ||
                string.IsNullOrWhiteSpace(stored.RefreshToken) ||
                string.IsNullOrWhiteSpace(stored.UserId))
            {
                return null;
            }

            return new AuthCredential(
                stored.IdToken,
                stored.RefreshToken,
                stored.ExpiresAt,
                stored.UserId,
                stored.Email);
        }
        catch (Exception error) when (
            error is IOException
                or UnauthorizedAccessException
                or CryptographicException
                or JsonException
                or NotSupportedException)
        {
            Clear();

            return null;
        }
    }

    public void Save(AuthCredential credential)
    {
        try
        {
            string? directory = Path.GetDirectoryName(filePath);

            if (!string.IsNullOrWhiteSpace(directory))
            {
                Directory.CreateDirectory(directory);
            }

            byte[] plain = JsonSerializer.SerializeToUtf8Bytes(
                new StoredAuthCredential(
                    credential.IdToken,
                    credential.RefreshToken,
                    credential.ExpiresAt,
                    credential.UserId,
                    credential.Email),
                SessionStorageJsonContext.Default.StoredAuthCredential);
            byte[] encrypted = ProtectedData.Protect(
                plain,
                Entropy,
                DataProtectionScope.CurrentUser);
            string temporaryPath = $"{filePath}.tmp";

            File.WriteAllBytes(temporaryPath, encrypted);
            File.Move(temporaryPath, filePath, overwrite: true);
        }
        catch (Exception error) when (
            error is IOException
                or UnauthorizedAccessException
                or CryptographicException
                or NotSupportedException)
        {
            // A failed save must not prevent the current session from working.
        }
    }

    public void Clear()
    {
        try
        {
            if (File.Exists(filePath))
            {
                File.Delete(filePath);
            }
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException)
        {
            // A stale file is retried on the next sign-in.
        }
    }
}
