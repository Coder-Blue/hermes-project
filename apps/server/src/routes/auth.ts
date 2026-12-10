import { Hono, type MiddlewareHandler } from "hono";
import * as v from "valibot";
import type { AuthVariables } from "../middleware/auth.js";
import { parseJsonBody } from "../middleware/validate.js";
import type { AuthService } from "../services/auth-service.js";

const VerifyAgeSchema = v.object({
  dateOfBirth: v.pipe(v.string(), v.trim(), v.nonEmpty("Vui lòng nhập ngày sinh.")),
  displayName: v.optional(
    v.pipe(
      v.string(),
      v.trim(),
      v.minLength(1, "Tên hiển thị không được để trống."),
      v.maxLength(50, "Tên hiển thị tối đa 50 ký tự."),
    ),
  ),
});

/**
 * Creates the `/auth` route module.
 */
export function createAuthRoutes(
  authService: AuthService,
  authMiddleware: MiddlewareHandler<{ Variables: AuthVariables }>,
): Hono<{ Variables: AuthVariables }> {
  const router = new Hono<{ Variables: AuthVariables }>();

  router.use("*", authMiddleware);

  router.get("/session", async (c) => {
    const principal = c.get("auth");
    const summary = await authService.getSession(principal);

    return c.json(summary);
  });

  router.post("/verify-age", async (c) => {
    const principal = c.get("auth");
    const body = await parseJsonBody(c, VerifyAgeSchema);

    const result = await authService.verifyAge(principal, body.dateOfBirth, body.displayName);

    return c.json(result);
  });

  return router;
}
