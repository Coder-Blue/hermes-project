import { type Firestore } from "firebase-admin/firestore";
import * as v from "valibot";

import {
  activeUsers,
  dataOperation,
  millisecondsSchema,
  mutate,
  validateIds,
  validateTime,
  type Clock,
} from "./data-core.js";
import { pageQuery, pageResult, type PageInput } from "./data-pages.js";
import { FirebaseRepositoryError } from "./firebase/errors.js";
import { userIdSchema } from "./profiles.js";

const exitSchema = v.object({
  spark_id: userIdSchema,
  user_id: userIdSchema,
  elapsed_ms: millisecondsSchema,
  left_at_ms: millisecondsSchema,
});

export function createMatchingHistoryRepository(firestore: Firestore, clock: Clock) {
  return {
    async extendCooldown(actorId: string, untilMilliseconds: number, requestId: string) {
      validateTime(untilMilliseconds);

      return mutate(
        firestore,
        clock,
        actorId,
        requestId,
        "queue.cooldown",
        String(untilMilliseconds),
        async (transaction) => {
          if (untilMilliseconds < clock() || untilMilliseconds > clock() + 86_400_000)
            throw new FirebaseRepositoryError("INPUT_INVALID");

          const [user] = await activeUsers(
            transaction,
            firestore,
            [actorId],
            validateTime(clock()),
          );

          if (!user) throw new FirebaseRepositoryError("NOT_FOUND");
          transaction.update(firestore.doc(`users/${actorId}`), {
            cooldown_until_ms: Math.max(user.cooldown_until_ms, untilMilliseconds),
          });

          return {
            id: actorId,
            outcome: "cooldown",
            changed: untilMilliseconds > user.cooldown_until_ms,
          };
        },
      );
    },
    async listOwnExits(actorId: string, page: PageInput) {
      validateIds(actorId);

      return dataOperation(() =>
        firestore.runTransaction(async (transaction) => {
          await activeUsers(transaction, firestore, [actorId], validateTime(clock()));
          const scope = `exits:${actorId}`;

          const query = pageQuery(
            firestore.collection(`users/${actorId}/spark_exits`),
            "left_at_ms",
            page,
            scope,
          );

          return pageResult(
            exitSchema,
            (await transaction.get(query)).docs,
            "left_at_ms",
            page,
            scope,
          );
        }),
      );
    },
  };
}
