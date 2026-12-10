import { type Firestore } from "firebase-admin/firestore";
import * as v from "valibot";

import {
  dataOperation,
  keyFor,
  mutate,
  pairId,
  parseUser,
  validateIds,
  type Clock,
} from "./data-core.js";
import { conversationSchema, reportSchema, sparkSchema } from "./data-models.js";
import { pageQuery, pageResult, readDocument, type PageInput } from "./data-pages.js";
import { FirebaseRepositoryError } from "./firebase/errors.js";
import { userIdSchema } from "./profiles.js";

export const reportInputSchema = v.strictObject({
  reported_id: userIdSchema,
  context_kind: v.picklist(["spark", "room", "conversation"]),
  context_id: userIdSchema,
  category: v.picklist(["harassment", "sexual_content", "minor", "scam", "hate", "other"]),
  description: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(2000)),
});

export type ReportInput = Readonly<v.InferInput<typeof reportInputSchema>>;

export function createReportRepository(firestore: Firestore, clock: Clock) {
  return {
    async create(actorId: string, input: ReportInput, requestId: string) {
      const parsed = v.safeParse(reportInputSchema, input);

      if (!parsed.success) throw new FirebaseRepositoryError("INPUT_INVALID");
      const report = parsed.output;
      pairId(actorId, report.reported_id);

      return mutate(
        firestore,
        clock,
        actorId,
        requestId,
        "report.create",
        JSON.stringify(report),
        async (transaction) => {
          parseUser(await transaction.get(firestore.doc(`users/${actorId}`)));

          if (report.context_kind === "room") {
            const encounter = await transaction.get(
              firestore.doc(
                `room_pair_history/${keyFor(report.context_id, ...[actorId, report.reported_id].toSorted())}`,
              ),
            );

            if (!encounter.exists) throw new FirebaseRepositoryError("FORBIDDEN");

            const proof = readDocument(
              v.object({ room_id: userIdSchema, users: v.tuple([userIdSchema, userIdSchema]) }),
              encounter,
            );

            if (
              proof.room_id !== report.context_id ||
              !proof.users.includes(actorId) ||
              !proof.users.includes(report.reported_id)
            )
              throw new FirebaseRepositoryError("FORBIDDEN");
          } else {
            const collection = report.context_kind === "spark" ? "spark_sessions" : "conversations";

            const snapshot = await transaction.get(
              firestore.doc(`${collection}/${report.context_id}`),
            );

            const context =
              report.context_kind === "spark"
                ? readDocument(sparkSchema, snapshot)
                : readDocument(conversationSchema, snapshot);

            if (!context.users.includes(actorId) || !context.users.includes(report.reported_id))
              throw new FirebaseRepositoryError("FORBIDDEN");
          }

          const id = keyFor(actorId, requestId);
          transaction.create(firestore.doc(`reports/${id}`), {
            ...report,
            id,
            reporter_id: actorId,
            priority: report.category === "minor" ? "high" : "normal",
            status: "pending",
            created_at_ms: clock(),
          });

          return { id, outcome: "reported" };
        },
      );
    },
    async listOwn(actorId: string, page: PageInput) {
      validateIds(actorId);

      return dataOperation(async () => {
        const scope = `reports:${actorId}`;

        const query = pageQuery(
          firestore.collection("reports").where("reporter_id", "==", actorId),
          "created_at_ms",
          page,
          scope,
        );

        return pageResult(reportSchema, (await query.get()).docs, "created_at_ms", page, scope);
      });
    },
  };
}
