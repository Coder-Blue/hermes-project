import * as v from "valibot";

export const IdempotencyKeySchema = v.pipe(
  v.string("Khóa chống trùng lặp phải là chuỗi."),
  v.trim(),
  v.minLength(1, "Thiếu khóa chống trùng lặp Idempotency-Key."),
  v.maxLength(128, "Khóa chống trùng lặp quá dài."),
  v.regex(
    /^[A-Za-z0-9._:-]+$/,
    "Khóa chống trùng lặp chỉ được chứa chữ cái, số và các ký tự . _ : -.",
  ),
);
