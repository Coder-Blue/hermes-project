import { type AppRouter, appFactory, getAuth } from "../context/app-context.js";
import { type AppError, appError } from "../lib/app-error.js";
import { parseJsonBody, parseParams } from "../middleware/validate.js";
import { CreateRoomBodySchema, RoomIdParamsSchema } from "../schemas/room.schema.js";
import type { RoomFailureReason, RoomService } from "../services/room-service.js";

export function toRoomAppError(reason: RoomFailureReason): AppError {
  switch (reason) {
    case "ACCOUNT_SUSPENDED":
      return appError(403, "ACCOUNT_SUSPENDED", "Tài khoản của bạn đã bị tạm khóa.");
    case "AGE_VERIFICATION_REQUIRED":
      return appError(
        403,
        "AGE_VERIFICATION_REQUIRED",
        "Bạn cần xác minh độ tuổi từ 18 trở lên trước khi sử dụng tính năng này.",
      );
    case "ROOM_NOT_FOUND":
      return appError(404, "ROOM_NOT_FOUND", "Không tìm thấy phòng trò chuyện nhóm.");
    case "ROOM_ENDED":
      return appError(409, "ROOM_ENDED", "Phòng trò chuyện nhóm này đã kết thúc.");
    case "ROOM_FULL":
      return appError(409, "ROOM_FULL", "Phòng trò chuyện nhóm đã đủ số lượng thành viên tối đa.");
    case "NOT_ROOM_PARTICIPANT":
      return appError(
        403,
        "NOT_ROOM_PARTICIPANT",
        "Bạn không phải là thành viên của phòng trò chuyện nhóm này.",
      );
    case "NOT_ROOM_OWNER":
      return appError(
        403,
        "NOT_ROOM_OWNER",
        "Chỉ chủ phòng mới có quyền kết thúc phòng trò chuyện nhóm.",
      );
    case "ROOM_BLOCKED_CONFLICT":
      return appError(
        403,
        "ROOM_BLOCKED_CONFLICT",
        "Không thể tham gia phòng vì có xung đột chặn với một thành viên trong phòng.",
      );
    case "SFU_NOT_CONFIGURED":
      return appError(
        503,
        "SFU_NOT_CONFIGURED",
        "Dịch vụ truyền phát âm thanh và video nhóm chưa được cấu hình.",
      );
    default: {
      const exhaustive: never = reason;
      throw new Error(`Unhandled room failure reason: ${String(exhaustive)}`);
    }
  }
}

export function createRoomRoutes(roomService: RoomService): AppRouter {
  const router = appFactory.createApp();

  router.get("/", async (c) => {
    const result = await roomService.listMyRooms(getAuth(c));

    if (!result.ok) {
      throw toRoomAppError(result.reason);
    }

    return c.json({ rooms: result.rooms });
  });

  router.post("/", async (c) => {
    const body = await parseJsonBody(c, CreateRoomBodySchema);

    const result = await roomService.createRoom(getAuth(c), {
      title: body.title,
      maxParticipants: body.maxParticipants,
    });

    if (!result.ok) {
      throw toRoomAppError(result.reason);
    }

    return c.json({ room: result.room }, 201);
  });

  router.get("/:roomId", async (c) => {
    const params = parseParams(c, RoomIdParamsSchema);
    const result = await roomService.getRoom(getAuth(c), params.roomId);

    if (!result.ok) {
      throw toRoomAppError(result.reason);
    }

    return c.json({ room: result.room });
  });

  router.post("/:roomId/join", async (c) => {
    const params = parseParams(c, RoomIdParamsSchema);
    const result = await roomService.joinRoom(getAuth(c), params.roomId);

    if (!result.ok) {
      throw toRoomAppError(result.reason);
    }

    return c.json({ room: result.room });
  });

  router.post("/:roomId/leave", async (c) => {
    const params = parseParams(c, RoomIdParamsSchema);
    const result = await roomService.leaveRoom(getAuth(c), params.roomId);

    if (!result.ok) {
      throw toRoomAppError(result.reason);
    }

    return c.json({ room: result.room });
  });

  router.post("/:roomId/end", async (c) => {
    const params = parseParams(c, RoomIdParamsSchema);
    const result = await roomService.endRoom(getAuth(c), params.roomId);

    if (!result.ok) {
      throw toRoomAppError(result.reason);
    }

    return c.json({ room: result.room });
  });

  router.post("/:roomId/sfu-token", async (c) => {
    const params = parseParams(c, RoomIdParamsSchema);
    const result = await roomService.issueSfuToken(getAuth(c), params.roomId);

    if (!result.ok) {
      throw toRoomAppError(result.reason);
    }

    return c.json({ grant: result.grant });
  });

  return router;
}
