import * as v from "valibot";

export const JoinQueueBodySchema = v.strictObject({
  dateMode: v.optional(v.boolean("Chế độ hẹn hò phải là giá trị đúng hoặc sai.")),
});

export const SparkSessionIdSchema = v.pipe(
  v.string("Mã phiên kết nối phải là chuỗi."),
  v.trim(),
  v.minLength(1, "Mã phiên kết nối không được để trống."),
  v.maxLength(128, "Mã phiên kết nối quá dài."),
);

export const SparkSessionIdParamsSchema = v.object({
  sessionId: SparkSessionIdSchema,
});

export const SubmitDecisionBodySchema = v.strictObject({
  decision: v.picklist(["accept", "decline"], "Quyết định kết nối phải là accept hoặc decline."),
});
