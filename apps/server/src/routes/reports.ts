import { type AppRouter, appFactory, getAuth } from "../context/app-context.js";
import { parseJsonBody } from "../middleware/validate.js";
import { CreateReportBodySchema } from "../schemas/social.schema.js";
import type { SocialService } from "../services/social-service.js";
import { toSocialAppError } from "./friends.js";

export function createReportRoutes(socialService: SocialService): AppRouter {
  const router = appFactory.createApp();

  router.post("/", async (c) => {
    const body = await parseJsonBody(c, CreateReportBodySchema);
    const result = await socialService.createReport(getAuth(c), body);

    if (!result.ok) {
      throw toSocialAppError(result.reason);
    }

    return c.json({ report: result.report }, 201);
  });

  router.get("/", async (c) => {
    const result = await socialService.listMyReports(getAuth(c));

    if (!result.ok) {
      throw toSocialAppError(result.reason);
    }

    return c.json({ reports: result.reports });
  });

  return router;
}
