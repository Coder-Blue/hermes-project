using System.Text.Json.Serialization;

namespace client.Infrastructure.Auth;

internal sealed record StoredAuthCredential(
    string IdToken,
    string RefreshToken,
    DateTimeOffset ExpiresAt,
    string UserId,
    string? Email);

[JsonSerializable(typeof(StoredAuthCredential))]
internal sealed partial class SessionStorageJsonContext : JsonSerializerContext;
