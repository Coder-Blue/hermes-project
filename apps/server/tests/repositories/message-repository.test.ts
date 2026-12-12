import { describe, expect, it } from "vitest";
import { createInMemoryMessageRepository } from "../../src/repositories/message-repository.js";
import { runMessageRepositoryContractTests } from "./message-repository.contract.js";

runMessageRepositoryContractTests("in-memory MessageRepository", () =>
  createInMemoryMessageRepository(),
);

describe("in-memory MessageRepository seeding", () => {
  it("stores initial messages on creation", async () => {
    const repo = createInMemoryMessageRepository([
      {
        id: "m1",
        conversationId: "conv_u1:u2",
        senderId: "u1",
        body: "seeded",
        sentAt: "2026-06-01T10:00:00.000Z",
        deliveredAt: null,
        readAt: null,
      },
    ]);

    await expect(repo.findById("conv_u1:u2", "m1")).resolves.toMatchObject({
      body: "seeded",
    });
  });
});
