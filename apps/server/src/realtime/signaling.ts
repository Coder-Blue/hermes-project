import {
  authorizeCallSignal,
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
import type {
  BlockRepository,
  CallRepository,
  RoomRepository,
  SparkRepository,
} from "../types/repositories.js";

export type SignalRelayContext = {
  sparks: SparkRepository;
  rooms: RoomRepository;
  calls?: CallRepository | undefined;
  blocks: BlockRepository;
  sendToUser: (userId: string, frame: OutboundRealtimeFrame) => Promise<void>;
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
      return "Tài khoản của bạn đã bị tạm khóa.";
    case "AGE_VERIFICATION_REQUIRED":
      return "Bạn cần xác minh độ tuổi từ 18 trở lên trước khi sử dụng tính năng này.";
    case "CANNOT_SIGNAL_SELF":
      return "Không thể gửi tín hiệu đến chính mình.";
    case "SIGNAL_BLOCKED":
      return "Không thể gửi tín hiệu do trạng thái chặn giữa hai người dùng.";
    case "TOO_MANY_CONNECTIONS":
      return "Bạn đã mở quá nhiều kết nối thời gian thực.";
    case "SPARK_NOT_FOUND":
      return "Không tìm thấy phiên ghép cặp.";
    case "SPARK_NOT_ACTIVE":
      return "Phiên ghép cặp này không còn hoạt động.";
    case "NOT_SPARK_PARTICIPANT":
      return "Bạn không thuộc phiên ghép cặp này.";
    case "ROOM_NOT_FOUND":
      return "Không tìm thấy phòng trò chuyện nhóm.";
    case "ROOM_ENDED":
      return "Phòng trò chuyện nhóm này đã kết thúc.";
    case "NOT_ROOM_PARTICIPANT":
      return "Bạn không phải là thành viên đang hoạt động trong phòng này.";
    case "CALL_NOT_FOUND":
      return "Không tìm thấy cuộc gọi trực tiếp.";
    case "CALL_NOT_ACTIVE":
      return "Cuộc gọi trực tiếp chưa được chấp nhận hoặc đã kết thúc.";
    case "NOT_CALL_PARTICIPANT":
      return "Bạn không thuộc cuộc gọi trực tiếp này.";
    default:
      return "Không thể xử lý tín hiệu thời gian thực.";
  }
}

async function authorizePeerTarget(
  ctx: SignalRelayContext,
  senderId: string,
  frame: PeerSignalFrame,
) {
  if (frame.targetType === "spark") {
    return authorizeSparkSignal({
      spark: await ctx.sparks.findById(frame.targetId),
      senderId,
      toUserId: frame.toUserId,
    });
  }

  if (frame.targetType === "call") {
    return authorizeCallSignal({
      call: ctx.calls === undefined ? null : await ctx.calls.findById(frame.targetId),
      senderId,
      toUserId: frame.toUserId,
    });
  }

  return authorizeRoomPeerSignal({
    room: await ctx.rooms.findById(frame.targetId),
    senderId,
    toUserId: frame.toUserId,
  });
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

  const authResult = await authorizePeerTarget(ctx, sender.userId, frame);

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
    await ctx.sendToUser(frame.toUserId, {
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
    await ctx.sendToUser(frame.toUserId, {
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

  await ctx.sendToUser(frame.toUserId, {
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

    await ctx.sendToUser(recipientId, {
      v: REALTIME_PROTOCOL_VERSION,
      type: "room.signal",
      roomId: frame.roomId,
      fromUserId: sender.userId,
      kind: frame.kind,
      sentAt: nowIso,
    });
  }
}
