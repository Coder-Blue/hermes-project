import { type Firestore } from "firebase-admin/firestore";
import * as v from "valibot";

import {
  activeUsers,
  dataOperation,
  mutate,
  noBlock,
  validateIds,
  validateTime,
  type Clock,
} from "./data-core.js";
import { FirebaseRepositoryError } from "./firebase/errors.js";

const text = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(40));
const tags = v.pipe(v.array(text), v.maxLength(20));
const age = v.pipe(v.number(), v.integer(), v.minValue(18), v.maxValue(120));
const field = v.picklist(["interests", "languages", "gender", "age", "smoking"]);

export const dateSettingsSchema = v.pipe(
  v.strictObject({
    enabled: v.boolean(),
    matchable_fields: v.pipe(
      v.array(field),
      v.maxLength(5),
      v.check((fields) => new Set(fields).size === fields.length),
    ),
    values: v.strictObject({
      interests: v.optional(tags),
      languages: v.optional(tags),
      gender: v.optional(text),
      age: v.optional(age),
      smoking: v.optional(v.picklist(["yes", "no"])),
    }),
    preferences: v.strictObject({
      languages: v.optional(tags),
      genders: v.optional(tags),
      age_min: v.optional(age),
      age_max: v.optional(age),
      smoking: v.optional(v.picklist(["yes", "no", "any"])),
    }),
  }),
  v.check(
    (settings) =>
      Object.keys(settings.values).every((key) =>
        settings.matchable_fields.some((selected) => selected === key),
      ) && settings.matchable_fields.every((selected) => settings.values[selected] !== undefined),
  ),
  v.check(
    (settings) =>
      settings.preferences.age_min === undefined ||
      settings.preferences.age_max === undefined ||
      settings.preferences.age_min <= settings.preferences.age_max,
  ),
);

export type DateSettingsInput = Readonly<{
  enabled: boolean;
  matchable_fields: readonly v.InferInput<typeof field>[];
  values: Readonly<v.InferInput<typeof dateSettingsSchema>["values"]>;
  preferences: Readonly<v.InferInput<typeof dateSettingsSchema>["preferences"]>;
}>;

export function createDateSettingsRepository(firestore: Firestore, clock: Clock) {
  return {
    async save(actorId: string, input: DateSettingsInput, requestId: string) {
      const parsed = v.safeParse(dateSettingsSchema, input);

      if (!parsed.success) throw new FirebaseRepositoryError("INPUT_INVALID");

      return mutate(
        firestore,
        clock,
        actorId,
        requestId,
        "date.save",
        JSON.stringify(parsed.output),
        async (transaction) => {
          await activeUsers(transaction, firestore, [actorId], validateTime(clock()));
          transaction.set(firestore.doc(`date_settings/${actorId}`), parsed.output);

          return { id: actorId, outcome: "saved" };
        },
      );
    },
    async getOwn(actorId: string) {
      validateIds(actorId);

      return dataOperation(() =>
        firestore.runTransaction(async (transaction) => {
          await activeUsers(transaction, firestore, [actorId], validateTime(clock()));
          const snapshot = await transaction.get(firestore.doc(`date_settings/${actorId}`));

          if (!snapshot.exists)
            return { enabled: false, matchable_fields: [], values: {}, preferences: {} };
          const parsed = v.safeParse(dateSettingsSchema, snapshot.data());

          if (!parsed.success) throw new FirebaseRepositoryError("DATA_INVALID");

          return parsed.output;
        }),
      );
    },
    async forMatching(firstId: string, secondId: string) {
      validateIds(firstId, secondId);

      return dataOperation(() =>
        firestore.runTransaction(async (transaction) => {
          await activeUsers(transaction, firestore, [firstId, secondId], validateTime(clock()));
          await noBlock(transaction, firestore, firstId, secondId);

          const snapshots = await transaction.getAll(
            firestore.doc(`date_settings/${firstId}`),
            firestore.doc(`date_settings/${secondId}`),
          );

          const [first, second] = snapshots.map((snapshot) =>
            v.safeParse(dateSettingsSchema, snapshot.data()),
          );

          if (
            !first?.success ||
            !second?.success ||
            !first.output.enabled ||
            !second.output.enabled
          )
            return null;

          return { first: first.output, second: second.output };
        }),
      );
    },
  };
}
