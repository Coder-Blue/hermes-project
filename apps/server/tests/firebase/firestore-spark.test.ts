import { describe, expect, it, vi } from "vitest";
import { createSparkSession } from "../../src/domain/matching.js";
import { createFirestoreDecisionRepository } from "../../src/repositories/firebase/decision-repository.js";
import type { FirestoreSparkWriteRecord } from "../../src/repositories/firebase/spark-documents.js";
import { createFirestoreSparkRepository } from "../../src/repositories/firebase/spark-repository.js";
import { runDecisionRepositoryContractTests } from "../repositories/decision-repository.contract.js";
import { runSparkRepositoryContractTests } from "../repositories/spark-repository.contract.js";

type FakeDocRef = {
  kind: "doc";
  collectionName: string;
  id: string;
  get(): Promise<FakeDocSnap>;
};

type FakeQuery = {
  kind: "query";
  collectionName: string;
  field: "spark_id";
  value: string;
};

type FakeDocSnap = {
  id: string;
  exists: boolean;
  data(): FirestoreSparkWriteRecord | undefined;
};

function isFakeQuery(target: FakeDocRef | FakeQuery): target is FakeQuery {
  return target.kind === "query";
}

function createFakeSparkFirestore() {
  const docs = new Map<string, FirestoreSparkWriteRecord>();

  function readDoc(collectionName: string, id: string): FakeDocSnap {
    const stored = docs.get(`${collectionName}/${id}`);

    return {
      id,
      exists: stored !== undefined,
      data: () => (stored === undefined ? undefined : { ...stored }),
    };
  }

  function readQuery(query: FakeQuery) {
    const prefix = `${query.collectionName}/`;
    const matched: FakeDocSnap[] = [];

    for (const [key, value] of docs.entries()) {
      if (!key.startsWith(prefix)) {
        continue;
      }

      if ("spark_id" in value && value.spark_id === query.value) {
        matched.push({
          id: key.slice(prefix.length),
          exists: true,
          data: () => ({ ...value }),
        });
      }
    }

    return { docs: matched };
  }

  function get(ref: FakeDocRef): Promise<FakeDocSnap>;
  function get(query: FakeQuery): Promise<{ docs: readonly FakeDocSnap[] }>;
  async function get(
    target: FakeDocRef | FakeQuery,
  ): Promise<FakeDocSnap | { docs: readonly FakeDocSnap[] }> {
    if (isFakeQuery(target)) {
      return readQuery(target);
    }

    return readDoc(target.collectionName, target.id);
  }

  const client = {
    collection(collectionName: string) {
      return {
        doc(id: string): FakeDocRef {
          return {
            kind: "doc",
            collectionName,
            id,
            async get() {
              return readDoc(collectionName, id);
            },
          };
        },
        where(field: "spark_id", _op: "==", value: string): FakeQuery {
          return {
            kind: "query",
            collectionName,
            field,
            value,
          };
        },
      };
    },
    async runTransaction<T>(
      updateFunction: (tx: {
        get: {
          (ref: FakeDocRef): Promise<FakeDocSnap>;
          (query: FakeQuery): Promise<{ docs: readonly FakeDocSnap[] }>;
        };
        set(ref: FakeDocRef, data: FirestoreSparkWriteRecord): void;
        delete(ref: FakeDocRef): void;
      }) => Promise<T>,
    ): Promise<T> {
      const stagedSets = new Map<string, FirestoreSparkWriteRecord>();
      const stagedDeletes = new Set<string>();

      const result = await updateFunction({
        get,
        set(ref, data) {
          const key = `${ref.collectionName}/${ref.id}`;
          stagedDeletes.delete(key);
          stagedSets.set(key, { ...data });
        },
        delete(ref) {
          const key = `${ref.collectionName}/${ref.id}`;
          stagedSets.delete(key);
          stagedDeletes.add(key);
        },
      });

      for (const key of stagedDeletes) {
        docs.delete(key);
      }

      for (const [key, value] of stagedSets.entries()) {
        docs.set(key, value);
      }

      return result;
    },
  };

  return { client, docs };
}

runSparkRepositoryContractTests("Firestore SparkRepository unit adapter", () => {
  const { client } = createFakeSparkFirestore();

  return createFirestoreSparkRepository(client);
});

runDecisionRepositoryContractTests("Firestore DecisionRepository unit adapter", () => {
  const { client } = createFakeSparkFirestore();

  return createFirestoreDecisionRepository(client);
});

