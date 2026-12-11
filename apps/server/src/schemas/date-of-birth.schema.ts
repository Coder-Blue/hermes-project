import * as v from "valibot";
import { isValidCalendarDate } from "../domain/user.js";

export const DateOfBirthSchema = v.pipe(
  v.string("Ngày sinh phải là chuỗi."),
  v.trim(),
  v.regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày sinh phải có định dạng YYYY-MM-DD."),
  v.check(isValidCalendarDate, "Ngày sinh không tồn tại trên lịch."),
);
