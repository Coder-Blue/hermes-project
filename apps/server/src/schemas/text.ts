export function hasControlCharacter(
  value: string,
  options: { allowWhitespace?: boolean } = {},
): boolean {
  const allowWhitespace = options.allowWhitespace ?? false;

  for (const character of value) {
    const codePoint = character.codePointAt(0);

    if (codePoint === undefined) {
      continue;
    }

    if (allowWhitespace && (codePoint === 0x09 || codePoint === 0x0a || codePoint === 0x0d)) {
      continue;
    }

    if (codePoint <= 0x1f || codePoint === 0x7f) {
      return true;
    }
  }

  return false;
}
