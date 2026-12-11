import * as v from "valibot";

// Control and bidirectional override characters can corrupt logs, names, and UI.
function hasUnsafeDisplayCharacter(value: string): boolean {
  for (const character of value) {
    const codePoint = character.codePointAt(0);

    if (codePoint === undefined) {
      continue;
    }

    const isControl = codePoint <= 0x1f || (codePoint >= 0x7f && codePoint <= 0x9f);
    const isLoneSurrogate = codePoint >= 0xd800 && codePoint <= 0xdfff;

    const isBidirectionalOverride =
      (codePoint >= 0x202a && codePoint <= 0x202e) || (codePoint >= 0x2066 && codePoint <= 0x2069);

    if (isControl || isLoneSurrogate || isBidirectionalOverride) {
      return true;
    }
  }

  return false;
}

export const DisplayNameSchema = v.pipe(
  v.string("Tên hiển thị phải là chuỗi."),
  v.trim(),
  v.minLength(2, "Tên hiển thị tối thiểu 2 ký tự."),
  v.maxLength(50, "Tên hiển thị tối đa 50 ký tự."),
  v.check(
    (value) => !hasUnsafeDisplayCharacter(value),
    "Tên hiển thị không được chứa ký tự điều khiển.",
  ),
);
