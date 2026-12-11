import { describe, expect, it } from "vitest";
import {
  decodeBlock,
  decodeConversation,
  decodeFriendship,
  decodeReport,
  encodeBlock,
  encodeConversation,
  encodeFriendship,
  encodeReport,
  makeBlockDocumentId,
  makeConversationLockId,
  makeFriendshipDocumentId,
  validateConversationId,
  validateReportId,
} from "../../src/repositories/firebase/social-documents.js";

describe("Firestore social document mapping", () => {
  it("builds safe deterministic prefixed document ids for pairs and blocks", () => {
    expect(makeFriendshipDocumentId("bob", "alice")).toBe("fr:alice:bob");
    expect(makeFriendshipDocumentId("alice", "bob")).toBe("fr:alice:bob");
    expect(makeFriendshipDocumentId("__alice", "bob__")).toBe("fr:__alice:bob__");
    expect(makeFriendshipDocumentId("__alice", "bob__")).not.toMatch(/^__.*__$/);

    expect(makeBlockDocumentId("__alice", "bob__")).toBe("blk:__alice:bob__");
    expect(makeBlockDocumentId("__alice", "bob__")).not.toMatch(/^__.*__$/);
    expect(makeConversationLockId("alice:bob")).toBe("convlock:alice%3Abob");
  });

  it("encodes and decodes friendships, blocks, conversations, and reports in snake_case", () => {
    const friendship = {
      id: "alice:bob",
      userLow: "alice",
      userHigh: "bob",
      createdAt: "2026-06-01T00:00:00.000Z",
      removedAt: null,
    };

    const encodedFriendship = encodeFriendship(friendship);

    expect(encodedFriendship).toEqual({
      user_low: "alice",
      user_high: "bob",
      created_at: "2026-06-01T00:00:00.000Z",
      removed_at: null,
    });
    expect(
      decodeFriendship({
        id: makeFriendshipDocumentId("alice", "bob"),
        exists: true,
        data: () => ({ ...encodedFriendship, extra: "ignored" }),
      }),
    ).toEqual(friendship);

    const block = {
      blockerId: "alice",
      blockedId: "bob",
      createdAt: "2026-06-01T00:01:00.000Z",
    };

    const encodedBlock = encodeBlock(block);

    expect(encodedBlock).toEqual({
      blocker_id: "alice",
      blocked_id: "bob",
      created_at: "2026-06-01T00:01:00.000Z",
    });
    expect(
      decodeBlock({
        id: makeBlockDocumentId("alice", "bob"),
        exists: true,
        data: () => encodedBlock,
      }),
    ).toEqual(block);

    const conversation = {
      id: "conv_alice:bob",
      friendshipId: "alice:bob",
      userLow: "alice",
      userHigh: "bob",
      createdAt: "2026-06-01T00:00:00.000Z",
      lastMessageAt: null,
    };

    const encodedConversation = encodeConversation(conversation);

    expect(encodedConversation).toEqual({
      friendship_id: "alice:bob",
      user_low: "alice",
      user_high: "bob",
      created_at: "2026-06-01T00:00:00.000Z",
      last_message_at: null,
    });
    expect(
      decodeConversation({
        id: "conv_alice:bob",
        exists: true,
        data: () => encodedConversation,
      }),
    ).toEqual(conversation);

    const report = {
      id: "rep-1",
      reporterId: "alice",
      reportedUserId: "bob",
      sparkId: "spark-1",
      category: "harassment" as const,
      description: "Quấy rối trong cuộc gọi",
      status: "open" as const,
      createdAt: "2026-06-01T00:02:00.000Z",
    };

    const encodedReport = encodeReport(report);

    expect(encodedReport).toEqual({
      reporter_id: "alice",
      reported_user_id: "bob",
      spark_id: "spark-1",
      category: "harassment",
      description: "Quấy rối trong cuộc gọi",
      status: "open",
      created_at: "2026-06-01T00:02:00.000Z",
    });
    expect(
      decodeReport({
        id: "rep-1",
        exists: true,
        data: () => encodedReport,
      }),
    ).toEqual(report);
  });

  it("rejects self pairs, unsafe ids, and corrupt stored documents", () => {
    expect(() => makeFriendshipDocumentId("alice", "alice")).toThrow(
      "Không thể kết bạn với chính mình.",
    );
    expect(() => makeBlockDocumentId("alice", "alice")).toThrow("Không thể tự chặn chính mình.");

    for (const unsafeId of ["", ".", "..", "a/b", "__reserved__", "x".repeat(129)]) {
      expect(() => validateConversationId(unsafeId)).toThrow("Mã cuộc trò chuyện không hợp lệ.");
      expect(() => validateReportId(unsafeId)).toThrow("Mã báo cáo không hợp lệ.");
    }

    expect(() =>
      decodeFriendship({
        id: "forged-id",
        exists: true,
        data: () => ({
          user_low: "alice",
          user_high: "bob",
          created_at: "2026-06-01T00:00:00.000Z",
          removed_at: null,
        }),
      }),
    ).toThrow("Không thể đọc dữ liệu bạn bè.");

    expect(() =>
      decodeBlock({
        id: "forged-block-id",
        exists: true,
        data: () => ({
          blocker_id: "alice",
          blocked_id: "bob",
          created_at: "2026-06-01T00:00:00.000Z",
        }),
      }),
    ).toThrow("Không thể đọc dữ liệu chặn.");
  });
});
