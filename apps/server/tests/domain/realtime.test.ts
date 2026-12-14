import { describe, expect, it } from "vitest";
import {
  authorizeRoomBroadcastSignal,
  authorizeRoomPeerSignal,
  authorizeSparkSignal,
  computePresenceLease,
  isConnectionIdleOrExpired,
  isPresenceLeaseActive,
  resolveDomainEventRecipients,
} from "../../src/domain/realtime.js";
import type { DomainEvent, SparkSession, UserPresence } from "../../src/types/domain.js";
import type { RoomWithParticipants } from "../../src/types/repositories.js";

function makeSpark(state: SparkSession["state"]): SparkSession {
  return {
    id: "spark-1",
    userA: "u1",
    userB: "u2",
    dateMode: false,
    state,
    createdAt: "2026-06-01T10:00:00.000Z",
    endedAt: state === "ended" ? "2026-06-01T10:05:00.000Z" : null,
    endedBy: state === "ended" ? "u1" : null,
    endReason: state === "ended" ? "ended" : null,
  };
}

function makeRoom(state: "created" | "active" | "ended"): RoomWithParticipants {
  return {
    room: {
      id: "room-1",
      ownerId: "u1",
      title: "Phong nhom",
      state,
      maxParticipants: 5,
      createdAt: "2026-06-01T10:00:00.000Z",
      endedAt: state === "ended" ? "2026-06-01T10:10:00.000Z" : null,
      endedBy: state === "ended" ? "u1" : null,
    },
    participants: [
      {
        roomId: "room-1",
        userId: "u1",
        role: "owner",
        joinedAt: "2026-06-01T10:00:00.000Z",
        leftAt: null,
        leaveReason: null,
      },
      {
        roomId: "room-1",
        userId: "u2",
        role: "member",
        joinedAt: "2026-06-01T10:01:00.000Z",
        leftAt: null,
        leaveReason: null,
      },
      {
        roomId: "room-1",
        userId: "u3",
        role: "member",
        joinedAt: "2026-06-01T10:02:00.000Z",
        leftAt: "2026-06-01T10:03:00.000Z",
        leaveReason: "left",
      },
    ],
  };
}

