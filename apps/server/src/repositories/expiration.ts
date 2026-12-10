import { type Firestore } from "firebase-admin/firestore";

import { dataOperation, parseUser, validateIds, validateTime, type Clock } from "./data-core.js";
import { callSchema, sparkSchema } from "./data-models.js";
import { readDocument } from "./data-pages.js";

export function expireConnections(firestore: Firestore, clock: Clock, userId: string) {
  validateIds(userId);

  return dataOperation(() =>
    firestore.runTransaction(async (transaction) => {
      const user = parseUser(await transaction.get(firestore.doc(`users/${userId}`)));
      const now = validateTime(clock());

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

      const expiredSpark =
        spark && (spark.state === "ended" || spark.expires_at_ms <= now) ? spark : null;

      const expiredCall =
        call && (call.state === "ended" || (call.state === "invited" && call.expires_at_ms <= now))
          ? call
          : null;

      const participantIds = [
        ...new Set([...(expiredSpark?.users ?? []), ...(expiredCall?.users ?? [])]),
      ];

      const participants = participantIds.length
        ? await transaction.getAll(...participantIds.map((id) => firestore.doc(`users/${id}`)))
        : [];

      if (expiredSpark && expiredSpark.state !== "ended")
        transaction.update(firestore.doc(`spark_sessions/${expiredSpark.id}`), {
          state: "ended",
          ended_at_ms: expiredSpark.expires_at_ms,
          decision_deadline_ms: expiredSpark.expires_at_ms + 60_000,
        });

      if (expiredCall && expiredCall.state !== "ended")
        transaction.update(firestore.doc(`calls/${expiredCall.id}`), {
          state: "ended",
          ended_at_ms: expiredCall.expires_at_ms,
        });

      for (const participant of participants) {
        if (expiredSpark && participant.get("active_spark_id") === expiredSpark.id)
          transaction.update(participant.ref, { active_spark_id: null });

        if (expiredCall && participant.get("active_call_id") === expiredCall.id)
          transaction.update(participant.ref, { active_call_id: null });
      }
    }),
  );
}
