import { type AppMiddleware, appFactory, setAuth } from "../context/app-context.js";
import type { AuthPrincipal, TokenVerifier } from "../domain/auth.js";
import { appError } from "../lib/app-error.js";

const DEV_TOKEN_PATTERN = /^dev-([a-zA-Z0-9_-]{1,64})$/;

export function createDevTokenVerifier(): TokenVerifier {
  return {
    async verifyIdToken(idToken: string): Promise<AuthPrincipal | null> {
      const match = DEV_TOKEN_PATTERN.exec(idToken.trim());

      if (match === null) {
        return null;
      }

      const uid = match[1];

      if (uid === undefined) {
        return null;
      }

      return {
        uid,
        email: null,
        phoneNumber: null,
        signInProvider: "dev",
      };
    },
  };
}

function extractBearerToken(headerValue: string | undefined): string | null {
  if (headerValue === undefined) {
    return null;
  }

  const [scheme, token] = headerValue.trim().split(/\s+/, 2);

  if (scheme?.toLowerCase() !== "bearer" || token === undefined || token.length === 0) {
    return null;
  }

  return token;
}

export function createAuthMiddleware(verifier: TokenVerifier | null): AppMiddleware {
  return appFactory.defineMiddleware(async (c, next) => {
    if (verifier === null) {
      throw appError(503, "AUTH_NOT_CONFIGURED", "Dịch vụ xác thực chưa được cấu hình.");
    }

    const token = extractBearerToken(c.req.header("Authorization"));

    if (token === null) {
      throw appError(401, "UNAUTHORIZED", "Thiếu mã xác thực. Vui lòng đăng nhập lại.");
    }

    const principal = await verifier.verifyIdToken(token);

    if (principal === null || principal.uid.trim().length === 0) {
      throw appError(401, "UNAUTHORIZED", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.");
    }

    setAuth(c, principal);
    await next();
  });
}
