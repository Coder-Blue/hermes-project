import * as v from "valibot";
import {
  DATE_MATCHABLE_FIELDS,
  GENDERS,
  SMOKING_HABITS,
  SMOKING_PREFERENCES,
  isValidAgeRange,
} from "../domain/profile.js";
import { DateOfBirthSchema } from "./date-of-birth.schema.js";
import { DisplayNameSchema } from "./display-name.schema.js";

export const FirestoreUserIdSchema = v.pipe(
  v.string(),
  v.minLength(1),
  v.maxLength(128),
  v.check((id) => id !== "." && id !== ".." && !id.includes("/") && !/^__.*__$/.test(id)),
);

export const FirestoreUserDocumentSchema = v.object({
  email: v.nullable(v.string()),
  phone_number: v.nullable(v.string()),
  sign_in_provider: v.pipe(v.string(), v.minLength(1)),
  display_name: v.nullable(DisplayNameSchema),
  birth_date: v.nullable(DateOfBirthSchema),
  is_suspended: v.boolean(),
  created_at: v.pipe(v.string(), v.isoTimestamp()),
  updated_at: v.pipe(v.string(), v.isoTimestamp()),
});

const AgeRangeSchema = v.pipe(
  v.object({ min: v.number(), max: v.number() }),
  v.check(isValidAgeRange),
);

export const FirestoreProfileDocumentSchema = v.object({
  bio: v.nullable(v.string()),
  avatar_url: v.nullable(v.string()),
  gender: v.nullable(v.picklist(GENDERS)),
  languages: v.array(v.string()),
  interests: v.array(v.string()),
  smoking: v.nullable(v.picklist(SMOKING_HABITS)),
  date_mode: v.object({
    enabled: v.boolean(),
    matchable_fields: v.array(v.picklist(DATE_MATCHABLE_FIELDS)),
    preferences: v.object({
      age_range: v.nullable(AgeRangeSchema),
      genders: v.array(v.picklist(GENDERS)),
      languages: v.array(v.string()),
      interests: v.array(v.string()),
      smoking: v.nullable(v.picklist(SMOKING_PREFERENCES)),
    }),
  }),
  created_at: v.pipe(v.string(), v.isoTimestamp()),
  updated_at: v.pipe(v.string(), v.isoTimestamp()),
});
