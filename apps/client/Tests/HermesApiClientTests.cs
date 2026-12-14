using System.Net;
using client.Application.Contracts;
using client.Infrastructure.Http;
using client.Tests.Helpers;
using Xunit;

namespace client.Tests;

public sealed class HermesApiClientTests
{
    private static (HermesApiClient Api, StubHttpMessageHandler Handler, StubTokenSource Tokens) Create(
        Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> handler)
    {
        var stub = new StubHttpMessageHandler(handler);
        var http = new HttpClient(stub) { BaseAddress = new Uri("http://localhost:3000/") };
        var tokens = new StubTokenSource();
        var api = new HermesApiClient(new StubHttpClientFactory(http), tokens);

        return (api, stub, tokens);
    }

    [Fact]
    public async Task GetSessionSendsBearerTokenAndParsesTheUser()
    {
        var (api, handler, _) = Create(
            (_, _) => Task.FromResult(
                StubHttpMessageHandler.Json(
                    HttpStatusCode.OK,
                    """
                    {
                      "user": {
                        "id": "u-1",
                        "email": "minh@example.com",
                        "phoneNumber": null,
                        "signInProvider": "password",
                        "displayName": "Minh Anh",
                        "isAgeVerified": true,
                        "isSuspended": false,
                        "createdAt": "2026-01-01T00:00:00.000Z",
                        "updatedAt": "2026-01-01T00:00:00.000Z"
                      },
                      "needsAgeVerification": false
                    }
                    """)));

        AuthSessionResponse response = await api.GetSessionAsync(CancellationToken.None);

        Assert.Equal("u-1", response.User.Id);
        Assert.Equal("Minh Anh", response.User.DisplayName);
        Assert.False(response.NeedsAgeVerification);
        Assert.Equal("http://localhost:3000/api/v1/auth/session", handler.Requests[0].RequestUri?.ToString());
        Assert.Equal("Bearer", handler.Requests[0].Headers.Authorization?.Scheme);
        Assert.Equal("test-token", handler.Requests[0].Headers.Authorization?.Parameter);
    }

    [Fact]
    public async Task SendMessageAddsAnIdempotencyKey()
    {
        var (api, handler, _) = Create(
            (_, _) => Task.FromResult(
                StubHttpMessageHandler.Json(
                    HttpStatusCode.Created,
                    """
                    {
                      "message": {
                        "id": "m-1",
                        "conversationId": "conv_u1:u2",
                        "senderId": "u-1",
                        "body": "Chao ban",
                        "sentAt": "2026-01-01T00:00:00.000Z",
                        "deliveredAt": null,
                        "readAt": null
                      }
                    }
                    """)));

        MessageResponse response = await api.SendMessageAsync(
            "conv_u1:u2",
            new SendMessageRequest("Chao ban"),
            CancellationToken.None);

        Assert.Equal("m-1", response.Message.Id);
        Assert.True(handler.Requests[0].Headers.TryGetValues("Idempotency-Key", out var values));
        Assert.Matches("^[0-9a-f]{32}$", Assert.Single(values!));
        Assert.Contains("\"body\":\"Chao ban\"", handler.RequestBodies[0], StringComparison.Ordinal);
    }

    [Fact]
    public async Task MapsAStructuredServerErrorToAnApiException()
    {
        var (api, _, _) = Create(
            (_, _) => Task.FromResult(
                StubHttpMessageHandler.Json(
                    HttpStatusCode.Forbidden,
                    """
                    {
                      "error": {
                        "code": "PAIR_BLOCKED",
                        "message": "Khong the tro chuyen.",
                        "requestId": "req-1"
                      }
                    }
                    """)));

        HermesApiException exception = await Assert.ThrowsAsync<HermesApiException>(
            () => api.GetConversationsAsync(CancellationToken.None));

        Assert.Equal("PAIR_BLOCKED", exception.Code);
        Assert.Equal(403, exception.StatusCode);
        Assert.Equal("req-1", exception.RequestId);
        Assert.Equal("Khong the tro chuyen.", exception.Message);
    }

