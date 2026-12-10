import * as v from "valibot";

export const FRAME_VERSION = 1;

const NonEmptyId = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(128));

export const InboundFrameSchema = v.variant("type", [
  v.object({
    version: v.literal(FRAME_VERSION),
    type: v.literal("presence.heartbeat"),
  }),
  v.object({
    version: v.literal(FRAME_VERSION),
    type: v.literal("webrtc.offer"),
    sessionType: v.picklist(["spark", "call"]),
    sessionId: NonEmptyId,
    sdp: v.pipe(v.string(), v.minLength(1), v.maxLength(32768)),
  }),
  v.object({
    version: v.literal(FRAME_VERSION),
    type: v.literal("webrtc.answer"),
    sessionType: v.picklist(["spark", "call"]),
    sessionId: NonEmptyId,
    sdp: v.pipe(v.string(), v.minLength(1), v.maxLength(32768)),
  }),
  v.object({
    version: v.literal(FRAME_VERSION),
    type: v.literal("webrtc.ice_candidate"),
    sessionType: v.picklist(["spark", "call"]),
    sessionId: NonEmptyId,
    candidate: v.pipe(v.string(), v.minLength(1), v.maxLength(4096)),
    sdpMid: v.nullable(v.string()),
    sdpMLineIndex: v.nullable(v.number()),
  }),
  v.object({
    version: v.literal(FRAME_VERSION),
    type: v.literal("spark.chat"),
    sparkId: NonEmptyId,
    body: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(2000)),
  }),
  v.object({
    version: v.literal(FRAME_VERSION),
    type: v.literal("room.signal"),
    roomId: NonEmptyId,
    targetUserId: NonEmptyId,
    payload: v.pipe(v.string(), v.minLength(1), v.maxLength(16384)),
  }),
]);

export type InboundFrame = v.InferOutput<typeof InboundFrameSchema>;

export type OutboundFrame =
  | {
      readonly version: 1;
      readonly type: "spark.matched";
      readonly sparkId: string;
      readonly partnerId: string;
      readonly isInitiator: boolean;
    }
  | {
      readonly version: 1;
      readonly type: "spark.activated";
      readonly sparkId: string;
    }
  | {
      readonly version: 1;
      readonly type: "spark.ended";
      readonly sparkId: string;
      readonly reason: string;
    }
  | {
      readonly version: 1;
      readonly type: "spark.mutual_connect";
      readonly sparkId: string;
      readonly friendshipId: string;
      readonly conversationId: string;
      readonly partnerId: string;
    }
  | {
      readonly version: 1;
      readonly type: "webrtc.offer";
      readonly sessionType: "spark" | "call";
      readonly sessionId: string;
      readonly fromUserId: string;
      readonly sdp: string;
    }
  | {
      readonly version: 1;
      readonly type: "webrtc.answer";
      readonly sessionType: "spark" | "call";
      readonly sessionId: string;
      readonly fromUserId: string;
      readonly sdp: string;
    }
  | {
      readonly version: 1;
      readonly type: "webrtc.ice_candidate";
      readonly sessionType: "spark" | "call";
      readonly sessionId: string;
      readonly fromUserId: string;
      readonly candidate: string;
      readonly sdpMid: string | null;
      readonly sdpMLineIndex: number | null;
    }
  | {
      readonly version: 1;
      readonly type: "spark.chat";
      readonly sparkId: string;
      readonly fromUserId: string;
      readonly body: string;
      readonly sentAt: string;
    }
  | {
      readonly version: 1;
      readonly type: "room.joined";
      readonly roomId: string;
      readonly userId: string;
    }
  | {
      readonly version: 1;
      readonly type: "room.left";
      readonly roomId: string;
      readonly userId: string;
    }
  | {
      readonly version: 1;
      readonly type: "room.evicted";
      readonly roomId: string;
      readonly userId: string;
      readonly reason: string;
    }
  | {
      readonly version: 1;
      readonly type: "room.ended";
      readonly roomId: string;
    }
  | {
      readonly version: 1;
      readonly type: "room.signal";
      readonly roomId: string;
      readonly fromUserId: string;
      readonly payload: string;
    }
  | {
      readonly version: 1;
      readonly type: "call.invite";
      readonly callId: string;
      readonly callerId: string;
    }
  | {
      readonly version: 1;
      readonly type: "call.updated";
      readonly callId: string;
      readonly state: string;
    }
  | {
      readonly version: 1;
      readonly type: "chat.message";
      readonly conversationId: string;
      readonly messageId: string;
      readonly senderId: string;
      readonly body: string;
      readonly sentAt: string;
    }
  | {
      readonly version: 1;
      readonly type: "chat.read";
      readonly conversationId: string;
      readonly readerId: string;
      readonly readAt: string;
    }
  | {
      readonly version: 1;
      readonly type: "error";
      readonly code: string;
      readonly message: string;
    };
