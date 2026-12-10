import { Hono, type MiddlewareHandler } from "hono";
import * as v from "valibot";
import type { AuthVariables } from "../middleware/auth.js";
import { parseJsonBody } from "../middleware/validate.js";
import type { RoomService } from "../services/room-service.js";

const CreateRoomSchema = v.object({
  name: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, "Tên phòng không được để trống."),
    v.maxLength(60, "Tên phòng tối đa 60 ký tự."),
  ),
});

/**
 * Creates the `/rooms` route module.
 */
export function createRoomsRoutes(
  roomService: RoomService,
  authMiddleware: MiddlewareHandler<{ Variables: AuthVariables }>,
): Hono<{ Variables: AuthVariables }> {
  const router = new Hono<{ Variables: AuthVariables }>();

  router.use("*", authMiddleware);

  router.post("/", async (c) => {
    const principal = c.get("auth");
    const body = await parseJsonBody(c, CreateRoomSchema);
    const details = await roomService.createRoom(principal.uid, body.name);

    return c.json(details, 201);
  });

  router.get("/:roomId", async (c) => {
    const principal = c.get("auth");
    const roomId = c.req.param("roomId");
    const details = await roomService.getRoom(principal.uid, roomId);

    return c.json(details);
  });

  router.post("/:roomId/join", async (c) => {
    const principal = c.get("auth");
    const roomId = c.req.param("roomId");
    const details = await roomService.joinRoom(principal.uid, roomId);

    return c.json(details);
  });

  router.post("/:roomId/leave", async (c) => {
    const principal = c.get("auth");
    const roomId = c.req.param("roomId");

    await roomService.leaveRoom(principal.uid, roomId);

    return c.json({ status: "left" });
  });

  router.post("/:roomId/end", async (c) => {
    const principal = c.get("auth");
    const roomId = c.req.param("roomId");
    const room = await roomService.endRoom(principal.uid, roomId);

    return c.json({ room });
  });

  router.post("/:roomId/sfu-token", async (c) => {
    const principal = c.get("auth");
    const roomId = c.req.param("roomId");
    const grant = await roomService.issueSfuToken(principal.uid, roomId);

    return c.json(grant);
  });

  return router;
}
