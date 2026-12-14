namespace client.Application.Contracts;

public sealed record IceServerDto(
    IReadOnlyList<string> Urls,
    string? Username,
    string? Credential);

public sealed record IceServersResponse(
    IReadOnlyList<IceServerDto> IceServers,
    int TtlSeconds,
    string ExpiresAt);