describe("Firestore Spark and decision repository boundaries", () => {
  it.each(["", ".", "..", "spark/other", "__reserved__", "x".repeat(129)])(
    "rejects unsafe document and user ids before Firestore I/O: %s",
    async (unsafeId) => {
      const { client } = createFakeSparkFirestore();
      const collectionSpy = vi.spyOn(client, "collection");
      const txSpy = vi.spyOn(client, "runTransaction");
      const sparks = createFirestoreSparkRepository(client);
      const decisions = createFirestoreDecisionRepository(client);

      await expect(sparks.findById(unsafeId)).rejects.toMatchObject({ code: "INVALID_SPARK_ID" });
      await expect(sparks.findActiveByUserId(unsafeId)).rejects.toMatchObject({
        code: "INVALID_USER_ID",
      });
      await expect(
        sparks.create(
          createSparkSession({
            id: unsafeId,
            userA: "u1",
            userB: "u2",
            dateMode: false,
            createdAt: "2026-06-01T00:00:00.000Z",
          }),
        ),
      ).rejects.toMatchObject({ code: "INVALID_SPARK_ID" });
      await expect(decisions.findBySparkAndUser(unsafeId, "u1")).rejects.toMatchObject({
        code: "INVALID_SPARK_ID",
      });
      await expect(decisions.findBySparkAndUser("spark-1", unsafeId)).rejects.toMatchObject({
        code: "INVALID_USER_ID",
      });
      await expect(decisions.listBySparkId(unsafeId)).rejects.toMatchObject({
        code: "INVALID_SPARK_ID",
      });
      await expect(
        sparks.save(
          createSparkSession({
            id: unsafeId,
            userA: "u1",
            userB: "u2",
            dateMode: false,
            createdAt: "2026-06-01T00:00:00.000Z",
          }),
        ),
      ).rejects.toMatchObject({ code: "INVALID_SPARK_ID" });
      await expect(
        sparks.endActiveBetweenUsers(unsafeId, "u2", "u2", "completed", "2026-06-01T00:01:00.000Z"),
      ).rejects.toMatchObject({ code: "INVALID_USER_ID" });
      await expect(
        decisions.saveOnce({
          sparkId: unsafeId,
          userId: "u1",
          decision: "accept",
          decidedAt: "2026-06-01T00:01:00.000Z",
        }),
      ).rejects.toMatchObject({ code: "INVALID_SPARK_ID" });

      expect(collectionSpy).not.toHaveBeenCalled();
      expect(txSpy).not.toHaveBeenCalled();
    },
  );

  it("rejects duplicate Spark ids and updates active pointers across save transitions", async () => {
    const { client } = createFakeSparkFirestore();
    const sparks = createFirestoreSparkRepository(client, { decisionWindowSeconds: 600 });

    const initial = createSparkSession({
      id: "spark-dup",
      userA: "u1",
      userB: "u2",
      dateMode: false,
      createdAt: "2026-06-01T00:00:00.000Z",
    });

    await expect(sparks.create(initial)).resolves.toEqual({ ok: true });
    await expect(sparks.create(initial)).resolves.toEqual({
      ok: false,
      reason: "ALREADY_EXISTS",
    });

    await sparks.save({
      ...initial,
      state: "ended",
      endedAt: "2026-06-01T00:03:00.000Z",
      endedBy: "u1",
      endReason: "completed",
    });

    await expect(sparks.findActiveByUserId("u1")).resolves.toBeNull();
    await expect(
      sparks.endActiveBetweenUsers("u1", "u2", "u1", "blocked", "2026-06-01T00:04:00.000Z"),
    ).resolves.toBeNull();
  });

  it("preserves terminal state and rejects participant mutation or conflicting live locks in save", async () => {
    const { client, docs } = createFakeSparkFirestore();
    const sparks = createFirestoreSparkRepository(client, { decisionWindowSeconds: 600 });

    const s1 = createSparkSession({
      id: "spark-1",
      userA: "u1",
      userB: "u2",
      dateMode: false,
      createdAt: "2026-06-01T00:00:00.000Z",
    });

    await expect(sparks.create(s1)).resolves.toEqual({ ok: true });
    await sparks.endActiveBetweenUsers("u1", "u2", "u1", "blocked", "2026-06-01T00:02:00.000Z");

    await sparks.save({
      ...s1,
      state: "ended",
      endedAt: "2026-06-01T00:05:00.000Z",
      endedBy: "u2",
      endReason: "completed",
    });
    await sparks.save({ ...s1, state: "active" });

    expect(await sparks.findById("spark-1")).toMatchObject({
      state: "ended",
      endReason: "blocked",
      endedBy: "u1",
      endedAt: "2026-06-01T00:02:00.000Z",
    });
    expect(docs.get("spark_sessions/spark-1")).toMatchObject({
      decision_deadline_at: "2026-06-01T00:12:00.000Z",
    });

    await expect(sparks.save({ ...s1, userB: "u3" })).rejects.toMatchObject({
      status: 409,
      code: "SPARK_PARTICIPANTS_IMMUTABLE",
    });

    const s2 = createSparkSession({
      id: "spark-2",
      userA: "u1",
      userB: "u3",
      dateMode: false,
      createdAt: "2026-06-01T00:03:00.000Z",
    });

    await expect(sparks.create(s2)).resolves.toEqual({ ok: true });
    await expect(
      sparks.save(
        createSparkSession({
          id: "spark-3",
          userA: "u1",
          userB: "u4",
          dateMode: false,
          createdAt: "2026-06-01T00:04:00.000Z",
        }),
      ),
    ).rejects.toMatchObject({
      status: 409,
      code: "SPARK_ALREADY_ACTIVE",
    });
  });

  it("sanitizes unexpected provider failures without leaking details", async () => {
    const { client } = createFakeSparkFirestore();
    vi.spyOn(client, "runTransaction").mockRejectedValue(new Error("firestore-secret-endpoint"));
    vi.spyOn(client, "collection").mockImplementation(() => {
      throw new Error("firestore-secret-endpoint");
    });

    const sparks = createFirestoreSparkRepository(client);
    const decisions = createFirestoreDecisionRepository(client);

    await expect(sparks.findById("spark-1")).rejects.toMatchObject({
      status: 503,
      code: "PERSISTENCE_UNAVAILABLE",
    });
    await expect(decisions.listBySparkId("spark-1")).rejects.toMatchObject({
      status: 503,
      code: "PERSISTENCE_UNAVAILABLE",
    });
    await expect(sparks.findById("spark-1")).rejects.not.toThrow("firestore-secret-endpoint");
  });
});
