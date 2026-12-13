import * as v from "valibot";
import { RoomIdSchema } from "./room.schema.js";

export const LiveKitIdentifierSchema = v.pipe(
  v.string(),
  v.check((id) => id === id.trim()),
  RoomIdSchema,
  v.check((id) => id !== "." && id !== ".." && !/[/\\]/.test(id)),
);

export const LiveKitTokenRequestSchema = v.object({
  roomId: LiveKitIdentifierSchema,
  userId: LiveKitIdentifierSchema,
  role: v.picklist(["owner", "member"]),
  ttlSeconds: v.optional(v.pipe(v.number(), v.finite())),
});
