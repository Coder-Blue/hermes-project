import { Hono, type MiddlewareHandler } from "hono";
import * as v from "valibot";
import { requireIdempotencyKey } from "../lib/idempotency.js";
import type { AuthVariables } from "../middleware/auth.js";
import { parseJsonBody } from "../middleware/validate.js";
import type { SocialService } from "../services/social-service.js";

const BlockUserSchema = v.object({
  userId: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Thiếu mã người dùng cần chặn."),
    v.maxLength(128),
  ),
});

/**
 * Creates the `/friends` route module.
 */
export function createFriendsRoutes(
  socialService: SocialService,
  authMiddleware: MiddlewareHandler<{ Variables: AuthVariables }>,
): Hono<{ Variables: AuthVariables }> {
  const router = new Hono<{ Variables: AuthVariables }>();

  router.use("*", authMiddleware);

  router.get("/", async (c) => {
    const principal = c.get("auth");
    const friends = await socialService.listFriends(principal.uid);

    return c.json({ friends });
  });

  router.get("/blocks", async (c) => {
    const principal = c.get("auth");
    const blocks = await socialService.listBlocks(principal.uid);

    return c.json({ blocks });
  });

  router.post("/blocks", async (c) => {
    const principal = c.get("auth");
    const idempotencyKey = requireIdempotencyKey(c);
    const body = await parseJsonBody(c, BlockUserSchema);

    const block = await socialService.blockUser(principal.uid, body.userId, idempotencyKey);

    return c.json({ block }, 201);
  });

  router.delete("/blocks/:userId", async (c) => {
    const principal = c.get("auth");
    const targetUserId = c.req.param("userId");

    await socialService.unblockUser(principal.uid, targetUserId);

    return c.json({ status: "unblocked" });
  });

  router.delete("/:friendId", async (c) => {
    const principal = c.get("auth");
    const friendId = c.req.param("friendId");

    await socialService.removeFriend(principal.uid, friendId);

    return c.json({ status: "removed" });
  });

  return router;
}
