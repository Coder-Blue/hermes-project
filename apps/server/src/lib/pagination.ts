import * as v from "valibot";

export interface CursorPage<TItem> {
  readonly items: readonly TItem[];
  readonly nextCursor: string | null;
}

export const PaginationQuerySchema = v.object({
  cursor: v.optional(v.pipe(v.string(), v.trim(), v.minLength(1))),
  limit: v.optional(
    v.pipe(
      v.string(),
      v.transform((value) => Number(value)),
      v.number(),
      v.integer(),
      v.minValue(1),
      v.maxValue(100),
    ),
  ),
});

/**
 * Encodes an opaque pagination cursor.
 */
export function encodeOpaqueCursor(raw: string): string {
  return Buffer.from(raw, "utf8").toString("base64url");
}

/**
 * Decodes an opaque pagination cursor, returning null if invalid.
 */
export function decodeOpaqueCursor(cursor: string): string | null {
  try {
    const decoded = Buffer.from(cursor, "base64url").toString("utf8");

    return decoded.length > 0 ? decoded : null;
  } catch {
    return null;
  }
}
