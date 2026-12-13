import type { DocumentReference, FieldPath } from "firebase-admin/firestore";
import type {
  FirestoreActiveCallPointer,
  FirestoreCallDocument,
} from "../schemas/firestore-call.schema.js";
import type { FirestoreDocumentSnapshotLike } from "./firebase.js";

export type {
  FirestoreActiveCallPointer,
  FirestoreCallDocument,
} from "../schemas/firestore-call.schema.js";

export type CallFirestoreRefLike = { id: string; path: string };

export type CallFirestoreQueryLike = {
  where(field: string, operator: "==" | "<=", value: string): CallFirestoreQueryLike;
  orderBy(field: string | FieldPath, direction: "asc"): CallFirestoreQueryLike;
  get(): Promise<{ docs: readonly FirestoreDocumentSnapshotLike[] }>;
};

export type CallFirestoreTransaction<TRef extends CallFirestoreRefLike> = {
  get(ref: NoInfer<TRef>): Promise<FirestoreDocumentSnapshotLike>;
  getAll(...refs: NoInfer<TRef>[]): Promise<FirestoreDocumentSnapshotLike[]>;
  set(ref: NoInfer<TRef>, data: FirestoreCallDocument | FirestoreActiveCallPointer): void;
  delete(ref: NoInfer<TRef>): void;
};

export type CallFirestoreClient<TRef extends CallFirestoreRefLike = DocumentReference> = {
  doc(path: string): TRef;
  collection(path: string): CallFirestoreQueryLike;
  getAll(...refs: NoInfer<TRef>[]): Promise<FirestoreDocumentSnapshotLike[]>;
  runTransaction<T>(
    callback: (transaction: CallFirestoreTransaction<NoInfer<TRef>>) => Promise<T>,
  ): Promise<T>;
};
