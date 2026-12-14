using System.Text.Json.Serialization;
using client.Application.Contracts;

namespace client.Infrastructure.Http;

[JsonSourceGenerationOptions(
    PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase,
    DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull)]
[JsonSerializable(typeof(ErrorEnvelope))]
[JsonSerializable(typeof(AuthSessionResponse))]
[JsonSerializable(typeof(VerifyAgeRequest))]
[JsonSerializable(typeof(ProfileResponse))]
[JsonSerializable(typeof(PatchProfileRequest))]
[JsonSerializable(typeof(FriendsResponse))]
[JsonSerializable(typeof(PresenceResponse))]
[JsonSerializable(typeof(RemovedResponse))]
[JsonSerializable(typeof(BlocksResponse))]
[JsonSerializable(typeof(BlockUserRequest))]
[JsonSerializable(typeof(BlockResponse))]
[JsonSerializable(typeof(UnblockedResponse))]
[JsonSerializable(typeof(ReportsResponse))]
[JsonSerializable(typeof(CreateReportRequest))]
[JsonSerializable(typeof(ReportResponse))]
[JsonSerializable(typeof(ConversationsResponse))]
[JsonSerializable(typeof(MessagesResponse))]
[JsonSerializable(typeof(MessageResponse))]
[JsonSerializable(typeof(SendMessageRequest))]
[JsonSerializable(typeof(MessageIdsRequest))]
[JsonSerializable(typeof(JoinQueueRequest))]
[JsonSerializable(typeof(QueueOutcome))]
[JsonSerializable(typeof(SparkStatusResponse))]
[JsonSerializable(typeof(SparkSessionResponse))]
[JsonSerializable(typeof(DecisionRequest))]
[JsonSerializable(typeof(DecisionResponse))]
[JsonSerializable(typeof(LeftQueueResponse))]
[JsonSerializable(typeof(RoomsResponse))]
[JsonSerializable(typeof(RoomResponse))]
[JsonSerializable(typeof(CreateRoomRequest))]
[JsonSerializable(typeof(SfuGrantResponse))]
[JsonSerializable(typeof(IceServersResponse))]
[JsonSerializable(typeof(CallResponse))]
[JsonSerializable(typeof(InviteCallRequest))]
internal sealed partial class HermesJsonContext : JsonSerializerContext
{
}
