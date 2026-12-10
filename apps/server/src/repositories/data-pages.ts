import {
  FieldPath,
  type DocumentSnapshot,
  type Query,
  type QueryDocumentSnapshot,
} from "firebase-admin/firestore";
import * as v from "valibot";

import { millisecondsSchema } from "./data-core.js";
import { FirebaseRepositoryError } from "./firebase/errors.js";
import { userIdSchema } from "./profiles.js";

const pageSchema = v.strictObject({
  limit: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(100)),
  cursor: v.optional(v.pipe(v.string(), v.maxLength(1024))),
});

const cursorSchema = v.strictObject({
  at: millisecondsSchema,
  id: userIdSchema,
  scope: v.string(),
});

export type PageInput = Readonly<v.InferInput<typeof pageSchema>>;

export function readDocument<TSchema extends v.GenericSchema>(
  schema: TSchema,
  snapshot: DocumentSnapshot,
): v.InferOutput<TSchema> {
  if (!snapshot.exists) throw new FirebaseRepositoryError("NOT_FOUND");
  const parsed = v.safeParse(schema, snapshot.data());

  if (!parsed.success) throw new FirebaseRepositoryError("DATA_INVALID");

  return parsed.output;
}

export function pageQuery(query: Query, field: string, page: PageInput, scope: string) {
  if (!v.safeParse(pageSchema, page).success) throw new FirebaseRepositoryError("INPUT_INVALID");
  let ordered = query.orderBy(field, "desc").orderBy(FieldPath.documentId(), "desc");

  if (page.cursor) {
    try {
      const cursor = v.parse(
        cursorSchema,
        JSON.parse(Buffer.from(page.cursor, "base64url").toString("utf8")),
      );

      if (cursor.scope !== scope) throw new FirebaseRepositoryError("INPUT_INVALID");
      ordered = ordered.startAfter(cursor.at, cursor.id);
    } catch {
      throw new FirebaseRepositoryError("INPUT_INVALID");
    }
  }

  return ordered.limit(page.limit + 1);
}

export function pageResult<TSchema extends v.GenericSchema>(
  schema: TSchema,
  documents: readonly QueryDocumentSnapshot[],
  field: string,
  page: PageInput,
  scope: string,
) {
  const visible = documents.slice(0, page.limit);
  const last = visible.at(-1);
  const items = visible.map((document) => readDocument(schema, document));
  let nextCursor: string | null = null;

  if (documents.length > page.limit && last) {
    const at = v.safeParse(millisecondsSchema, last.get(field));

    if (!at.success) throw new FirebaseRepositoryError("DATA_INVALID");
    nextCursor = Buffer.from(JSON.stringify({ at: at.output, id: last.id, scope })).toString(
      "base64url",
    );
  }

  return { items, nextCursor };
}
