import type { MiddlewareHandler } from "hono";
import type { Auth } from "firebase-admin/auth";
import { HttpError } from "./error.js";

export interface AuthPrincipal {
  readonly uid: string;
  readonly email: string | null;
  readonly phoneNumber: string | null;
  readonly signInProvider: string;
}

export interface TokenVerifier {
  verifyIdToken(idToken: string): Promise<AuthPrincipal | null>;
}

export interface AuthVariables {
  auth: AuthPrincipal;
}

/**
 * Verifies Firebase ID tokens using the Firebase Admin Auth SDK.
 */
export function createFirebaseTokenVerifier(auth: Auth): TokenVerifier {
  return {
    async verifyIdToken(idToken: string): Promise<AuthPrincipal | null> {
      try {
        const decoded = await auth.verifyIdToken(idToken, true);

        return {
          uid: decoded.uid,
          email: decoded.email ?? null,
          phoneNumber: decoded.phone_number ?? null,
          signInProvider: decoded.firebase.sign_in_provider ?? "unknown",
        };
      } catch {
        return null;
      }
    },
  };
}

function extractBearerToken(headerValue: string | undefined): string | null {
  if (headerValue === undefined) {
    return null;
  }

  const trimmed = headerValue.trim();

  if (!trimmed.toLowerCase().startsWith("bearer ")) {
    return null;
  }

  const token = trimmed.slice(7).trim();

  return token.length > 0 ? token : null;
}

/**
 * Hono middleware that requires a valid Firebase Bearer token.
 */
export function createAuthMiddleware(
  verifier: TokenVerifier | null,
): MiddlewareHandler<{ Variables: AuthVariables }> {
  return async (c, next) => {
    if (verifier === null) {
      throw new HttpError(503, "AUTH_NOT_CONFIGURED", "Dịch vụ xác thực chưa được cấu hình.");
    }

    const token = extractBearerToken(c.req.header("Authorization"));

    if (token === null) {
      throw new HttpError(401, "UNAUTHORIZED", "Thiếu mã xác thực. Vui lòng đăng nhập lại.");
    }

    const principal = await verifier.verifyIdToken(token);

    if (principal === null) {
      throw new HttpError(401, "UNAUTHORIZED", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.");
    }

    c.set("auth", principal);
    await next();
  };
}
