import * as v from "valibot";
import type { Clock } from "../domain/age-gate.js";
import { getSparkPartnerId } from "../domain/spark-state.js";
import type { QueueRepository } from "../repositories/queue-repository.js";
import type { RoomRepository } from "../repositories/room-repository.js";
import type { SparkRepository } from "../repositories/spark-repository.js";
import { InboundFrameSchema, type OutboundFrame } from "./frames.js";

export interface SocketSink {
  send(payload: string): void;
}

export interface RealtimeHub {
  register(userId: string, sink: SocketSink): Promise<void>;
  unregister(userId: string, sink: SocketSink): Promise<void>;
  sendToUser(userId: string, frame: OutboundFrame): void;
  sendToUsers(userIds: readonly string[], frame: OutboundFrame): void;
  handleInboundMessage(userId: string, rawPayload: string): Promise<void>;
  connectedUserCount(): number;
}

export interface RealtimeHubDependencies {
  readonly sparks: SparkRepository;
  readonly rooms: RoomRepository;
  readonly queue: QueueRepository;
  readonly clock: Clock;
}

/**
 * Manages active WebSocket connections, presence, and authorized signaling relay.
 */
export function createRealtimeHub(deps: RealtimeHubDependencies): RealtimeHub {
  const socketsByUser = new Map<string, Set<SocketSink>>();

  function sendToUser(userId: string, frame: OutboundFrame): void {
    const sinks = socketsByUser.get(userId);

    if (sinks === undefined || sinks.size === 0) {
      return;
    }

    const encoded = JSON.stringify(frame);

    for (const sink of sinks) {
      sink.send(encoded);
    }
  }

  function sendToUsers(userIds: readonly string[], frame: OutboundFrame): void {
    for (const userId of userIds) {
      sendToUser(userId, frame);
    }
  }

  async function resolvePeerForSession(
    senderId: string,
    sessionType: "spark" | "call",
    sessionId: string,
  ): Promise<string | null> {
    if (sessionType === "spark") {
      const spark = await deps.sparks.findById(sessionId);

      if (spark === null || (spark.state !== "matched" && spark.state !== "active")) {
        return null;
      }

      return getSparkPartnerId(spark, senderId);
    }

    const call = await deps.rooms.findCallById(sessionId);

    if (call === null || (call.state !== "ringing" && call.state !== "accepted")) {
      return null;
    }

    if (call.callerId === senderId) {
      return call.calleeId;
    }

    if (call.calleeId === senderId) {
      return call.callerId;
    }

    return null;
  }

  return {
    async register(userId: string, sink: SocketSink): Promise<void> {
      const existing = socketsByUser.get(userId) ?? new Set<SocketSink>();

      existing.add(sink);
      socketsByUser.set(userId, existing);

      await deps.queue.setPresence({
        userId,
        online: true,
        lastSeenAt: deps.clock.nowIso(),
      });
    },

    async unregister(userId: string, sink: SocketSink): Promise<void> {
      const existing = socketsByUser.get(userId);

      if (existing !== undefined) {
        existing.delete(sink);

        if (existing.size === 0) {
          socketsByUser.delete(userId);
          await deps.queue.setPresence({
            userId,
            online: false,
            lastSeenAt: deps.clock.nowIso(),
          });
        }
      }
    },

    sendToUser,
    sendToUsers,

    async handleInboundMessage(userId: string, rawPayload: string): Promise<void> {
      let decoded: unknown;

      try {
        decoded = JSON.parse(rawPayload);
      } catch {
        sendToUser(userId, {
          version: 1,
          type: "error",
          code: "INVALID_FRAME_JSON",
          message: "Khung dữ liệu WebSocket không hợp lệ.",
        });

        return;
      }

      const parsed = v.safeParse(InboundFrameSchema, decoded);

      if (!parsed.success) {
        sendToUser(userId, {
          version: 1,
          type: "error",
          code: "INVALID_FRAME_SCHEMA",
          message: "Khung dữ liệu WebSocket không đúng định dạng.",
        });

        return;
      }

      const frame = parsed.output;

      switch (frame.type) {
        case "presence.heartbeat": {
          await deps.queue.setPresence({
            userId,
            online: true,
            lastSeenAt: deps.clock.nowIso(),
          });

          return;
        }

        case "webrtc.offer": {
          const peerId = await resolvePeerForSession(userId, frame.sessionType, frame.sessionId);

          if (peerId === null) {
            sendToUser(userId, {
              version: 1,
              type: "error",
              code: "SESSION_FORBIDDEN",
              message: "Bạn không có quyền gửi tín hiệu trong phiên này.",
            });

            return;
          }

          sendToUser(peerId, {
            version: 1,
            type: "webrtc.offer",
            sessionType: frame.sessionType,
            sessionId: frame.sessionId,
            fromUserId: userId,
            sdp: frame.sdp,
          });

          return;
        }

        case "webrtc.answer": {
          const peerId = await resolvePeerForSession(userId, frame.sessionType, frame.sessionId);

          if (peerId === null) {
            sendToUser(userId, {
              version: 1,
              type: "error",
              code: "SESSION_FORBIDDEN",
              message: "Bạn không có quyền gửi tín hiệu trong phiên này.",
            });

            return;
          }

          sendToUser(peerId, {
            version: 1,
            type: "webrtc.answer",
            sessionType: frame.sessionType,
            sessionId: frame.sessionId,
            fromUserId: userId,
            sdp: frame.sdp,
          });

          return;
        }

        case "webrtc.ice_candidate": {
          const peerId = await resolvePeerForSession(userId, frame.sessionType, frame.sessionId);

          if (peerId === null) {
            sendToUser(userId, {
              version: 1,
              type: "error",
              code: "SESSION_FORBIDDEN",
              message: "Bạn không có quyền gửi tín hiệu trong phiên này.",
            });

            return;
          }

          sendToUser(peerId, {
            version: 1,
            type: "webrtc.ice_candidate",
            sessionType: frame.sessionType,
            sessionId: frame.sessionId,
            fromUserId: userId,
            candidate: frame.candidate,
            sdpMid: frame.sdpMid,
            sdpMLineIndex: frame.sdpMLineIndex,
          });

          return;
        }

        case "spark.chat": {
          const spark = await deps.sparks.findById(frame.sparkId);

          if (spark === null || (spark.state !== "matched" && spark.state !== "active")) {
            sendToUser(userId, {
              version: 1,
              type: "error",
              code: "SPARK_NOT_ACTIVE",
              message: "Phiên Spark không còn hoạt động.",
            });

            return;
          }

          const peerId = getSparkPartnerId(spark, userId);

          if (peerId === null) {
            sendToUser(userId, {
              version: 1,
              type: "error",
              code: "SPARK_FORBIDDEN",
              message: "Bạn không thuộc phiên Spark này.",
            });

            return;
          }

          sendToUser(peerId, {
            version: 1,
            type: "spark.chat",
            sparkId: frame.sparkId,
            fromUserId: userId,
            body: frame.body,
            sentAt: deps.clock.nowIso(),
          });

          return;
        }

        case "room.signal": {
          const room = await deps.rooms.findRoomById(frame.roomId);

          if (room === null || room.state === "ended") {
            sendToUser(userId, {
              version: 1,
              type: "error",
              code: "ROOM_NOT_ACTIVE",
              message: "Phòng không tồn tại hoặc đã kết thúc.",
            });

            return;
          }

          const participants = await deps.rooms.listParticipants(frame.roomId);

          const senderJoined = participants.some(
            (p) => p.userId === userId && p.state === "joined",
          );

          const targetJoined = participants.some(
            (p) => p.userId === frame.targetUserId && p.state === "joined",
          );

          if (!senderJoined || !targetJoined) {
            sendToUser(userId, {
              version: 1,
              type: "error",
              code: "ROOM_FORBIDDEN",
              message: "Thành viên không hợp lệ trong phòng.",
            });

            return;
          }

          sendToUser(frame.targetUserId, {
            version: 1,
            type: "room.signal",
            roomId: frame.roomId,
            fromUserId: userId,
            payload: frame.payload,
          });

          return;
        }
      }
    },

    connectedUserCount(): number {
      return socketsByUser.size;
    },
  };
}
