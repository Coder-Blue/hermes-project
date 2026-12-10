import { Hono, type MiddlewareHandler } from "hono";
import * as v from "valibot";
import { requireIdempotencyKey } from "../lib/idempotency.js";
import { PaginationQuerySchema } from "../lib/pagination.js";
import type { AuthVariables } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";
import { parseJsonBody } from "../middleware/validate.js";
import type { ChatService } from "../services/chat-service.js";

const SendMessageSchema = v.object({
  body: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, "Tin nhắn không được để trống."),
    v.maxLength(2000, "Tin nhắn tối đa 2000 ký tự."),
  ),
});

/**
 * Creates the `/chat` route module.
 */
export function createChatRoutes(
  chatService: ChatService,
  authMiddleware: MiddlewareHandler<{ Variables: AuthVariables }>,
): Hono<{ Variables: AuthVariables }> {
  const router = new Hono<{ Variables: AuthVariables }>();

  router.use("*", authMiddleware);

  router.get("/conversations", async (c) => {
    const principal = c.get("auth");
    const conversations = await chatService.listConversations(principal.uid);

    return c.json({ conversations });
  });

  router.get("/conversations/:conversationId/messages", async (c) => {
    const principal = c.get("auth");
    const conversationId = c.req.param("conversationId");

    const parsedQuery = v.safeParse(PaginationQuerySchema, {
      cursor: c.req.query("cursor"),
      limit: c.req.query("limit"),
    });

    if (!parsedQuery.success) {
      throw new HttpError(400, "INVALID_PAGINATION", "Tham số phân trang không hợp lệ.");
    }

    const page = await chatService.listMessages(
      principal.uid,
      conversationId,
      parsedQuery.output.limit ?? 30,
      parsedQuery.output.cursor,
    );

    return c.json(page);
  });

  router.post("/conversations/:conversationId/messages", async (c) => {
    const principal = c.get("auth");
    const idempotencyKey = requireIdempotencyKey(c);
    const conversationId = c.req.param("conversationId");
    const body = await parseJsonBody(c, SendMessageSchema);

    const message = await chatService.sendMessage(
      principal.uid,
      conversationId,
      body.body,
      idempotencyKey,
    );

    return c.json({ message }, 201);
  });

  router.post("/conversations/:conversationId/read", async (c) => {
    const principal = c.get("auth");
    const conversationId = c.req.param("conversationId");

    const updatedCount = await chatService.markRead(principal.uid, conversationId);

    return c.json({ updatedCount });
  });

  return router;
}
