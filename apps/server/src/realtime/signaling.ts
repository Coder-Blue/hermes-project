import {
  authorizeRoomBroadcastSignal,
  authorizeRoomPeerSignal,
  authorizeSparkSignal,
} from "../domain/realtime.js";
import { logger } from "../lib/logger.js";
import {
  type InboundRealtimeFrame,
  REALTIME_PROTOCOL_VERSION,
} from "../schemas/realtime.schema.js";
import type { OutboundRealtimeFrame, RealtimeTransport } from "../types/realtime.js";
import type { BlockRepository, RoomRepository, SparkRepository } from "../types/repositories.js";

export type SignalRelayContext = {
  sparks: SparkRepository;
  rooms: RoomRepository;
  blocks: BlockRepository;
  sendToUser: (userId: string, frame: OutboundRealtimeFrame) => void;
};

export type SignalSender = {
  connectionId: string;
  userId: string;
  transport: RealtimeTransport;
};

export type PeerSignalFrame = Extract<
  InboundRealtimeFrame,
  { type: "webrtc.offer" | "webrtc.answer" | "webrtc.ice" }
>;

export type RoomSignalFrame = Extract<InboundRealtimeFrame, { type: "room.signal" }>;

export function sendFrame(
  connectionId: string,
  userId: string,
  transport: RealtimeTransport,
  frame: OutboundRealtimeFrame,
): void {
  try {
    transport.send(JSON.stringify(frame));
  } catch (error) {
    logger.warn("ws.send.failed", {
      connectionId,
      userId,
      code: "WS_SEND_FAILED",
      error,
    });
  }
}

export function signalErrorMessage(code: string): string {
  switch (code) {
    case "ACCOUNT_SUSPENDED":
      return "Tai khoan cua ban da bi tam khoa.";
    case "AGE_VERIFICATION_REQUIRED":
      return "Ban can xac minh do tuoi tu 18 tro len truoc khi su dung tinh nang nay.";
    case "CANNOT_SIGNAL_SELF":
      return "Khong the gui tin hieu den chinh minh.";
    case "SIGNAL_BLOCKED":
      return "Khong the gui tin hieu do trang thai chan giua hai nguoi dung.";
    case "SPARK_NOT_FOUND":
      return "Khong tim thay phien ghep cap.";
    case "SPARK_NOT_ACTIVE":
      return "Phien ghep cap nay khong con hoat dong.";
    case "NOT_SPARK_PARTICIPANT":
      return "Ban khong thuoc phien ghep cap nay.";
    case "ROOM_NOT_FOUND":
      return "Khong tim thay phong tro chuyen nhom.";
    case "ROOM_ENDED":
      return "Phong tro chuyen nhom nay da ket thuc.";
    case "NOT_ROOM_PARTICIPANT":
      return "Ban khong phai la thanh vien dang hoat dong trong phong nay.";
    default:
      return "Khong the xu ly tin hieu thoi gian thuc.";
  }
}

