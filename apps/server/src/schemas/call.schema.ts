import * as v from "valibot";
import { hasControlCharacter } from "./text.js";

export const CallEntityIdSchema = v.pipe(
  v.string("Mã định danh phải là chuỗi."),
  v.trim(),
  v.minLength(1, "Mã định danh không được để trống."),
  v.maxLength(128, "Mã định danh quá dài."),
  v.check((value) => !hasControlCharacter(value), "Mã định danh chứa ký tự không hợp lệ."),
);

export const CallIdParamsSchema = v.object({
  callId: CallEntityIdSchema,
});

export const InviteCallBodySchema = v.strictObject({
  calleeId: CallEntityIdSchema,
});
