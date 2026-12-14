using client.Application.Contracts;

namespace client.Application.Ports;

public interface IHermesApi
{
    Task<AuthSessionResponse> GetSessionAsync(CancellationToken cancellationToken);

    Task<AuthSessionResponse> VerifyAgeAsync(
        VerifyAgeRequest request,
        CancellationToken cancellationToken);

    Task<ProfileResponse> GetProfileAsync(CancellationToken cancellationToken);

    Task<ProfileResponse> PatchProfileAsync(
        PatchProfileRequest request,
        CancellationToken cancellationToken);

    Task<FriendsResponse> GetFriendsAsync(CancellationToken cancellationToken);

    Task<PresenceResponse> GetFriendsPresenceAsync(CancellationToken cancellationToken);

    Task<RemovedResponse> RemoveFriendAsync(string friendId, CancellationToken cancellationToken);

    Task<BlocksResponse> GetBlocksAsync(CancellationToken cancellationToken);

    Task<BlockResponse> BlockUserAsync(BlockUserRequest request, CancellationToken cancellationToken);

    Task<UnblockedResponse> UnblockUserAsync(string userId, CancellationToken cancellationToken);

    Task<ReportsResponse> GetMyReportsAsync(CancellationToken cancellationToken);

    Task<ReportResponse> CreateReportAsync(
        CreateReportRequest request,
        CancellationToken cancellationToken);

    Task<ConversationsResponse> GetConversationsAsync(CancellationToken cancellationToken);

    Task<MessagesResponse> GetMessagesAsync(
        string conversationId,
        string? cursor,
        int? limit,
        CancellationToken cancellationToken);

    Task<MessageResponse> SendMessageAsync(
        string conversationId,
        SendMessageRequest request,
        CancellationToken cancellationToken);

    Task<MessagesResponse> MarkDeliveredAsync(
        string conversationId,
        MessageIdsRequest request,
        CancellationToken cancellationToken);

    Task<MessagesResponse> MarkReadAsync(
        string conversationId,
        MessageIdsRequest request,
        CancellationToken cancellationToken);

    Task<QueueOutcome> JoinQueueAsync(
        JoinQueueRequest request,
        CancellationToken cancellationToken);

    Task<LeftQueueResponse> LeaveQueueAsync(CancellationToken cancellationToken);

    Task<SparkStatusResponse> GetSparkStatusAsync(CancellationToken cancellationToken);

    Task<SparkSessionResponse> EndSparkAsync(string sessionId, CancellationToken cancellationToken);

    Task<SparkSessionResponse> SkipSparkAsync(string sessionId, CancellationToken cancellationToken);

    Task<DecisionResponse> SubmitDecisionAsync(
        string sessionId,
        DecisionRequest request,
        CancellationToken cancellationToken);

    Task<RoomsResponse> GetRoomsAsync(CancellationToken cancellationToken);

    Task<RoomResponse> CreateRoomAsync(CreateRoomRequest request, CancellationToken cancellationToken);

    Task<RoomResponse> GetRoomAsync(string roomId, CancellationToken cancellationToken);

    Task<RoomResponse> JoinRoomAsync(string roomId, CancellationToken cancellationToken);

    Task<RoomResponse> LeaveRoomAsync(string roomId, CancellationToken cancellationToken);

    Task<RoomResponse> EndRoomAsync(string roomId, CancellationToken cancellationToken);

    Task<SfuGrantResponse> IssueSfuTokenAsync(string roomId, CancellationToken cancellationToken);

    Task<IceServersResponse> GetIceServersAsync(CancellationToken cancellationToken);

    Task<CallResponse> GetActiveCallAsync(CancellationToken cancellationToken);

    Task<CallResponse> InviteCallAsync(InviteCallRequest request, CancellationToken cancellationToken);

    Task<CallResponse> GetCallAsync(string callId, CancellationToken cancellationToken);

    Task<CallResponse> AcceptCallAsync(string callId, CancellationToken cancellationToken);

    Task<CallResponse> DeclineCallAsync(string callId, CancellationToken cancellationToken);

    Task<CallResponse> EndCallAsync(string callId, CancellationToken cancellationToken);
}
