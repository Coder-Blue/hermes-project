import type { Firestore } from "firebase-admin/firestore";
import * as v from "valibot";
import type { SparkDecision } from "../domain/decision.js";
import type { SparkSession } from "../domain/spark-state.js";

const SparkSessionSchema = v.object({
  id: v.string(),
  user_a: v.string(),
  user_b: v.string(),
  is_date_mode: v.boolean(),
  state: v.picklist(["queued", "matched", "active", "ended", "cancelled"]),
  matched_at: v.string(),
  started_at: v.nullable(v.string()),
  ended_at: v.nullable(v.string()),
  ended_by: v.nullable(v.string()),
  end_reason: v.nullable(
    v.picklist(["user_left", "partner_left", "blocked", "timeout", "cancelled"]),
  ),
});

const SparkDecisionSchema = v.object({
  spark_id: v.string(),
  user_id: v.string(),
  decision: v.picklist(["pending", "accepted", "declined", "expired"]),
  decided_at: v.string(),
});

export interface SparkRepository {
  findById(sparkId: string): Promise<SparkSession | null>;
  findActiveForUser(userId: string): Promise<SparkSession | null>;
  save(session: SparkSession): Promise<void>;
  saveDecision(decision: SparkDecision): Promise<void>;
  listDecisions(sparkId: string): Promise<readonly SparkDecision[]>;
}

function mapFirestoreSession(raw: v.InferOutput<typeof SparkSessionSchema>): SparkSession {
  return {
    id: raw.id,
    userA: raw.user_a,
    userB: raw.user_b,
    isDateMode: raw.is_date_mode,
    state: raw.state,
    matchedAt: raw.matched_at,
    startedAt: raw.started_at,
    endedAt: raw.ended_at,
    endedBy: raw.ended_by,
    endReason: raw.end_reason,
  };
}

/**
 * Firestore-backed repository for `spark_sessions` and `spark_decisions`.
 */
export function createFirestoreSparkRepository(firestore: Firestore): SparkRepository {
  const sessions = firestore.collection("spark_sessions");
  const decisions = firestore.collection("spark_decisions");

  return {
    async findById(sparkId: string): Promise<SparkSession | null> {
      const snapshot = await sessions.doc(sparkId).get();

      if (!snapshot.exists) {
        return null;
      }

      const parsed = v.parse(SparkSessionSchema, snapshot.data());

      return mapFirestoreSession(parsed);
    },

    async findActiveForUser(userId: string): Promise<SparkSession | null> {
      const [asA, asB] = await Promise.all([
        sessions
          .where("user_a", "==", userId)
          .where("state", "in", ["matched", "active"])
          .limit(1)
          .get(),
        sessions
          .where("user_b", "==", userId)
          .where("state", "in", ["matched", "active"])
          .limit(1)
          .get(),
      ]);

      const doc = asA.docs[0] ?? asB.docs[0];

      if (doc === undefined) {
        return null;
      }

      return mapFirestoreSession(v.parse(SparkSessionSchema, doc.data()));
    },

    async save(session: SparkSession): Promise<void> {
      await sessions.doc(session.id).set(
        {
          id: session.id,
          user_a: session.userA,
          user_b: session.userB,
          is_date_mode: session.isDateMode,
          state: session.state,
          matched_at: session.matchedAt,
          started_at: session.startedAt,
          ended_at: session.endedAt,
          ended_by: session.endedBy,
          end_reason: session.endReason,
        },
        { merge: true },
      );
    },

    async saveDecision(decision: SparkDecision): Promise<void> {
      const docId = `${decision.sparkId}__${decision.userId}`;

      await decisions.doc(docId).set({
        spark_id: decision.sparkId,
        user_id: decision.userId,
        decision: decision.decision,
        decided_at: decision.decidedAt,
      });
    },

    async listDecisions(sparkId: string): Promise<readonly SparkDecision[]> {
      const snapshot = await decisions.where("spark_id", "==", sparkId).get();

      return snapshot.docs.map((doc) => {
        const parsed = v.parse(SparkDecisionSchema, doc.data());

        return {
          sparkId: parsed.spark_id,
          userId: parsed.user_id,
          decision: parsed.decision,
          decidedAt: parsed.decided_at,
        };
      });
    },
  };
}

/**
 * In-memory Spark repository for unit and route tests.
 */
export function createInMemorySparkRepository(): SparkRepository {
  const sessions = new Map<string, SparkSession>();
  const decisions = new Map<string, SparkDecision>();

  return {
    async findById(sparkId: string): Promise<SparkSession | null> {
      return sessions.get(sparkId) ?? null;
    },

    async findActiveForUser(userId: string): Promise<SparkSession | null> {
      for (const session of sessions.values()) {
        const isParticipant = session.userA === userId || session.userB === userId;

        const isOpen = session.state === "matched" || session.state === "active";

        if (isParticipant && isOpen) {
          return session;
        }
      }

      return null;
    },

    async save(session: SparkSession): Promise<void> {
      sessions.set(session.id, session);
    },

    async saveDecision(decision: SparkDecision): Promise<void> {
      decisions.set(`${decision.sparkId}__${decision.userId}`, decision);
    },

    async listDecisions(sparkId: string): Promise<readonly SparkDecision[]> {
      const result: SparkDecision[] = [];

      for (const decision of decisions.values()) {
        if (decision.sparkId === sparkId) {
          result.push(decision);
        }
      }

      return result;
    },
  };
}