describe("realtime domain rules", () => {
  it("computes and evaluates presence leases deterministically", () => {
    const now = new Date("2026-06-01T10:00:00.000Z");
    const lease = computePresenceLease(now, 30_000);

    expect(lease.updatedAt).toBe("2026-06-01T10:00:00.000Z");
    expect(lease.expiresAt).toBe("2026-06-01T10:00:30.000Z");

    const presence: UserPresence = {
      userId: "u1",
      online: true,
      updatedAt: lease.updatedAt,
      expiresAt: lease.expiresAt,
    };

    expect(isPresenceLeaseActive(presence, now.getTime() + 29_999)).toBe(true);
    expect(isPresenceLeaseActive(presence, now.getTime() + 30_000)).toBe(false);
    expect(isPresenceLeaseActive({ ...presence, online: false }, now.getTime() + 1_000)).toBe(
      false,
    );
    expect(isPresenceLeaseActive(null, now.getTime())).toBe(false);
  });

  it("detects idle timeout or lease expiration", () => {
    expect(
      isConnectionIdleOrExpired({
        lastActivityMs: 1_000,
        leaseExpiresAtMs: 31_000,
        nowMs: 25_000,
        idleTimeoutMs: 45_000,
      }),
    ).toBe(false);

    expect(
      isConnectionIdleOrExpired({
        lastActivityMs: 1_000,
        leaseExpiresAtMs: 60_000,
        nowMs: 46_000,
        idleTimeoutMs: 45_000,
      }),
    ).toBe(true);

    expect(
      isConnectionIdleOrExpired({
        lastActivityMs: 25_000,
        leaseExpiresAtMs: 30_000,
        nowMs: 30_000,
        idleTimeoutMs: 45_000,
      }),
    ).toBe(true);
  });

  it("authorizes 1:1 spark WebRTC signaling only for live session participants", () => {
    expect(
      authorizeSparkSignal({
        spark: makeSpark("matched"),
        senderId: "u1",
        toUserId: "u2",
      }),
    ).toEqual({ ok: true });

    expect(
      authorizeSparkSignal({
        spark: makeSpark("active"),
        senderId: "u2",
        toUserId: "u1",
      }),
    ).toEqual({ ok: true });

    expect(
      authorizeSparkSignal({
        spark: null,
        senderId: "u1",
        toUserId: "u2",
      }),
    ).toEqual({ ok: false, code: "SPARK_NOT_FOUND" });

    expect(
      authorizeSparkSignal({
        spark: makeSpark("ended"),
        senderId: "u1",
        toUserId: "u2",
      }),
    ).toEqual({ ok: false, code: "SPARK_NOT_ACTIVE" });

    expect(
      authorizeSparkSignal({
        spark: makeSpark("active"),
        senderId: "u1",
        toUserId: "u9",
      }),
    ).toEqual({ ok: false, code: "NOT_SPARK_PARTICIPANT" });
  });

  it("authorizes group room peer and broadcast signaling for active participants only", () => {
    const activeRoom = makeRoom("active");

    expect(
      authorizeRoomPeerSignal({
        room: activeRoom,
        senderId: "u1",
        toUserId: "u2",
      }),
    ).toEqual({ ok: true });

    expect(
      authorizeRoomPeerSignal({
        room: activeRoom,
        senderId: "u1",
        toUserId: "u3",
      }),
    ).toEqual({ ok: false, code: "NOT_ROOM_PARTICIPANT" });

    expect(
      authorizeRoomPeerSignal({
        room: makeRoom("ended"),
        senderId: "u1",
        toUserId: "u2",
      }),
    ).toEqual({ ok: false, code: "ROOM_ENDED" });

    expect(
      authorizeRoomBroadcastSignal({
        room: activeRoom,
        senderId: "u1",
      }),
    ).toEqual({ ok: true, recipientIds: ["u2"] });

    expect(
      authorizeRoomBroadcastSignal({
        room: activeRoom,
        senderId: "u1",
        toUserId: "u1",
      }),
    ).toEqual({ ok: false, code: "CANNOT_SIGNAL_SELF" });
  });

  it("resolves target recipients for every domain event variant", () => {
    const events: DomainEvent[] = [
      {
        type: "friendship.created",
        friendshipId: "u1__u2",
        conversationId: "conv-1",
        userIds: ["u1", "u2"],
        occurredAt: "2026-06-01T10:00:00.000Z",
      },
      {
        type: "chat.message.sent",
        conversationId: "conv-1",
        message: {
          id: "msg-1",
          conversationId: "conv-1",
          senderId: "u1",
          body: "Xin chao",
          sentAt: "2026-06-01T10:00:00.000Z",
          deliveredAt: null,
          readAt: null,
        },
        recipientId: "u2",
        occurredAt: "2026-06-01T10:00:00.000Z",
      },
      {
        type: "room.participant.joined",
        roomId: "room-1",
        userId: "u2",
        role: "member",
        recipientIds: ["u1", "u2"],
        occurredAt: "2026-06-01T10:00:00.000Z",
      },
      {
        type: "spark.ended",
        sparkId: "spark-1",
        endedBy: "u1",
        reason: "blocked",
        recipientIds: ["u1", "u2"],
        occurredAt: "2026-06-01T10:00:00.000Z",
      },
    ];

    expect(resolveDomainEventRecipients(events[0]!)).toEqual(["u1", "u2"]);
    expect(resolveDomainEventRecipients(events[1]!)).toEqual(["u2"]);
    expect(resolveDomainEventRecipients(events[2]!)).toEqual(["u1", "u2"]);
    expect(resolveDomainEventRecipients(events[3]!)).toEqual(["u1", "u2"]);
  });
});
