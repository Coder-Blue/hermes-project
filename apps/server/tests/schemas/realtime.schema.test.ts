import { describe, expect, it } from "vitest";
import {
  MAX_ICE_CANDIDATE_LENGTH,
  MAX_SDP_LENGTH,
  MAX_WS_FRAME_BYTES,
  parseInboundRealtimeFrame,
} from "../../src/schemas/realtime.schema.js";

describe("realtime frame schema", () => {
  it("parses valid protocol v1 frames", () => {
    const validFrames = [
      JSON.stringify({ v: 1, type: "ping", ts: "2026-06-01T10:00:00.000Z" }),
      JSON.stringify({ v: 1, type: "presence.heartbeat" }),
      JSON.stringify({
        v: 1,
        type: "webrtc.offer",
        targetType: "spark",
        targetId: "spark-1",
        toUserId: "u2",
        sdp: "v=0\r\no=- 123 2 IN IP4 127.0.0.1\r\n",
      }),
      JSON.stringify({
        v: 1,
        type: "webrtc.answer",
        targetType: "room",
        targetId: "room-1",
        toUserId: "u2",
        sdp: "v=0\r\ns=-\r\n",
      }),
      JSON.stringify({
        v: 1,
        type: "webrtc.ice",
        targetType: "spark",
        targetId: "spark-1",
        toUserId: "u2",
        candidate: "candidate:1 1 UDP 2122252543 192.168.1.2 54400 typ host",
        sdpMid: "0",
        sdpMLineIndex: 0,
      }),
      JSON.stringify({
        v: 1,
        type: "room.signal",
        roomId: "room-1",
        kind: "camera_off",
      }),
      JSON.stringify({
        v: 1,
        type: "call.chat",
        targetType: "spark",
        targetId: "spark-1",
        toUserId: "u2",
        body: "Xin chào",
      }),
      JSON.stringify({
        v: 1,
        type: "call.chat",
        targetType: "room",
        targetId: "room-1",
        body: "Cả nhóm nghe rõ không?",
      }),
      JSON.stringify({
        v: 1,
        type: "chat.typing",
        conversationId: "conv_1",
      }),
    ];

    const endOfCandidates = JSON.stringify({
      v: 1,
      type: "webrtc.ice",
      targetType: "spark",
      targetId: "spark-1",
      toUserId: "u2",
      candidate: "",
    });

    validFrames.push(endOfCandidates);

    for (const raw of validFrames) {
      const parsed = parseInboundRealtimeFrame(raw);

      expect(parsed.ok).toBe(true);
    }
  });

  it("rejects frames exceeding MAX_WS_FRAME_BYTES", () => {
    const oversized = JSON.stringify({
      v: 1,
      type: "ping",
      ts: "x".repeat(MAX_WS_FRAME_BYTES),
    });

    const parsed = parseInboundRealtimeFrame(oversized);

    expect(parsed).toEqual({
      ok: false,
      code: "FRAME_TOO_LARGE",
      message: "Khung dữ liệu WebSocket vượt quá kích thước cho phép.",
    });
  });

  it("rejects malformed JSON frames", () => {
    const parsed = parseInboundRealtimeFrame("{not-valid-json");

    expect(parsed).toEqual({
      ok: false,
      code: "INVALID_JSON",
      message: "Khung dữ liệu JSON không hợp lệ.",
    });
  });

  it("rejects unsupported protocol versions, extra fields, and oversized SDP/ICE", () => {
    const invalidPayloads = [
      JSON.stringify({ v: 2, type: "ping" }),
      JSON.stringify({ v: 1, type: "ping", extraField: true }),
      JSON.stringify({ v: 1, type: "unknown.event" }),
      JSON.stringify({
        v: 1,
        type: "webrtc.offer",
        targetType: "direct",
        targetId: "s-1",
        toUserId: "u2",
        sdp: "v=0",
      }),
      JSON.stringify({
        v: 1,
        type: "webrtc.offer",
        targetType: "spark",
        targetId: "s-1",
        toUserId: "u2",
        sdp: "a".repeat(MAX_SDP_LENGTH + 1),
      }),
      JSON.stringify({
        v: 1,
        type: "webrtc.ice",
        targetType: "spark",
        targetId: "s-1",
        toUserId: "u2",
        candidate: "c".repeat(MAX_ICE_CANDIDATE_LENGTH + 1),
      }),
      JSON.stringify({
        v: 1,
        type: "room.signal",
        roomId: "room-1\u0000",
        kind: "mute",
      }),
      JSON.stringify({
        v: 1,
        type: "call.chat",
        targetType: "spark",
        targetId: "spark-1",
        toUserId: "u2",
        body: "   ",
      }),
      JSON.stringify({
        v: 1,
        type: "call.chat",
        targetType: "spark",
        targetId: "spark-1",
        toUserId: "u2",
        body: "a".repeat(501),
      }),
      JSON.stringify({ v: 1, type: "chat.typing", conversationId: "" }),
      JSON.stringify({
        v: 1,
        type: "chat.typing",
        conversationId: "conv-1",
        extra: true,
      }),
    ];

    for (const raw of invalidPayloads) {
      const parsed = parseInboundRealtimeFrame(raw);

      expect(parsed.ok).toBe(false);

      if (!parsed.ok) {
        expect(parsed.code).toBe("INVALID_FRAME");
      }
    }
  });
});
