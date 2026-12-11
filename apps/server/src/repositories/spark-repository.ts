import { type SparkSession, endSparkSession } from "../domain/matching.js";

export type CreateSparkResult =
  | { ok: true }
  | { ok: false; reason: "SPARK_ALREADY_ACTIVE" | "ALREADY_EXISTS" };

export type SparkRepository = {
  findById(id: string): Promise<SparkSession | null>;
  findActiveByUserId(userId: string): Promise<SparkSession | null>;
  create(session: SparkSession): Promise<CreateSparkResult>;
  save(session: SparkSession): Promise<void>;
  endActiveBetweenUsers(
    userA: string,
    userB: string,
    endedBy: string,
    endReason: string,
    endedAt: string,
  ): Promise<SparkSession | null>;
};

function isLiveState(session: SparkSession): boolean {
  return session.state === "matched" || session.state === "active";
}

function cloneSparkSession(session: SparkSession): SparkSession {
  return { ...session };
}

export function createInMemorySparkRepository(
  initialSessions: readonly SparkSession[] = [],
): SparkRepository {
  const store = new Map<string, SparkSession>(
    initialSessions.map((session) => [session.id, cloneSparkSession(session)]),
  );

  function findLiveForUser(userId: string): SparkSession | undefined {
    for (const session of store.values()) {
      if (isLiveState(session) && (session.userA === userId || session.userB === userId)) {
        return session;
      }
    }

    return undefined;
  }

  return {
    async findById(id: string): Promise<SparkSession | null> {
      const found = store.get(id);

      return found === undefined ? null : cloneSparkSession(found);
    },

    async findActiveByUserId(userId: string): Promise<SparkSession | null> {
      const found = findLiveForUser(userId);

      return found === undefined ? null : cloneSparkSession(found);
    },

    async create(session: SparkSession): Promise<CreateSparkResult> {
      if (store.has(session.id)) {
        return { ok: false, reason: "ALREADY_EXISTS" };
      }

      if (isLiveState(session)) {
        if (
          findLiveForUser(session.userA) !== undefined ||
          findLiveForUser(session.userB) !== undefined
        ) {
          return { ok: false, reason: "SPARK_ALREADY_ACTIVE" };
        }
      }

      store.set(session.id, cloneSparkSession(session));

      return { ok: true };
    },

    async save(session: SparkSession): Promise<void> {
      store.set(session.id, cloneSparkSession(session));
    },

    async endActiveBetweenUsers(
      userA: string,
      userB: string,
      endedBy: string,
      endReason: string,
      endedAt: string,
    ): Promise<SparkSession | null> {
      for (const session of store.values()) {
        if (!isLiveState(session)) {
          continue;
        }

        const isPair =
          (session.userA === userA && session.userB === userB) ||
          (session.userA === userB && session.userB === userA);

        if (isPair) {
          const ended = endSparkSession(session, endedBy, endReason, endedAt);
          store.set(ended.id, cloneSparkSession(ended));

          return cloneSparkSession(ended);
        }
      }

      return null;
    },
  };
}