export async function relayPeerSignalFrame(
  ctx: SignalRelayContext,
  sender: SignalSender,
  frame: PeerSignalFrame,
  nowIso: string,
): Promise<void> {
  if (frame.toUserId === sender.userId) {
    sendFrame(sender.connectionId, sender.userId, sender.transport, {
      v: REALTIME_PROTOCOL_VERSION,
      type: "error",
      code: "CANNOT_SIGNAL_SELF",
      message: signalErrorMessage("CANNOT_SIGNAL_SELF"),
    });

    return;
  }

  if (await ctx.blocks.isBlocked(sender.userId, frame.toUserId)) {
    sendFrame(sender.connectionId, sender.userId, sender.transport, {
      v: REALTIME_PROTOCOL_VERSION,
      type: "error",
      code: "SIGNAL_BLOCKED",
      message: signalErrorMessage("SIGNAL_BLOCKED"),
    });

    return;
  }

  const authResult =
    frame.targetType === "spark"
      ? authorizeSparkSignal({
          spark: await ctx.sparks.findById(frame.targetId),
          senderId: sender.userId,
          toUserId: frame.toUserId,
        })
      : authorizeRoomPeerSignal({
          room: await ctx.rooms.findById(frame.targetId),
          senderId: sender.userId,
          toUserId: frame.toUserId,
        });

  if (!authResult.ok) {
    logger.warn("ws.signal.denied", {
      connectionId: sender.connectionId,
      userId: sender.userId,
      frameType: frame.type,
      targetType: frame.targetType,
      targetId: frame.targetId,
      code: authResult.code,
    });

    sendFrame(sender.connectionId, sender.userId, sender.transport, {
      v: REALTIME_PROTOCOL_VERSION,
      type: "error",
      code: authResult.code,
      message: signalErrorMessage(authResult.code),
    });

    return;
  }

  if (frame.type === "webrtc.offer") {
    ctx.sendToUser(frame.toUserId, {
      v: REALTIME_PROTOCOL_VERSION,
      type: "webrtc.offer",
      fromUserId: sender.userId,
      targetType: frame.targetType,
      targetId: frame.targetId,
      sdp: frame.sdp,
      sentAt: nowIso,
    });

    return;
  }

  if (frame.type === "webrtc.answer") {
    ctx.sendToUser(frame.toUserId, {
      v: REALTIME_PROTOCOL_VERSION,
      type: "webrtc.answer",
      fromUserId: sender.userId,
      targetType: frame.targetType,
      targetId: frame.targetId,
      sdp: frame.sdp,
      sentAt: nowIso,
    });

    return;
  }

  ctx.sendToUser(frame.toUserId, {
    v: REALTIME_PROTOCOL_VERSION,
    type: "webrtc.ice",
    fromUserId: sender.userId,
    targetType: frame.targetType,
    targetId: frame.targetId,
    candidate: frame.candidate,
    sdpMid: frame.sdpMid ?? null,
    sdpMLineIndex: frame.sdpMLineIndex ?? null,
    sentAt: nowIso,
  });
}

export async function relayRoomSignalFrame(
  ctx: SignalRelayContext,
  sender: SignalSender,
  frame: RoomSignalFrame,
  nowIso: string,
): Promise<void> {
  const room = await ctx.rooms.findById(frame.roomId);

  const authResult = authorizeRoomBroadcastSignal({
    room,
    senderId: sender.userId,
    toUserId: frame.toUserId,
  });

  if (!authResult.ok) {
    logger.warn("ws.room_signal.denied", {
      connectionId: sender.connectionId,
      userId: sender.userId,
      frameType: frame.type,
      targetType: "room",
      targetId: frame.roomId,
      code: authResult.code,
    });

    sendFrame(sender.connectionId, sender.userId, sender.transport, {
      v: REALTIME_PROTOCOL_VERSION,
      type: "error",
      code: authResult.code,
      message: signalErrorMessage(authResult.code),
    });

    return;
  }

  if (frame.toUserId !== undefined && (await ctx.blocks.isBlocked(sender.userId, frame.toUserId))) {
    sendFrame(sender.connectionId, sender.userId, sender.transport, {
      v: REALTIME_PROTOCOL_VERSION,
      type: "error",
      code: "SIGNAL_BLOCKED",
      message: signalErrorMessage("SIGNAL_BLOCKED"),
    });

    return;
  }

  for (const recipientId of authResult.recipientIds) {
    if (await ctx.blocks.isBlocked(sender.userId, recipientId)) {
      continue;
    }

    ctx.sendToUser(recipientId, {
      v: REALTIME_PROTOCOL_VERSION,
      type: "room.signal",
      roomId: frame.roomId,
      fromUserId: sender.userId,
      kind: frame.kind,
      sentAt: nowIso,
    });
  }
}