    [Fact]
    public async Task BuildsMessagePageQueryAndEscapesTheCursor()
    {
        var (api, handler, _) = Create(
            (_, _) => Task.FromResult(
                StubHttpMessageHandler.Json(
                    HttpStatusCode.OK,
                    """{ "messages": [], "nextCursor": null }""")));

        await api.GetMessagesAsync("conv_u1:u2", "abc+/=", 25, CancellationToken.None);

        Assert.Equal(
            "http://localhost:3000/api/v1/conversations/conv_u1%3Au2/messages?cursor=abc%2B%2F%3D&limit=25",
            handler.Requests[0].RequestUri?.ToString());
    }

    [Fact]
    public async Task PatchProfileOmitsNullFieldsAndUsesCamelCase()
    {
        var (api, handler, _) = Create(
            (_, _) => Task.FromResult(
                StubHttpMessageHandler.Json(
                    HttpStatusCode.OK,
                    """{ "profile": { "userId": "u-1", "bio": null, "avatarUrl": null, "gender": null, "languages": [], "interests": [], "smoking": null, "dateMode": { "enabled": true, "matchableFields": ["interests"], "preferences": { "ageRange": null, "genders": [], "languages": [], "interests": [], "smoking": null } }, "createdAt": "2026-01-01T00:00:00.000Z", "updatedAt": "2026-01-01T00:00:00.000Z" } }""")));

        await api.PatchProfileAsync(
            new PatchProfileRequest(
                Bio: null,
                AvatarUrl: null,
                Gender: null,
                Languages: null,
                Interests: null,
                Smoking: null,
                DateMode: new DateModePatch(
                    Enabled: true,
                    MatchableFields: ["interests"],
                    Preferences: null)),
            CancellationToken.None);

        string body = Assert.IsType<string>(handler.RequestBodies[0]);
        Assert.Contains("\"dateMode\":{\"enabled\":true,\"matchableFields\":[\"interests\"]}", body, StringComparison.Ordinal);
        Assert.DoesNotContain("\"bio\"", body, StringComparison.Ordinal);
        Assert.Equal("PATCH", handler.Requests[0].Method.Method);
    }

    [Fact]
    public async Task EndSparkSendsTheRequiredJsonContentType()
    {
        var (api, handler, _) = Create(
            (_, _) => Task.FromResult(
                StubHttpMessageHandler.Json(
                    HttpStatusCode.OK,
                    """
                    {
                      "session": {
                        "id": "spark-1",
                        "userA": "u-1",
                        "userB": "u-2",
                        "dateMode": false,
                        "state": "ended",
                        "createdAt": "2026-01-01T00:00:00.000Z",
                        "endedAt": "2026-01-01T00:01:00.000Z"
                      }
                    }
                    """)));

        await api.EndSparkAsync("spark-1", CancellationToken.None);

        Assert.Equal(
            "application/json",
            handler.Requests[0].Content?.Headers.ContentType?.MediaType);
        Assert.Equal("{}", handler.RequestBodies[0]);
    }

    [Fact]
    public async Task GetIceServersParsesShortLivedTurnCredentials()
    {
        var (api, handler, _) = Create(
            (_, _) => Task.FromResult(
                StubHttpMessageHandler.Json(
                    HttpStatusCode.OK,
                    """
                    {
                      "iceServers": [
                        { "urls": ["stun:stun.example.com:3478"] },
                        {
                          "urls": ["turn:turn.example.com:3478?transport=udp"],
                          "username": "1767225600:u-1",
                          "credential": "signed"
                        }
                      ],
                      "ttlSeconds": 300,
                      "expiresAt": "2026-01-01T00:05:00.000Z"
                    }
                    """)));

        IceServersResponse response = await api.GetIceServersAsync(CancellationToken.None);

        Assert.Equal(300, response.TtlSeconds);
        Assert.Equal("1767225600:u-1", response.IceServers[1].Username);
        Assert.Equal("signed", response.IceServers[1].Credential);
        Assert.Equal("http://localhost:3000/api/v1/realtime/ice", handler.Requests[0].RequestUri?.ToString());
        Assert.Equal("Bearer", handler.Requests[0].Headers.Authorization?.Scheme);
    }
}
