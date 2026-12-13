import type { DocumentReference, Query } from "firebase-admin/firestore";
import type {
  FirestoreRoomDocument,
  FirestoreRoomMembershipDocument,
  FirestoreRoomParticipantDocument,
} from "../schemas/firestore-room.schema.js";
import type { FirestoreDocumentSnapshotLike } from "./firebase.js";

export type {
  FirestoreRoomDocument,
  FirestoreRoomMembershipDocument,
  FirestoreRoomParticipantDocument,
} from "../schemas/firestore-room.schema.js";

export type RoomFirestoreDocRefLike = { id: string; path: string };

export type RoomFirestoreQueryLike = {
  get(): Promise<{ docs: readonly FirestoreDocumentSnapshotLike[] }>;
};

export type RoomFirestoreWrite =
  | FirestoreRoomDocument
  | FirestoreRoomParticipantDocument
  | FirestoreRoomMembershipDocument;

export type RoomFirestoreTransaction<TRef, TQuery> = {
  get: {
    (ref: TRef): Promise<FirestoreDocumentSnapshotLike>;
    (query: TQuery): Promise<{ docs: readonly FirestoreDocumentSnapshotLike[] }>;
  };
  set(ref: TRef, data: RoomFirestoreWrite): void;
  delete(ref: TRef): void;
};

export type RoomFirestoreClient<
  TRef extends RoomFirestoreDocRefLike = DocumentReference,
  TQuery extends RoomFirestoreQueryLike = Query,
> = {
  doc(path: string): TRef;
  collection(path: string): TQuery;
  runTransaction<T>(
    callback: (transaction: RoomFirestoreTransaction<NoInfer<TRef>, NoInfer<TQuery>>) => Promise<T>,
  ): Promise<T>;
};
