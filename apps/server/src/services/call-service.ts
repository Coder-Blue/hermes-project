import * as v from "valibot";
import type { Clock } from "../domain/age-gate.js";
import type { DirectCallRecord } from "../domain/calls.js";
import type { IdempotencyStore } from "../lib/idempotency.js";
import { HttpError } from "../middleware/error.js";
import type { RealtimeHub } from "../realtime/hub.js";
import type { RoomRepository } from "../repositories/room-repository.js";
import type { SocialRepository } from "../repositories/social-repository.js";

const CachedCallSchema = v.object({
  id: v.string(),
  callerId: v.string(),
  calleeId: v.string(),
  state: v.picklist(["ringing", "accepted", "declined", "missed", "ended"]),
  createdAt: v.string(),
  answeredAt: v.nullable(v.string()),
  endedAt: v.nullable(v.string()),
});

export interface CallService {
  inviteCall(callerId: string, calleeId: string, idempotencyKey: string): Promise<DirectCallRecord>;
  acceptCall(userId: string, callId: string): Promise<DirectCallRecord>;
  declineCall(userId: string, callId: string): Promise<DirectCallRecord>;
  endCall(userId: string, callId: string): Promise<DirectCallRecord>;
}

export interface CallServiceDependencies {
  readonly rooms: RoomRepository;
  readonly social: SocialRepository;
  readonly hub: RealtimeHub;
  readonly idempotency: IdempotencyStore;
  readonly clock: Clock;
}

/**
 * Service handling 1:1 direct friend call invites, acceptance, decline, and hangup.
 */
export function createCallService(deps: CallServiceDependencies): CallService {
  return {
    async inviteCall(
      callerId: string,
      calleeId: string,
      idempotencyKey: string,
    ): Promise<DirectCallRecord> {
      if (callerId === calleeId) {
        throw new HttpError(400, "CANNOT_CALL_SELF", "Không thể tự gọi chính mình.");
      }

      const scopeKey = `call:${callerId}:${calleeId}:${idempotencyKey}`;
      const cached = await deps.idempotency.get(scopeKey);

      if (cached !== null) {
        return v.parse(CachedCallSchema, JSON.parse(cached));
      }

      const blocked = await deps.social.isBlockedEitherWay(callerId, calleeId);

      if (blocked) {
        throw new HttpError(403, "CALL_BLOCKED", "Không thể gọi do người dùng đã bị chặn.");
      }

      const areFriends = await deps.social.areFriends(callerId, calleeId);

      if (!areFriends) {
        throw new HttpError(403, "NOT_FRIENDS", "Chỉ bạn bè mới có thể gọi trực tiếp.");
      }

      const call: DirectCallRecord = {
        id: crypto.randomUUID(),
        callerId,
        calleeId,
        state: "ringing",
        createdAt: deps.clock.nowIso(),
        answeredAt: null,
        endedAt: null,
      };

      await deps.rooms.saveCall(call);

      deps.hub.sendToUser(calleeId, {
        version: 1,
        type: "call.invite",
        callId: call.id,
        callerId,
      });

      await deps.idempotency.set(scopeKey, JSON.stringify(call));

      return call;
    },

    async acceptCall(userId: string, callId: string): Promise<DirectCallRecord> {
      const call = await deps.rooms.findCallById(callId);

      if (call === null) {
        throw new HttpError(404, "CALL_NOT_FOUND", "Không tìm thấy cuộc gọi.");
      }

      if (call.calleeId !== userId) {
        throw new HttpError(403, "CALL_FORBIDDEN", "Bạn không có quyền nhận cuộc gọi này.");
      }

      if (call.state !== "ringing") {
        throw new HttpError(
          409,
          "CALL_INVALID_STATE",
          "Cuộc gọi không còn ở trạng thái đổ chuông.",
        );
      }

      const updated: DirectCallRecord = {
        ...call,
        state: "accepted",
        answeredAt: deps.clock.nowIso(),
      };

      await deps.rooms.saveCall(updated);

      deps.hub.sendToUser(call.callerId, {
        version: 1,
        type: "call.updated",
        callId: call.id,
        state: "accepted",
      });

      return updated;
    },

    async declineCall(userId: string, callId: string): Promise<DirectCallRecord> {
      const call = await deps.rooms.findCallById(callId);

      if (call === null) {
        throw new HttpError(404, "CALL_NOT_FOUND", "Không tìm thấy cuộc gọi.");
      }

      if (call.calleeId !== userId) {
        throw new HttpError(403, "CALL_FORBIDDEN", "Bạn không có quyền từ chối cuộc gọi này.");
      }

      if (call.state !== "ringing") {
        throw new HttpError(
          409,
          "CALL_INVALID_STATE",
          "Cuộc gọi không còn ở trạng thái đổ chuông.",
        );
      }

      const updated: DirectCallRecord = {
        ...call,
        state: "declined",
        endedAt: deps.clock.nowIso(),
      };

      await deps.rooms.saveCall(updated);

      deps.hub.sendToUser(call.callerId, {
        version: 1,
        type: "call.updated",
        callId: call.id,
        state: "declined",
      });

      return updated;
    },

    async endCall(userId: string, callId: string): Promise<DirectCallRecord> {
      const call = await deps.rooms.findCallById(callId);

      if (call === null) {
        throw new HttpError(404, "CALL_NOT_FOUND", "Không tìm thấy cuộc gọi.");
      }

      if (call.callerId !== userId && call.calleeId !== userId) {
        throw new HttpError(403, "CALL_FORBIDDEN", "Bạn không thuộc cuộc gọi này.");
      }

      if (call.state === "ended" || call.state === "declined") {
        return call;
      }

      const updated: DirectCallRecord = {
        ...call,
        state: "ended",
        endedAt: deps.clock.nowIso(),
      };

      await deps.rooms.saveCall(updated);

      const peerId = call.callerId === userId ? call.calleeId : call.callerId;

      deps.hub.sendToUser(peerId, {
        version: 1,
        type: "call.updated",
        callId: call.id,
        state: "ended",
      });

      return updated;
    },
  };
}
