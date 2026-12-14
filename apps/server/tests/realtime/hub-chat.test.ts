import { describe, expect, it } from "vitest";
import { createRealtimeHub } from "../../src/realtime/hub.js";
import { createInMemoryBlockRepository } from "../../src/repositories/block-repository.js";
import { createInMemoryConversationRepository } from "../../src/repositories/conversation-repository.js";
import { createInMemoryFriendshipRepository } from "../../src/repositories/friendship-repository.js";
import { createInMemoryQueueRepository } from "../../src/repositories/queue-repository.js";
import { createInMemoryRoomRepository } from "../../src/repositories/room-repository.js";
import { createInMemorySparkRepository } from "../../src/repositories/spark-repository.js";
import { createInMemoryUserRepository } from "../../src/repositories/user-repository.js";
import { createMockTransport, makeUser } from "./hub-fixtures.js";

function createChatHarness() {
  const users = createInMemoryUserRepository([
    makeUser("u1"),
    makeUser("u2"),
    makeUser("u3"),
    makeUser("outsider"),
  ]);

  const sparks = createInMemorySparkRepository([
    {
      id: "spark-1",
      userA: "u1",
      userB: "u2",
      dateMode: false,
      state: "active",
      createdAt: "2026-06-01T10:00:00.000Z",
      endedAt: null,
      endedBy: null,
      endReason: null,
    },
  ]);

  const rooms = createInMemoryRoomRepository([
    {
      room: {
        id: "room-1",
        ownerId: "u1",
        title: "Group",
        state: "active",
        maxParticipants: 5,
        createdAt: "2026-06-01T10:00:00.000Z",
        endedAt: null,
        endedBy: null,
      },
      participants: ["u1", "u2", "u3"].map((userId, index) => ({
        roomId: "room-1",
        userId,
        role: userId === "u1" ? ("owner" as const) : ("member" as const),
        joinedAt: `2026-06-01T10:00:0${index}.000Z`,
        leftAt: null,
        leaveReason: null,
      })),
    },
  ]);

  const blocks = createInMemoryBlockRepository();

  const conversations = createInMemoryConversationRepository([
    {
      id: "conv-1",
      friendshipId: "u1__u2",
      userLow: "u1",
      userHigh: "u2",
      createdAt: "2026-06-01T09:00:00.000Z",
      lastMessageAt: null,
    },
  ]);

  let seq = 0;

  const hub = createRealtimeHub({
    users,
    queue: createInMemoryQueueRepository(),
    sparks,
    rooms,
    conversations,
    friendships: createInMemoryFriendshipRepository(),
    blocks,
    clock: () => new Date("2026-06-01T10:01:00.000Z"),
    idGenerator: () => `conn-${++seq}`,
  });

  return { hub, blocks };
}

