import { Hono, type MiddlewareHandler } from "hono";
import * as v from "valibot";
import type { AuthVariables } from "../middleware/auth.js";
import { parseJsonBody } from "../middleware/validate.js";
import type { SocialService } from "../services/social-service.js";

const CreateReportSchema = v.object({
  reportedId: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Thiếu mã người bị báo cáo."),
    v.maxLength(128),
  ),
  sparkId: v.optional(v.nullable(v.pipe(v.string(), v.trim())), null),
  category: v.picklist([
    "harassment",
    "inappropriate_media",
    "underage_suspicion",
    "spam",
    "other",
  ]),
  description: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, "Vui lòng nhập nội dung báo cáo."),
    v.maxLength(1000, "Nội dung báo cáo tối đa 1000 ký tự."),
  ),
});

/**
 * Creates the `/reports` route module.
 */
export function createReportsRoutes(
  socialService: SocialService,
  authMiddleware: MiddlewareHandler<{ Variables: AuthVariables }>,
): Hono<{ Variables: AuthVariables }> {
  const router = new Hono<{ Variables: AuthVariables }>();

  router.use("*", authMiddleware);

  router.get("/", async (c) => {
    const principal = c.get("auth");
    const reports = await socialService.listOwnReports(principal.uid);

    return c.json({ reports });
  });

  router.post("/", async (c) => {
    const principal = c.get("auth");
    const body = await parseJsonBody(c, CreateReportSchema);

    const report = await socialService.createReport(principal.uid, {
      reportedId: body.reportedId,
      sparkId: body.sparkId,
      category: body.category,
      description: body.description,
    });

    return c.json({ report }, 201);
  });

  return router;
}
