using System.Text.Json.Serialization;

namespace client.Infrastructure.Auth;

internal sealed record FirebaseAuthRequest(string Email, string Password, bool ReturnSecureToken);

internal sealed record FirebaseResetRequest(string RequestType, string Email);

internal sealed record FirebaseAuthResponse(
    string IdToken,
    string RefreshToken,
    string ExpiresIn,
    string LocalId,
    string? Email);

internal sealed record FirebaseRefreshResponse(
    [property: JsonPropertyName("id_token")] string IdToken,
    [property: JsonPropertyName("refresh_token")] string RefreshToken,
    [property: JsonPropertyName("expires_in")] string ExpiresIn,
    [property: JsonPropertyName("user_id")] string UserId);

internal sealed record FirebaseErrorDetail(string? Message);

internal sealed record FirebaseErrorEnvelope(FirebaseErrorDetail? Error);

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(FirebaseAuthRequest))]
[JsonSerializable(typeof(FirebaseResetRequest))]
[JsonSerializable(typeof(FirebaseAuthResponse))]
[JsonSerializable(typeof(FirebaseRefreshResponse))]
[JsonSerializable(typeof(FirebaseErrorEnvelope))]
internal sealed partial class FirebaseAuthJsonContext : JsonSerializerContext
{
}
