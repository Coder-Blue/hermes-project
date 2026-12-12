import type { DocumentReference, FieldPath } from "firebase-admin/firestore";
import type { FirestoreMessageDocument } from "../schemas/firestore-chat.schema.js";
import type { FirestoreDocumentSnapshotLike } from "./firebase.js";

export type MessageFirestoreDocRefLike = { id: string; path: string };

export type MessageFirestoreQueryLike = {
  where(field: string, operator: "==", value: string): MessageFirestoreQueryLike;
  orderBy(field: string | FieldPath, direction: "desc"): MessageFirestoreQueryLike;
  startAfter(...values: string[]): MessageFirestoreQueryLike;
  limit(count: number): MessageFirestoreQueryLike;
  get(): Promise<{ docs: readonly FirestoreDocumentSnapshotLike[]; size: number }>;
};

export type MessageFirestoreClient<TRef extends MessageFirestoreDocRefLike = DocumentReference> = {
  doc(path: string): TRef;
  collection(path: string): MessageFirestoreQueryLike;
  getAll(...refs: NoInfer<TRef>[]): Promise<FirestoreDocumentSnapshotLike[]>;
  runTransaction<T>(
    callback: (transaction: {
      get(ref: NoInfer<TRef>): Promise<FirestoreDocumentSnapshotLike>;
      getAll(...refs: NoInfer<TRef>[]): Promise<FirestoreDocumentSnapshotLike[]>;
      create(ref: NoInfer<TRef>, data: FirestoreMessageDocument): void;
      set(ref: NoInfer<TRef>, data: FirestoreMessageDocument): void;
      update(ref: NoInfer<TRef>, data: { last_message_at: string }): void;
    }) => Promise<T>,
  ): Promise<T>;
};
