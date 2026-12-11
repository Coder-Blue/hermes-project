import * as v from "valibot";

export const FirebaseIdentitySchema = v.object({
  uid: v.pipe(v.string(), v.minLength(1), v.maxLength(128)),
  email: v.optional(v.string()),
  phone_number: v.optional(v.string()),
  firebase: v.object({ sign_in_provider: v.pipe(v.string(), v.minLength(1)) }),
});

export const FirebaseCredentialEnvSchema = v.object({
  FIREBASE_CLIENT_EMAIL: v.optional(v.pipe(v.string(), v.regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/))),
  FIREBASE_PRIVATE_KEY: v.optional(v.pipe(v.string(), v.minLength(1))),
});
