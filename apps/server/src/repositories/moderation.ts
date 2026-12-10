import { type Auth } from "firebase-admin/auth";
import { type Database } from "firebase-admin/database";
import { type Firestore } from "firebase-admin/firestore";
import * as v from "valibot";

import {
  dataOperation,
  keyFor,
  millisecondsSchema,
  mutate,
  parseUser,
  validateIds,
  type Clock,
} from "./data-core.js";
import { callSchema, reportSchema, roomSchema, sparkSchema } from "./data-models.js";
import { pageQuery, pageResult, readDocument, type PageInput } from "./data-pages.js";
import { FirebaseRepositoryError } from "./firebase/errors.js";
import { invalidateRealtime, retryRealtimeCleanup } from "./safety.js";
import { userIdSchema } from "./profiles.js";

const effectSchema = v.object({
  revisions: v.array(v.object({ user_id: userIdSchema, safety_version: millisecondsSchema })),
  spark_ids: v.array(userIdSchema),
  call_ids: v.array(userIdSchema),
  room_ids: v.array(userIdSchema),
});

export function createModerationRepository(
  firestore: Firestore,
  database: Database,
  auth: Auth,
  clock: Clock,
) {
  async function requireModerator(actorId: string) {
    validateIds(actorId);
    const user = await dataOperation(() => auth.getUser(actorId));

    if (
      user.disabled ||
      !v.safeParse(v.object({ moderator: v.literal(true) }), user.customClaims).success
    )
      throw new FirebaseRepositoryError("FORBIDDEN");
  }

  return {
    async retryPendingCleanup(limit: number) {
      return retryRealtimeCleanup(firestore, database, "moderation_effects", limit);
    },
    async setStatus(
      actorId: string,
      targetId: string,
      status: "active" | "suspended" | "under_review",
      requestId: string,
    ) {
      validateIds(targetId);
      await requireModerator(actorId);

      if (!v.safeParse(v.picklist(["active", "suspended", "under_review"]), status).success)
        throw new FirebaseRepositoryError("INPUT_INVALID");

      const result = await mutate(
        firestore,
        clock,
        actorId,
        requestId,
        "moderation.status",
        JSON.stringify([targetId, status]),
        async (transaction) => {
          const userReference = firestore.doc(`users/${targetId}`);
          const user = parseUser(await transaction.get(userReference));
          const operationId = keyFor(actorId, requestId);

          if (user.status === status) {
            transaction.create(firestore.doc(`moderation_effects/${operationId}`), {
              revisions: [],
              cleanup_state: "completed",
              spark_ids: [],
              call_ids: [],
              room_ids: [],
            });

            return { id: operationId, outcome: status, changed: false };
          }

          if (status === "active" && user.age_verified_at_ms === null)
            throw new FirebaseRepositoryError("AGE_GATE_REQUIRED");

          const spark = user.active_spark_id
            ? readDocument(
                sparkSchema,
                await transaction.get(firestore.doc(`spark_sessions/${user.active_spark_id}`)),
              )
            : null;

          const call = user.active_call_id
            ? readDocument(
                callSchema,
                await transaction.get(firestore.doc(`calls/${user.active_call_id}`)),
              )
            : null;

          const room = user.active_room_id
            ? readDocument(
                roomSchema,
                await transaction.get(firestore.doc(`rooms/${user.active_room_id}`)),
              )
            : null;

          const ids = [...new Set([...(spark?.users ?? []), ...(call?.users ?? [])])];

          const participants = ids.length
            ? await transaction.getAll(...ids.map((id) => firestore.doc(`users/${id}`)))
            : [];

          const id = keyFor(actorId, requestId);
          const revisions = [{ user_id: targetId, safety_version: user.safety_version + 1 }];
          transaction.create(firestore.doc(`moderation_effects/${id}`), {
            cleanup_state: "pending",
            revisions,
            spark_ids: spark ? [spark.id] : [],
            call_ids: call ? [call.id] : [],
            room_ids: room ? [room.id] : [],
          });
          transaction.update(userReference, {
            status,
            safety_version: user.safety_version + 1,
            session_version: user.session_version + 1,
            last_device_revoked_at_ms: Math.max(user.last_device_revoked_at_ms, clock()),
            active_spark_id: null,
            active_call_id: null,
            active_room_id: null,
          });

          if (spark)
            transaction.update(firestore.doc(`spark_sessions/${spark.id}`), {
              state: "ended",
              ended_at_ms: clock(),
              decision_deadline_ms: 0,
            });

          if (call)
            transaction.update(firestore.doc(`calls/${call.id}`), {
              state: "ended",
              ended_at_ms: clock(),
            });

          for (const participant of participants) {
            if (spark && participant.get("active_spark_id") === spark.id)
              transaction.update(participant.ref, { active_spark_id: null });

            if (call && participant.get("active_call_id") === call.id)
              transaction.update(participant.ref, { active_call_id: null });
          }

          if (room) {
            const members = room.members.filter((member) => member !== targetId);
            transaction.update(firestore.doc(`rooms/${room.id}`), {
              members,
              owner_id: room.owner_id === targetId ? (members[0] ?? targetId) : room.owner_id,
              state: members.length === 0 ? "ended" : members.length >= 3 ? "active" : "created",
              ended_at_ms: members.length === 0 ? clock() : null,
            });
            transaction.update(firestore.doc(`room_participants/${keyFor(room.id, targetId)}`), {
              left_at_ms: clock(),
            });
          }

          return { id, outcome: status, changed: user.status !== status };
        },
      );

      return dataOperation(async () => {
        const effects = readDocument(
          effectSchema,
          await firestore.doc(`moderation_effects/${result.id}`).get(),
        );

        let realtimeCleanupPending = false;

        try {
          await invalidateRealtime(database, effects.revisions);
          await firestore
            .doc(`moderation_effects/${result.id}`)
            .update({ cleanup_state: "completed" });
        } catch {
          realtimeCleanupPending = true;
        }

        return {
          ...result,
          effects,
          realtimeCleanupPending,
        };
      });
    },
    async listReports(actorId: string, priority: "normal" | "high", page: PageInput) {
      await requireModerator(actorId);

      if (!v.safeParse(v.picklist(["normal", "high"]), priority).success)
        throw new FirebaseRepositoryError("INPUT_INVALID");

      return dataOperation(async () => {
        const scope = `moderation:${priority}`;

        const query = pageQuery(
          firestore
            .collection("reports")
            .where("status", "==", "pending")
            .where("priority", "==", priority),
          "created_at_ms",
          page,
          scope,
        );

        return pageResult(reportSchema, (await query.get()).docs, "created_at_ms", page, scope);
      });
    },
    async reviewReport(actorId: string, reportId: string, requestId: string) {
      validateIds(reportId);
      await requireModerator(actorId);

      return mutate(
        firestore,
        clock,
        actorId,
        requestId,
        "moderation.review",
        reportId,
        async (transaction) => {
          const reference = firestore.doc(`reports/${reportId}`);
          const report = readDocument(reportSchema, await transaction.get(reference));
          transaction.update(reference, {
            status: "reviewed",
            reviewed_at_ms: clock(),
            reviewer_id: actorId,
          });

          return { id: reportId, outcome: "reviewed", changed: report.status !== "reviewed" };
        },
      );
    },
  };
}
