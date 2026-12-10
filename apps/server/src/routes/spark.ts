import { Hono, type MiddlewareHandler } from "hono";
import * as v from "valibot";
import { requireIdempotencyKey } from "../lib/idempotency.js";
import type { AuthVariables } from "../middleware/auth.js";
import { parseJsonBody } from "../middleware/validate.js";
import type { SparkService } from "../services/spark-service.js";

const JoinQueueSchema = v.object({
  dateModeEnabled: v.optional(v.boolean(), false),
});

const DecisionSchema = v.object({
  decision: v.picklist(["accepted", "declined"]),
});

/**
 * Creates the `/spark` route module.
 */
export function createSparkRoutes(
  sparkService: SparkService,
  authMiddleware: MiddlewareHandler<{ Variables: AuthVariables }>,
): Hono<{ Variables: AuthVariables }> {
  const router = new Hono<{ Variables: AuthVariables }>();

  router.use("*", authMiddleware);

  router.post("/queue", async (c) => {
    const principal = c.get("auth");
    const body = await parseJsonBody(c, JoinQueueSchema);

    const result = await sparkService.joinQueue(principal.uid, body.dateModeEnabled);

    return c.json(result);
  });

  router.delete("/queue", async (c) => {
    const principal = c.get("auth");

    await sparkService.leaveQueue(principal.uid);

    return c.json({ status: "left" });
  });

  router.get("/current", async (c) => {
    const principal = c.get("auth");
    const session = await sparkService.getCurrentSpark(principal.uid);

    return c.json({ session });
  });

  router.post("/:sparkId/activate", async (c) => {
    const principal = c.get("auth");
    const sparkId = c.req.param("sparkId");
    const session = await sparkService.activateSpark(principal.uid, sparkId);

    return c.json({ session });
  });

  router.post("/:sparkId/end", async (c) => {
    const principal = c.get("auth");
    const sparkId = c.req.param("sparkId");
    const session = await sparkService.endSpark(principal.uid, sparkId);

    return c.json({ session });
  });

  router.post("/:sparkId/decision", async (c) => {
    const principal = c.get("auth");
    const idempotencyKey = requireIdempotencyKey(c);
    const sparkId = c.req.param("sparkId");
    const body = await parseJsonBody(c, DecisionSchema);

    const result = await sparkService.submitDecision(
      principal.uid,
      sparkId,
      body.decision,
      idempotencyKey,
    );

    return c.json(result);
  });

  return router;
}
