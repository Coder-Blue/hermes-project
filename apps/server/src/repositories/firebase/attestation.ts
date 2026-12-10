import { type AppCheck } from "firebase-admin/app-check";
import * as v from "valibot";

import { FirebaseRepositoryError } from "./errors.js";

export function createAppAttestation(appCheck: Pick<AppCheck, "verifyToken">) {
  return {
    async verify(token: string, allowedAppIds: readonly string[]) {
      if (
        !v.safeParse(v.pipe(v.string(), v.minLength(1), v.maxLength(16_384)), token).success ||
        !v.safeParse(
          v.pipe(
            v.array(v.pipe(v.string(), v.minLength(1), v.maxLength(200))),
            v.minLength(1),
            v.maxLength(50),
          ),
          allowedAppIds,
        ).success
      )
        throw new FirebaseRepositoryError("APP_CHECK_INVALID");

      try {
        const verified = await appCheck.verifyToken(token);

        if (!allowedAppIds.includes(verified.appId))
          throw new FirebaseRepositoryError("APP_CHECK_INVALID");

        return verified.appId;
      } catch {
        throw new FirebaseRepositoryError("APP_CHECK_INVALID");
      }
    },
  };
}
