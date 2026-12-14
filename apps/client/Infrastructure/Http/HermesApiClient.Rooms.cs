using client.Application.Contracts;

namespace client.Infrastructure.Http;

public sealed partial class HermesApiClient
{
    public Task<RoomsResponse> GetRoomsAsync(CancellationToken cancellationToken) =>
        SendAsync<RoomsResponse>(
            HttpMethod.Get,
            "api/v1/rooms",
            body: null,
            cancellationToken);

    public Task<RoomResponse> CreateRoomAsync(
        CreateRoomRequest request,
        CancellationToken cancellationToken) =>
        SendAsync<RoomResponse>(
            HttpMethod.Post,
            "api/v1/rooms",
            request,
            cancellationToken);

    public Task<RoomResponse> GetRoomAsync(string roomId, CancellationToken cancellationToken) =>
        SendAsync<RoomResponse>(
            HttpMethod.Get,
            $"api/v1/rooms/{Escape(roomId)}",
            body: null,
            cancellationToken);

    public Task<RoomResponse> JoinRoomAsync(string roomId, CancellationToken cancellationToken) =>
        SendAsync<RoomResponse>(
            HttpMethod.Post,
            $"api/v1/rooms/{Escape(roomId)}/join",
            body: null,
            cancellationToken);

    public Task<RoomResponse> LeaveRoomAsync(string roomId, CancellationToken cancellationToken) =>
        SendAsync<RoomResponse>(
            HttpMethod.Post,
            $"api/v1/rooms/{Escape(roomId)}/leave",
            body: null,
            cancellationToken);

    public Task<RoomResponse> EndRoomAsync(string roomId, CancellationToken cancellationToken) =>
        SendAsync<RoomResponse>(
            HttpMethod.Post,
            $"api/v1/rooms/{Escape(roomId)}/end",
            body: null,
            cancellationToken);

    public Task<SfuGrantResponse> IssueSfuTokenAsync(
        string roomId,
        CancellationToken cancellationToken) =>
        SendAsync<SfuGrantResponse>(
            HttpMethod.Post,
            $"api/v1/rooms/{Escape(roomId)}/sfu-token",
            body: null,
            cancellationToken);

    public Task<IceServersResponse> GetIceServersAsync(CancellationToken cancellationToken) =>
        SendAsync<IceServersResponse>(
            HttpMethod.Get,
            "api/v1/realtime/ice",
            body: null,
            cancellationToken);
}
