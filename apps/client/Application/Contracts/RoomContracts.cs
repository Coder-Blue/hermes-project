namespace client.Application.Contracts;

public sealed record RoomParticipantDto(
    string UserId,
    string? DisplayName,
    string? AvatarUrl,
    string Role,
    string JoinedAt);

public sealed record RoomDetailsDto(
    string Id,
    string? OwnerId,
    string? Title,
    string State,
    int MaxParticipants,
    int ParticipantCount,
    IReadOnlyList<RoomParticipantDto> Participants,
    string CreatedAt,
    string? EndedAt);

public sealed record RoomResponse(RoomDetailsDto Room);

public sealed record RoomsResponse(IReadOnlyList<RoomDetailsDto> Rooms);

public sealed record CreateRoomRequest(string? Title, int? MaxParticipants);

public sealed record SfuTokenGrantDto(
    string? ServerUrl,
    string Token,
    string ExpiresAt,
    int TtlSeconds,
    string Provider,
    bool Verifiable);

public sealed record SfuGrantResponse(SfuTokenGrantDto Grant);
