import { Hono, type MiddlewareHandler } from "hono";
import * as v from "valibot";
import { requireIdempotencyKey } from "../lib/idempotency.js";
import type { AuthVariables } from "../middleware/auth.js";
import { parseJsonBody } from "../middleware/validate.js";
import type { CallService } from "../services/call-service.js";

const InviteCallSchema = v.object({
  calleeId: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Thiếu mã người nhận cuộc gọi."),
    v.maxLength(128),
  ),
});

/**
 * Creates the `/calls` route module.
 */
export function createCallsRoutes(
  callService: CallService,
  authMiddleware: MiddlewareHandler<{ Variables: AuthVariables }>,
): Hono<{ Variables: AuthVariables }> {
  const router = new Hono<{ Variables: AuthVariables }>();

  router.use("*", authMiddleware);

  router.post("/invite", async (c) => {
    const principal = c.get("auth");
    const idempotencyKey = requireIdempotencyKey(c);
    const body = await parseJsonBody(c, InviteCallSchema);

    const call = await callService.inviteCall(principal.uid, body.calleeId, idempotencyKey);

    return c.json({ call }, 201);
  });

  router.post("/:callId/accept", async (c) => {
    const principal = c.get("auth");
    const callId = c.req.param("callId");
    const call = await callService.acceptCall(principal.uid, callId);

    return c.json({ call });
  });

  router.post("/:callId/decline", async (c) => {
    const principal = c.get("auth");
    const callId = c.req.param("callId");
    const call = await callService.declineCall(principal.uid, callId);

    return c.json({ call });
  });

  router.post("/:callId/end", async (c) => {
    const principal = c.get("auth");
    const callId = c.req.param("callId");
    const call = await callService.endCall(principal.uid, callId);

    return c.json({ call });
  });

  return router;
}
