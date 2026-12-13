using System.Net;
using System.Text;
using System.Text.Json;
using client.Application.Ports;
using client.Infrastructure.Http;

namespace client.Infrastructure.Auth;

public sealed class FirebaseAuthGateway(
    IHttpClientFactory httpClientFactory,
    string apiKey,
    TimeProvider? timeProvider = null) : IAuthGateway
{
    private readonly TimeProvider clock = timeProvider ?? TimeProvider.System;

    public Task<AuthCredential> SignInAsync(
        string email,
        string password,
        CancellationToken cancellationToken) =>
        SendAuthAsync("accounts:signInWithPassword", email, password, cancellationToken);

    public Task<AuthCredential> SignUpAsync(
        string email,
        string password,
        CancellationToken cancellationToken) =>
        SendAuthAsync("accounts:signUp", email, password, cancellationToken);

    public async Task<AuthCredential> RefreshAsync(
        string refreshToken,
        CancellationToken cancellationToken)
    {
        using var request = new HttpRequestMessage(
            HttpMethod.Post,
            $"https://securetoken.googleapis.com/v1/token?key={Uri.EscapeDataString(apiKey)}")
        {
            Content = new FormUrlEncodedContent(
            [
                new KeyValuePair<string, string>("grant_type", "refresh_token"),
                new KeyValuePair<string, string>("refresh_token", refreshToken),
            ]),
        };

        using HttpResponseMessage response = await httpClientFactory
            .CreateClient(HermesHttpClientNames.Auth)
            .SendAsync(request, cancellationToken);

        string payload = await response.Content.ReadAsStringAsync(cancellationToken);

        if (!response.IsSuccessStatusCode)
        {
            throw FirebaseErrors.ToException(response.StatusCode, payload);
        }

        FirebaseRefreshResponse? parsed = JsonSerializer.Deserialize<FirebaseRefreshResponse>(
            payload,
            FirebaseAuthJsonContext.Default.Options);

        if (parsed is null)
        {
            throw FirebaseErrors.InvalidResponse();
        }

        return new AuthCredential(
            parsed.IdToken,
            parsed.RefreshToken,
            clock.GetUtcNow().AddSeconds(ParseSeconds(parsed.ExpiresIn)),
            parsed.UserId,
            null);
    }

    public async Task SendPasswordResetAsync(string email, CancellationToken cancellationToken)
    {
        using var request = new HttpRequestMessage(
            HttpMethod.Post,
            $"https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key={Uri.EscapeDataString(apiKey)}")
        {
            Content = new StringContent(
                JsonSerializer.Serialize(
                    new FirebaseResetRequest("PASSWORD_RESET", email),
                    FirebaseAuthJsonContext.Default.FirebaseResetRequest),
                Encoding.UTF8,
                "application/json"),
        };

        using HttpResponseMessage response = await httpClientFactory
            .CreateClient(HermesHttpClientNames.Auth)
            .SendAsync(request, cancellationToken);

        string payload = await response.Content.ReadAsStringAsync(cancellationToken);

        if (!response.IsSuccessStatusCode)
        {
            throw FirebaseErrors.ToException(response.StatusCode, payload);
        }
    }

    private async Task<AuthCredential> SendAuthAsync(
        string endpoint,
        string email,
        string password,
        CancellationToken cancellationToken)
    {
        using var request = new HttpRequestMessage(
            HttpMethod.Post,
            $"https://identitytoolkit.googleapis.com/v1/{endpoint}?key={Uri.EscapeDataString(apiKey)}")
        {
            Content = new StringContent(
                JsonSerializer.Serialize(
                    new FirebaseAuthRequest(email, password, true),
                    FirebaseAuthJsonContext.Default.FirebaseAuthRequest),
                Encoding.UTF8,
                "application/json"),
        };

        using HttpResponseMessage response = await httpClientFactory
            .CreateClient(HermesHttpClientNames.Auth)
            .SendAsync(request, cancellationToken);

        string payload = await response.Content.ReadAsStringAsync(cancellationToken);

        if (!response.IsSuccessStatusCode)
        {
            throw FirebaseErrors.ToException(response.StatusCode, payload);
        }

        FirebaseAuthResponse? parsed = JsonSerializer.Deserialize<FirebaseAuthResponse>(
            payload,
            FirebaseAuthJsonContext.Default.Options);

        if (parsed is null)
        {
            throw FirebaseErrors.InvalidResponse();
        }

        return new AuthCredential(
            parsed.IdToken,
            parsed.RefreshToken,
            clock.GetUtcNow().AddSeconds(ParseSeconds(parsed.ExpiresIn)),
            parsed.LocalId,
            parsed.Email);
    }

    private static int ParseSeconds(string raw) =>
        int.TryParse(raw, out int seconds) && seconds > 0 ? seconds : 3600;
}

internal static class FirebaseErrors
{
    public static HermesApiException ToException(HttpStatusCode statusCode, string payload) =>
        new("AUTH_FAILED", MessageFor(payload), (int)statusCode, null);

    public static HermesApiException InvalidResponse() =>
        new("INVALID_RESPONSE", "Dịch vụ xác thực trả về dữ liệu không hợp lệ.", 502, null);

    private static string MessageFor(string payload)
    {
        string? code = ReadCode(payload);

        return code switch
        {
            "EMAIL_NOT_FOUND" or "INVALID_PASSWORD" or "INVALID_LOGIN_CREDENTIALS" =>
                "Email hoặc mật khẩu không đúng.",
            "INVALID_EMAIL" => "Địa chỉ email không hợp lệ.",
            "EMAIL_EXISTS" => "Email này đã được sử dụng cho một tài khoản khác.",
            "WEAK_PASSWORD" => "Mật khẩu quá yếu. Vui lòng chọn mật khẩu dài hơn.",
            "USER_DISABLED" => "Tài khoản này đã bị tạm khóa.",
            "TOO_MANY_ATTEMPTS_TRY_LATER" =>
                "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau ít phút.",
            "MISSING_PASSWORD" => "Vui lòng nhập mật khẩu.",
            _ => "Không thể xác thực tài khoản. Vui lòng thử lại.",
        };
    }

    private static string? ReadCode(string payload)
    {
        try
        {
            FirebaseErrorEnvelope? parsed = JsonSerializer.Deserialize<FirebaseErrorEnvelope>(
                payload,
                FirebaseAuthJsonContext.Default.Options);
            string? message = parsed?.Error?.Message;

            return message?.Split(':', 2)[0];
        }
        catch (JsonException)
        {
            return null;
        }
    }
}
