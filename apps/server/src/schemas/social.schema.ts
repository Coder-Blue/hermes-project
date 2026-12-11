import * as v from "valibot";
import { REPORT_CATEGORIES } from "../domain/social.js";
import { SparkSessionIdSchema } from "./spark.schema.js";

export const UserIdParamValueSchema = v.pipe(
  v.string("Mã người dùng phải là chuỗi."),
  v.trim(),
  v.minLength(1, "Mã người dùng không được để trống."),
  v.maxLength(128, "Mã người dùng quá dài."),
);

export const FriendIdParamsSchema = v.object({
  friendId: UserIdParamValueSchema,
});

export const BlockedUserIdParamsSchema = v.object({
  userId: UserIdParamValueSchema,
});

export const BlockUserBodySchema = v.strictObject({
  userId: UserIdParamValueSchema,
});

export const CreateReportBodySchema = v.strictObject({
  reportedUserId: UserIdParamValueSchema,
  category: v.picklist(REPORT_CATEGORIES, "Danh mục báo cáo không hợp lệ."),
  description: v.pipe(
    v.string("Mô tả báo cáo phải là chuỗi."),
    v.trim(),
    v.minLength(1, "Vui lòng nhập mô tả báo cáo."),
    v.maxLength(1000, "Mô tả báo cáo không được vượt quá 1000 ký tự."),
  ),
  sparkId: v.optional(SparkSessionIdSchema),
});
