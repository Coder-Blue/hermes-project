import { AuthErrorCode, FirebaseAuthError, type Auth } from "firebase-admin/auth";
import * as v from "valibot";
import type { AuthPrincipal, TokenVerifier } from "../../domain/auth.js";
import { appError } from "../../lib/app-error.js";
import { FirebaseIdentitySchema } from "../../schemas/firebase-auth.schema.js";

const RejectedTokenCodes = [
  AuthErrorCode.ID_TOKEN_EXPIRED,
  AuthErrorCode.ID_TOKEN_REVOKED,
  AuthErrorCode.INVALID_ID_TOKEN,
  AuthErrorCode.INVALID_ARGUMENT,
  AuthErrorCode.USER_DISABLED,
  AuthErrorCode.USER_NOT_FOUND,
];

export function createFirebaseTokenVerifier(auth: Pick<Auth, "verifyIdToken">): TokenVerifier {
  return {
    async verifyIdToken(idToken: string): Promise<AuthPrincipal | null> {
      if (idToken.trim().length === 0) {
        return null;
      }

      try {
        const decoded = await auth.verifyIdToken(idToken, true);
        const identity = v.safeParse(FirebaseIdentitySchema, decoded);

        if (!identity.success) {
          return null;
        }

        return {
          uid: identity.output.uid,
          email: identity.output.email ?? null,
          phoneNumber: identity.output.phone_number ?? null,
          signInProvider: identity.output.firebase.sign_in_provider,
        };
      } catch (error) {
        if (
          error instanceof FirebaseAuthError &&
          RejectedTokenCodes.some((code) => error.hasCode(code))
        ) {
          return null;
        }

        throw appError(
          503,
          "AUTH_UNAVAILABLE",
          "Dịch vụ xác thực tạm thời không khả dụng. Vui lòng thử lại.",
        );
      }
    },
  };
}
