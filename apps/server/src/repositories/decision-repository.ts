import type { ConnectDecisionRecord } from "../domain/decision.js";

export type SaveDecisionResult =
  | { ok: true; record: ConnectDecisionRecord }
  | { ok: false; existing: ConnectDecisionRecord };

export type DecisionRepository = {
  findBySparkAndUser(sparkId: string, userId: string): Promise<ConnectDecisionRecord | null>;
  listBySparkId(sparkId: string): Promise<ConnectDecisionRecord[]>;
  saveOnce(record: ConnectDecisionRecord): Promise<SaveDecisionResult>;
};

function makeDecisionKey(sparkId: string, userId: string): string {
  return `${sparkId}:${userId}`;
}

function cloneDecision(record: ConnectDecisionRecord): ConnectDecisionRecord {
  return { ...record };
}

export function createInMemoryDecisionRepository(): DecisionRepository {
  const store = new Map<string, ConnectDecisionRecord>();

  return {
    async findBySparkAndUser(
      sparkId: string,
      userId: string,
    ): Promise<ConnectDecisionRecord | null> {
      const found = store.get(makeDecisionKey(sparkId, userId));

      return found === undefined ? null : cloneDecision(found);
    },

    async listBySparkId(sparkId: string): Promise<ConnectDecisionRecord[]> {
      return [...store.values()]
        .filter((item) => item.sparkId === sparkId)
        .toSorted((a, b) => a.decidedAt.localeCompare(b.decidedAt))
        .map(cloneDecision);
    },

    async saveOnce(record: ConnectDecisionRecord): Promise<SaveDecisionResult> {
      const key = makeDecisionKey(record.sparkId, record.userId);
      const existing = store.get(key);

      if (existing !== undefined) {
        if (existing.decision === record.decision) {
          return { ok: true, record: cloneDecision(existing) };
        }

        return { ok: false, existing: cloneDecision(existing) };
      }

      store.set(key, cloneDecision(record));

      return { ok: true, record: cloneDecision(record) };
    },
  };
}
