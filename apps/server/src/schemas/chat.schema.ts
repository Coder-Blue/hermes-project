import * as v from "valibot";
import { MAX_MESSAGE_PAGE_LIMIT } from "../domain/conversation.js";

function hasUnsafeMessageControlCharacter(value: string): boolean {
  for (const character of value) {
    const codePoint = character.codePointAt(0);

    if (codePoint === undefined) {
      continue;
    }

    const isAllowedWhitespace = codePoint === 0x09 || codePoint === 0x0a || codePoint === 0x0d;

    if (!isAllowedWhitespace && (codePoint <= 0x1f || codePoint === 0x7f)) {
      return true;
    }
  }

  return false;
}

export const ConversationIdSchema = v.pipe(
  v.string("Mã cuộc trò chuyện phải là chuỗi."),
  v.trim(),
  v.minLength(1, "Mã cuộc trò chuyện không được để trống."),
  v.maxLength(128, "Mã cuộc trò chuyện quá dài."),
);

export const MessageIdSchema = v.pipe(
  v.string("Mã tin nhắn phải là chuỗi."),
  v.trim(),
  v.minLength(1, "Mã tin nhắn không được để trống."),
  v.maxLength(128, "Mã tin nhắn quá dài."),
);

export const ConversationIdParamsSchema = v.object({
  conversationId: ConversationIdSchema,
});

const MessagePageLimitQuerySchema = v.pipe(
  v.string("Giới hạn trang phải là chuỗi số."),
  v.regex(/^[1-9][0-9]*$/, "Giới hạn trang phải là số nguyên dương."),
  v.transform((raw) => Number(raw)),
  v.integer("Giới hạn trang phải là số nguyên."),
  v.minValue(1, "Giới hạn trang tối thiểu là 1."),
  v.maxValue(MAX_MESSAGE_PAGE_LIMIT, `Giới hạn trang tối đa là ${MAX_MESSAGE_PAGE_LIMIT}.`),
);

export const ListMessagesQuerySchema = v.strictObject({
  cursor: v.optional(
    v.pipe(
      v.string("Con trỏ phân trang phải là chuỗi."),
      v.minLength(1, "Con trỏ phân trang không được để trống."),
      v.maxLength(512, "Con trỏ phân trang quá dài."),
    ),
  ),
  limit: v.optional(MessagePageLimitQuerySchema),
});

export const SendMessageBodySchema = v.strictObject({
  body: v.pipe(
    v.string("Nội dung tin nhắn phải là chuỗi."),
    v.trim(),
    v.minLength(1, "Nội dung tin nhắn không được để trống."),
    v.maxLength(2000, "Nội dung tin nhắn không được vượt quá 2000 ký tự."),
    v.check(
      (value) => !hasUnsafeMessageControlCharacter(value),
      "Nội dung tin nhắn chứa ký tự điều khiển không hợp lệ.",
    ),
  ),
});

export const AcknowledgeDeliveryBodySchema = v.strictObject({
  messageIds: v.pipe(
    v.array(MessageIdSchema, "Danh sách mã tin nhắn phải là mảng."),
    v.minLength(1, "Cần ít nhất một mã tin nhắn."),
    v.maxLength(100, "Chỉ có thể xác nhận tối đa 100 tin nhắn mỗi lần."),
  ),
});

export const MarkMessagesReadBodySchema = v.strictObject({
  messageIds: v.pipe(
    v.array(MessageIdSchema, "Danh sách mã tin nhắn phải là mảng."),
    v.minLength(1, "Cần ít nhất một mã tin nhắn."),
    v.maxLength(100, "Chỉ có thể đánh dấu đã đọc tối đa 100 tin nhắn mỗi lần."),
  ),
});