describe("realtime call chat", () => {
  it("relays Spark and Room chat without echoing to the sender", async () => {
    const { hub } = createChatHarness();
    const t1 = createMockTransport();
    const t2 = createMockTransport();
    const t3 = createMockTransport();
    const tOutsider = createMockTransport();
    const r1 = await hub.register({ userId: "u1", transport: t1 });
    const rOutsider = await hub.register({ userId: "outsider", transport: tOutsider });
    await hub.register({ userId: "u2", transport: t2 });
    await hub.register({ userId: "u3", transport: t3 });

    expect(r1.ok && rOutsider.ok).toBe(true);

    if (!r1.ok || !rOutsider.ok) {
      return;
    }

    const ownCount = t1.sent.length;
    await hub.handleInboundMessage(
      r1.connectionId,
      JSON.stringify({
        v: 1,
        type: "call.chat",
        targetType: "spark",
        targetId: "spark-1",
        toUserId: "u2",
        body: "Xin chào",
      }),
    );

    expect(t2.sent.at(-1)).toMatchObject({
      type: "call.chat",
      fromUserId: "u1",
      targetType: "spark",
      targetId: "spark-1",
      body: "Xin chào",
    });
    expect(t1.sent.length).toBe(ownCount);

    await hub.handleInboundMessage(
      r1.connectionId,
      JSON.stringify({
        v: 1,
        type: "call.chat",
        targetType: "room",
        targetId: "room-1",
        body: "Cả nhóm nghe rõ không?",
      }),
    );

    expect(t2.sent.at(-1)).toMatchObject({ type: "call.chat", body: "Cả nhóm nghe rõ không?" });
    expect(t3.sent.at(-1)).toMatchObject({ type: "call.chat", body: "Cả nhóm nghe rõ không?" });
    expect(tOutsider.sent.at(-1)).not.toMatchObject({ type: "call.chat" });

    await hub.handleInboundMessage(
      rOutsider.connectionId,
      JSON.stringify({
        v: 1,
        type: "call.chat",
        targetType: "room",
        targetId: "room-1",
        body: "Xin chào cả phòng",
      }),
    );

    expect(tOutsider.sent.at(-1)).toMatchObject({
      type: "error",
      code: "NOT_ROOM_PARTICIPANT",
    });
  });

  it("rejects missing target, blocked peers, and unauthorized Spark participants", async () => {
    const { hub, blocks } = createChatHarness();
    const t1 = createMockTransport();
    const t2 = createMockTransport();
    const tOutsider = createMockTransport();
    const r1 = await hub.register({ userId: "u1", transport: t1 });
    const rOutsider = await hub.register({ userId: "outsider", transport: tOutsider });
    await hub.register({ userId: "u2", transport: t2 });

    expect(r1.ok && rOutsider.ok).toBe(true);

    if (!r1.ok || !rOutsider.ok) {
      return;
    }

    await hub.handleInboundMessage(
      r1.connectionId,
      JSON.stringify({
        v: 1,
        type: "call.chat",
        targetType: "spark",
        targetId: "spark-1",
        body: "Missing recipient",
      }),
    );

    expect(t1.sent.at(-1)).toMatchObject({ type: "error", code: "INVALID_CHAT_TARGET" });

    await blocks.block({
      blockerId: "u1",
      blockedId: "u2",
      createdAt: "2026-06-01T10:01:30.000Z",
    });

    await hub.handleInboundMessage(
      r1.connectionId,
      JSON.stringify({
        v: 1,
        type: "call.chat",
        targetType: "spark",
        targetId: "spark-1",
        toUserId: "u2",
        body: "Blocked",
      }),
    );

    expect(t1.sent.at(-1)).toMatchObject({ type: "error", code: "SIGNAL_BLOCKED" });

    await hub.handleInboundMessage(
      rOutsider.connectionId,
      JSON.stringify({
        v: 1,
        type: "call.chat",
        targetType: "spark",
        targetId: "spark-1",
        toUserId: "u2",
        body: "Not allowed",
      }),
    );

    expect(tOutsider.sent.at(-1)).toMatchObject({
      type: "error",
      code: "NOT_SPARK_PARTICIPANT",
    });
  });
});

describe("realtime chat typing", () => {
  it("relays typing to the conversation partner only", async () => {
    const { hub } = createChatHarness();
    const t1 = createMockTransport();
    const t2 = createMockTransport();
    const r1 = await hub.register({ userId: "u1", transport: t1 });
    await hub.register({ userId: "u2", transport: t2 });

    expect(r1.ok).toBe(true);

    if (!r1.ok) {
      return;
    }

    const ownCount = t1.sent.length;
    await hub.handleInboundMessage(
      r1.connectionId,
      JSON.stringify({
        v: 1,
        type: "chat.typing",
        conversationId: "conv-1",
      }),
    );

    expect(t2.sent.at(-1)).toMatchObject({
      type: "chat.typing",
      conversationId: "conv-1",
      fromUserId: "u1",
    });
    expect(t1.sent.length).toBe(ownCount);
  });

  it("rejects unknown conversations, outsiders, and blocked conversations", async () => {
    const { hub, blocks } = createChatHarness();
    const t1 = createMockTransport();
    const tOutsider = createMockTransport();
    const r1 = await hub.register({ userId: "u1", transport: t1 });
    const rOutsider = await hub.register({ userId: "outsider", transport: tOutsider });

    expect(r1.ok && rOutsider.ok).toBe(true);

    if (!r1.ok || !rOutsider.ok) {
      return;
    }

    await hub.handleInboundMessage(
      r1.connectionId,
      JSON.stringify({
        v: 1,
        type: "chat.typing",
        conversationId: "missing",
      }),
    );

    expect(t1.sent.at(-1)).toMatchObject({ type: "error", code: "CONVERSATION_NOT_FOUND" });

    await hub.handleInboundMessage(
      rOutsider.connectionId,
      JSON.stringify({
        v: 1,
        type: "chat.typing",
        conversationId: "conv-1",
      }),
    );

    expect(tOutsider.sent.at(-1)).toMatchObject({
      type: "error",
      code: "NOT_CONVERSATION_MEMBER",
    });

    await blocks.block({
      blockerId: "u1",
      blockedId: "u2",
      createdAt: "2026-06-01T10:01:30.000Z",
    });

    await hub.handleInboundMessage(
      r1.connectionId,
      JSON.stringify({
        v: 1,
        type: "chat.typing",
        conversationId: "conv-1",
      }),
    );

    expect(t1.sent.at(-1)).toMatchObject({ type: "error", code: "SIGNAL_BLOCKED" });
  });
});
