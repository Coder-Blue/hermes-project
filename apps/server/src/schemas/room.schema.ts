import * as v from "valibot";
import { MAX_ROOM_PARTICIPANTS, MIN_ROOM_PARTICIPANTS } from "../domain/room.js";
import { hasControlCharacter } from "./text.js";

export const RoomIdSchema = v.pipe(
  v.string("Mã phòng phải là chuỗi."),
  v.trim(),
  v.minLength(1, "Mã phòng không được để trống."),
  v.maxLength(128, "Mã phòng quá dài."),
  v.check((value) => !hasControlCharacter(value), "Mã phòng chứa ký tự không hợp lệ."),
);

export const RoomIdParamsSchema = v.object({
  roomId: RoomIdSchema,
});

export const RoomTitleSchema = v.pipe(
  v.string("Tên phòng phải là chuỗi."),
  v.trim(),
  v.minLength(1, "Tên phòng không được để trống."),
  v.maxLength(80, "Tên phòng không được vượt quá 80 ký tự."),
  v.check((value) => !hasControlCharacter(value), "Tên phòng chứa ký tự không hợp lệ."),
);

export const RoomMaxParticipantsSchema = v.pipe(
  v.number("Số lượng thành viên tối đa phải là số."),
  v.integer("Số lượng thành viên tối đa phải là số nguyên."),
  v.minValue(
    MIN_ROOM_PARTICIPANTS,
    `Phòng phải cho phép ít nhất ${MIN_ROOM_PARTICIPANTS} thành viên.`,
  ),
  v.maxValue(
    MAX_ROOM_PARTICIPANTS,
    `Phòng chỉ cho phép tối đa ${MAX_ROOM_PARTICIPANTS} thành viên.`,
  ),
);

export const CreateRoomBodySchema = v.strictObject({
  title: v.optional(v.nullable(RoomTitleSchema)),
  maxParticipants: v.optional(RoomMaxParticipantsSchema),
});
