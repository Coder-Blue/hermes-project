import {
  AccessToken,
  RoomConfiguration,
  RoomServiceClient,
  ServerError,
  TokenVerifier,
  TrackSource,
} from "livekit-server-sdk";
import * as v from "valibot";
import { MAX_ROOM_PARTICIPANTS, MIN_ROOM_PARTICIPANTS } from "../domain/room.js";
import { appError, isAppError } from "../lib/app-error.js";
import {
  LiveKitIdentifierSchema,
  LiveKitTokenRequestSchema,
} from "../schemas/livekit-token.schema.js";
import type { LiveKitConfig, LiveKitController, LiveKitRoomService } from "../types/livekit.js";

async function withLiveKitBoundary<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (isAppError(error)) {
      throw error;
    }

    throw appError(
      503,
      "LIVEKIT_UNAVAILABLE",
      "Dịch vụ cuộc gọi tạm thời không khả dụng. Vui lòng thử lại.",
    );
  }
}

async function removeIfPresent(operation: () => Promise<void>): Promise<void> {
  try {
    await operation();
  } catch (error) {
    if (error instanceof ServerError && error.code === "not_found") {
      return;
    }

    throw error;
  }
}

export function createLiveKitController(
  config: LiveKitConfig,
  roomService?: LiveKitRoomService,
): LiveKitController {
  const service =
    roomService ??
    new RoomServiceClient(config.url.replace(/^wss:/, "https:"), config.apiKey, config.apiSecret, {
      requestTimeout: 10,
    });

  const verifier = new TokenVerifier(config.apiKey, config.apiSecret);

  return {
    provider: "livekit",
    verifiable: true,

    async issueRoomToken(input) {
      const parsed = v.safeParse(LiveKitTokenRequestSchema, input);

      if (!parsed.success) {
        throw appError(400, "INVALID_SFU_REQUEST", "Yêu cầu tham gia cuộc gọi không hợp lệ.");
      }

      const request = parsed.output;
      const ttlSeconds = Math.min(300, Math.max(30, Math.trunc(request.ttlSeconds ?? 300)));

      return withLiveKitBoundary(async () => {
        const token = new AccessToken(config.apiKey, config.apiSecret, {
          identity: request.userId,
          ttl: ttlSeconds,
        });

        token.addGrant({
          room: request.roomId,
          roomJoin: true,
          canPublish: true,
          canSubscribe: true,
          canPublishSources: [TrackSource.CAMERA, TrackSource.MICROPHONE],
          canPublishData: false,
          canUpdateOwnMetadata: false,
          roomCreate: false,
          roomList: false,
          roomRecord: false,
          roomAdmin: false,
          ingressAdmin: false,
          hidden: false,
          recorder: false,
          agent: false,
          canSubscribeMetrics: false,
          canManageAgentSession: false,
        });

        token.roomConfig = new RoomConfiguration({
          name: request.roomId,
          maxParticipants: MAX_ROOM_PARTICIPANTS,
        });

        const signed = await token.toJwt();
        const claims = await verifier.verify(signed);

        const room = await service.createRoom({
          name: request.roomId,
          maxParticipants: MAX_ROOM_PARTICIPANTS,
        });

        if (
          room.name !== request.roomId ||
          !Number.isInteger(room.maxParticipants) ||
          room.maxParticipants < MIN_ROOM_PARTICIPANTS ||
          room.maxParticipants > MAX_ROOM_PARTICIPANTS
        ) {
          throw appError(
            503,
            "LIVEKIT_UNAVAILABLE",
            "Không thể bảo đảm giới hạn thành viên phòng gọi.",
          );
        }

        if (claims.exp === undefined || claims.exp * 1000 <= Date.now()) {
          throw appError(
            503,
            "LIVEKIT_UNAVAILABLE",
            "Không thể xác minh thời hạn tham gia cuộc gọi.",
          );
        }

        return {
          token: signed,
          expiresAt: new Date(claims.exp * 1000).toISOString(),
          ttlSeconds,
          provider: "livekit",
          verifiable: true,
          serverUrl: config.url,
        };
      });
    },

    async handleDomainEvent(event) {
      if (event.type !== "room.participant.left" && event.type !== "room.ended") {
        return;
      }

      const roomId = v.safeParse(LiveKitIdentifierSchema, event.roomId);

      if (!roomId.success) {
        throw appError(400, "INVALID_SFU_REQUEST", "Mã phòng gọi không hợp lệ.");
      }

      return withLiveKitBoundary(async () => {
        // Cloud's default cutoff has a grace window; reject even freshly refreshed cached tokens.
        const revokeTokenTs = BigInt(Math.floor(Date.now() / 1000) + 30);

        if (event.type === "room.ended") {
          const uniqueRecipients = [...new Set(event.recipientIds)];

          for (const recipientId of uniqueRecipients) {
            const parsedRecipient = v.safeParse(LiveKitIdentifierSchema, recipientId);

            if (!parsedRecipient.success) {
              throw appError(400, "INVALID_SFU_REQUEST", "Mã thành viên cuộc gọi không hợp lệ.");
            }

            await removeIfPresent(() =>
              service.removeParticipant(roomId.output, parsedRecipient.output, {
                revokeTokenTs,
              }),
            );
          }

          await removeIfPresent(() => service.deleteRoom(roomId.output));

          return;
        }

        const userId = v.safeParse(LiveKitIdentifierSchema, event.userId);

        if (!userId.success) {
          throw appError(400, "INVALID_SFU_REQUEST", "Mã thành viên cuộc gọi không hợp lệ.");
        }

        await removeIfPresent(() =>
          service.removeParticipant(roomId.output, userId.output, { revokeTokenTs }),
        );
      });
    },
  };
}
