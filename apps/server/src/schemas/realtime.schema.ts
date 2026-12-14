import * as v from "valibot";
import { hasControlCharacter } from "./text.js";

export const REALTIME_PROTOCOL_VERSION = 1;
export const MAX_WS_FRAME_BYTES = 32_768;
export const MAX_SDP_LENGTH = 16_384;
export const MAX_ICE_CANDIDATE_LENGTH = 2_048;
export const MAX_CHAT_BODY_LENGTH = 500;

export const SIGNAL_TARGET_TYPES = ["spark", "room", "call"] as const;

export const ROOM_SIGNAL_KINDS = [
  "mute",
  "unmute",
  "camera_on",
  "camera_off",
  "speaking",
  "hand_raise",
] as const;

export const WsHandshakeQuerySchema = v.object({
  token: v.optional(
    v.pipe(
      v.string(),
      v.trim(),
      v.minLength(1),
      v.maxLength(4096),
      v.check((value) => !hasControlCharacter(value)),
    ),
  ),
});

export const SignalTargetTypeSchema = v.picklist(SIGNAL_TARGET_TYPES);

export const RoomSignalKindSchema = v.picklist(ROOM_SIGNAL_KINDS);

export const SignalTargetIdSchema = v.pipe(
  v.string(),
  v.trim(),
  v.minLength(1),
  v.maxLength(128),
  v.check((value) => !hasControlCharacter(value)),
);

export const SdpPayloadSchema = v.pipe(
  v.string(),
  v.minLength(1),
  v.maxLength(MAX_SDP_LENGTH),
  v.check((value) => !hasControlCharacter(value, { allowWhitespace: true })),
);

export const IceCandidatePayloadSchema = v.pipe(
  v.string(),
  v.maxLength(MAX_ICE_CANDIDATE_LENGTH),
  // An empty candidate is the WebRTC end-of-candidates marker.
  v.check((value) => value.length === 0 || !hasControlCharacter(value)),
);

export const PingFrameSchema = v.strictObject({
  v: v.literal(REALTIME_PROTOCOL_VERSION),
  type: v.literal("ping"),
  ts: v.optional(
    v.pipe(
      v.string(),
      v.maxLength(64),
      v.check((value) => !hasControlCharacter(value)),
    ),
  ),
});

export const PresenceHeartbeatFrameSchema = v.strictObject({
  v: v.literal(REALTIME_PROTOCOL_VERSION),
  type: v.literal("presence.heartbeat"),
});

export const WebRtcOfferFrameSchema = v.strictObject({
  v: v.literal(REALTIME_PROTOCOL_VERSION),
  type: v.literal("webrtc.offer"),
  targetType: SignalTargetTypeSchema,
  targetId: SignalTargetIdSchema,
  toUserId: SignalTargetIdSchema,
  sdp: SdpPayloadSchema,
});

export const WebRtcAnswerFrameSchema = v.strictObject({
  v: v.literal(REALTIME_PROTOCOL_VERSION),
  type: v.literal("webrtc.answer"),
  targetType: SignalTargetTypeSchema,
  targetId: SignalTargetIdSchema,
  toUserId: SignalTargetIdSchema,
  sdp: SdpPayloadSchema,
});

export const WebRtcIceFrameSchema = v.strictObject({
  v: v.literal(REALTIME_PROTOCOL_VERSION),
  type: v.literal("webrtc.ice"),
  targetType: SignalTargetTypeSchema,
  targetId: SignalTargetIdSchema,
  toUserId: SignalTargetIdSchema,
  candidate: IceCandidatePayloadSchema,
  sdpMid: v.optional(
    v.nullable(
      v.pipe(
        v.string(),
        v.maxLength(64),
        v.check((value) => !hasControlCharacter(value)),
      ),
    ),
  ),
  sdpMLineIndex: v.optional(
    v.nullable(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(64))),
  ),
});

export const RoomSignalFrameSchema = v.strictObject({
  v: v.literal(REALTIME_PROTOCOL_VERSION),
  type: v.literal("room.signal"),
  roomId: SignalTargetIdSchema,
  kind: RoomSignalKindSchema,
  toUserId: v.optional(SignalTargetIdSchema),
});

export const CallChatFrameSchema = v.strictObject({
  v: v.literal(REALTIME_PROTOCOL_VERSION),
  type: v.literal("call.chat"),
  targetType: SignalTargetTypeSchema,
  targetId: SignalTargetIdSchema,
  toUserId: v.optional(SignalTargetIdSchema),
  body: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1),
    v.maxLength(MAX_CHAT_BODY_LENGTH),
    v.check((value) => !hasControlCharacter(value, { allowWhitespace: true })),
  ),
});

export const ChatTypingFrameSchema = v.strictObject({
  v: v.literal(REALTIME_PROTOCOL_VERSION),
  type: v.literal("chat.typing"),
  conversationId: SignalTargetIdSchema,
});

export const InboundRealtimeFrameSchema = v.variant("type", [
  PingFrameSchema,
  PresenceHeartbeatFrameSchema,
  WebRtcOfferFrameSchema,
  WebRtcAnswerFrameSchema,
  WebRtcIceFrameSchema,
  RoomSignalFrameSchema,
  CallChatFrameSchema,
  ChatTypingFrameSchema,
]);

export type SignalTargetType = (typeof SIGNAL_TARGET_TYPES)[number];

export type RoomSignalKind = (typeof ROOM_SIGNAL_KINDS)[number];

export type InboundRealtimeFrame = v.InferOutput<typeof InboundRealtimeFrameSchema>;

export type ParseRealtimeFrameResult =
  | { ok: true; frame: InboundRealtimeFrame }
  | {
      ok: false;
      code: "FRAME_TOO_LARGE" | "INVALID_JSON" | "INVALID_FRAME";
      message: string;
    };

export function parseInboundRealtimeFrame(rawText: string): ParseRealtimeFrameResult {
  if (Buffer.byteLength(rawText, "utf8") > MAX_WS_FRAME_BYTES) {
    return {
      ok: false,
      code: "FRAME_TOO_LARGE",
      message: "Khung dữ liệu WebSocket vượt quá kích thước cho phép.",
    };
  }

  let parsedJson: unknown;

  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      code: "INVALID_JSON",
      message: "Khung dữ liệu JSON không hợp lệ.",
    };
  }

  const validation = v.safeParse(InboundRealtimeFrameSchema, parsedJson);

  if (!validation.success) {
    return {
      ok: false,
      code: "INVALID_FRAME",
      message: "Khung tín hiệu thời gian thực không đúng định dạng.",
    };
  }

  return { ok: true, frame: validation.output };
}
