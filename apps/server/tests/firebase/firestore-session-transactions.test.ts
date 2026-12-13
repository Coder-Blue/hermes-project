import { readFile } from "node:fs/promises";
import { Firestore } from "firebase-admin/firestore";
import { afterAll, describe, expect, it, vi } from "vitest";
import { createFirestoreSessionTransactions } from "../../src/repositories/firebase/session-block-transactions.js";

const db = new Firestore({ projectId: "demo-hermes", host: "127.0.0.1:8080", ssl: false });
const tx = createFirestoreSessionTransactions(db);
const at = "2026-12-12T10:00:00.000Z";

afterAll(() => db.terminate());

describe("F8 atomic session transaction boundaries", () => {
  it("rejects unsafe paths, self-blocks and invalid time before a transaction", async () => {
    const run = vi.spyOn(db, "runTransaction");

    for (const [blockerId, blockedId, createdAt] of [
      ["u1", "bad/path", at],
      ["u1", "u1", at],
      ["u1", "u2", "bad"],
    ]) {
      await expect(
        tx.blockAndEvictSessions({
          blockerId: blockerId ?? "",
          blockedId: blockedId ?? "",
          createdAt: createdAt ?? "",
        }),
      ).rejects.toMatchObject({ status: 400 });
    }

    expect(run).not.toHaveBeenCalled();
  });

  it("sanitizes provider failures without leaking details", async () => {
    vi.spyOn(db, "runTransaction").mockRejectedValue(new Error("private-credential-or-message"));
    await expect(
      tx.blockAndEvictSessions({ blockerId: "u1", blockedId: "u2", createdAt: at }),
    ).rejects.toMatchObject({ code: "PERSISTENCE_UNAVAILABLE", status: 503 });
    await expect(
      tx.blockAndEvictSessions({ blockerId: "u1", blockedId: "u2", createdAt: at }),
    ).rejects.not.toThrow("private-credential-or-message");
  });

  it("declares the collection-scoped index for the ringing deadline query", async () => {
    const config: unknown = JSON.parse(
      await readFile(new URL("../../../../firestore.indexes.json", import.meta.url), "utf8"),
    );

    expect(config).toMatchObject({
      indexes: expect.arrayContaining([
        {
          collectionGroup: "calls",
          queryScope: "COLLECTION",
          fields: [
            { fieldPath: "state", order: "ASCENDING" },
            { fieldPath: "ring_deadline_at", order: "ASCENDING" },
            { fieldPath: "__name__", order: "ASCENDING" },
          ],
        },
      ]),
    });
  });
});
