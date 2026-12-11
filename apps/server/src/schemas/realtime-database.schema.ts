import * as v from "valibot";

function hasControlCharacter(value: string): boolean {
  for (const character of value) {
    const codePoint = character.codePointAt(0);

    if (codePoint !== undefined && (codePoint <= 0x1f || codePoint === 0x7f)) {
      return true;
    }
  }

  return false;
}

export const RealtimeUserIdSchema = v.pipe(
  v.string(),
  v.minLength(1),
  v.maxLength(128),
  v.check((id) => !/[.$#[\]/]/.test(id) && !hasControlCharacter(id) && !/^__.*__$/.test(id)),
);

export const MAX_QUEUE_ENTRY_TTL_MS = 86_400_000;

export const RealtimeQueueTtlMsSchema = v.pipe(
  v.number(),
  v.integer(),
  v.minValue(1),
  v.maxValue(MAX_QUEUE_ENTRY_TTL_MS),
);

export const RealtimeQueueRecordSchema = v.pipe(
  v.object({
    joined_at: v.pipe(v.string(), v.isoTimestamp()),
    date_mode: v.boolean(),
    expires_at: v.pipe(v.string(), v.isoTimestamp()),
  }),
  v.check((record) => Date.parse(record.expires_at) > Date.parse(record.joined_at)),
);

export const RealtimePresenceRecordSchema = v.pipe(
  v.object({
    online: v.boolean(),
    updated_at: v.pipe(v.string(), v.isoTimestamp()),
    expires_at: v.pipe(v.string(), v.isoTimestamp()),
  }),
  v.check((record) => Date.parse(record.expires_at) >= Date.parse(record.updated_at)),
);

export type RealtimeQueueRecord = v.InferOutput<typeof RealtimeQueueRecordSchema>;

export type RealtimePresenceRecord = v.InferOutput<typeof RealtimePresenceRecordSchema>;
