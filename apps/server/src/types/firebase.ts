import type { DataSnapshot, OnDisconnect, Reference } from "firebase-admin/database";
import type {
  DocumentReference,
  DocumentSnapshot,
  FieldPath,
  Query,
} from "firebase-admin/firestore";
import type { BlockRecord, ConversationRecord, FriendshipRecord } from "./domain.js";
import type { FirestoreMessageDocument } from "../schemas/firestore-chat.schema.js";
import type {
  FirestoreBlockDocument,
  FirestoreConversationDocument,
  FirestoreConversationFriendshipLock,
  FirestoreFriendshipDocument,
  FirestoreReportDocument,
} from "../schemas/firestore-social.schema.js";
import type {
  FirestoreActiveSparkPointer,
  FirestoreDecisionDocument,
  FirestoreSparkDocument,
} from "../schemas/firestore-spark.schema.js";
import type {
  RealtimePresenceRecord,
  RealtimeQueueRecord,
} from "../schemas/realtime-database.schema.js";
import type { Clock } from "./runtime.js";

export type {
  FirestoreBlockDocument,
  FirestoreConversationDocument,
  FirestoreConversationFriendshipLock,
  FirestoreFriendshipDocument,
  FirestoreReportDocument,
} from "../schemas/firestore-social.schema.js";

export type {
  FirestoreActiveSparkPointer,
  FirestoreDecisionDocument,
  FirestoreSparkDocument,
} from "../schemas/firestore-spark.schema.js";

export type { FirestoreMessageDocument } from "../schemas/firestore-chat.schema.js";

export type {
  RealtimePresenceRecord,
  RealtimeQueueRecord,
} from "../schemas/realtime-database.schema.js";

export type FirestoreDocumentSnapshotLike = Pick<DocumentSnapshot, "exists" | "id" | "data">;

export type RealtimeChildSnapshot = Pick<DataSnapshot, "exists" | "key" | "val">;

export type RealtimeCollectionSnapshot = RealtimeChildSnapshot & {
  forEach(action: (child: RealtimeChildSnapshot) => boolean | void): boolean;
};

export type RealtimeTransactionUpdate = NonNullable<Parameters<Reference["transaction"]>[0]>;

export type RealtimeReferenceClient = {
  get(): Promise<RealtimeCollectionSnapshot>;
  set(value: RealtimeStoredRecord): Promise<void>;
  remove(): Promise<void>;
  onDisconnect(): Pick<OnDisconnect, "remove" | "cancel">;
  transaction(
    transactionUpdate: RealtimeTransactionUpdate,
    onComplete?: undefined,
    applyLocally?: boolean,
  ): Promise<{ committed: boolean }>;
};

export type RealtimeDatabaseClient = {
  ref(path?: string): RealtimeReferenceClient;
};

export type RealtimeQueueRepositoryOptions = {
  clock?: Clock | undefined;
  queueEntryTtlMs?: number | undefined;
};

export type RealtimeStoredRecord = RealtimeQueueRecord | RealtimePresenceRecord;

export type FirestoreSparkWriteRecord =
  | FirestoreSparkDocument
  | FirestoreActiveSparkPointer
  | FirestoreDecisionDocument;

export type FirestoreSocialWriteRecord =
  | FirestoreFriendshipDocument
  | FirestoreBlockDocument
  | FirestoreConversationDocument
  | FirestoreConversationFriendshipLock
  | FirestoreReportDocument;

export type FirestoreSocialSnapshotLike = FirestoreDocumentSnapshotLike;

export type SparkFirestoreDocRefLike = {
  get(): Promise<FirestoreDocumentSnapshotLike>;
};

export type SparkFirestoreClient<TDocRef extends SparkFirestoreDocRefLike = DocumentReference> = {
  collection(name: string): {
    doc(id: string): TDocRef;
  };
  runTransaction<T>(
    updateFunction: (transaction: {
      get(ref: TDocRef): Promise<FirestoreDocumentSnapshotLike>;
      set(ref: TDocRef, data: FirestoreSparkWriteRecord): void;
      delete(ref: TDocRef): void;
    }) => Promise<T>,
  ): Promise<T>;
};

export type FirestoreSparkRepositoryOptions = {
  decisionWindowSeconds?: number | undefined;
};

export type DecisionFirestoreClient<TDocRef = DocumentReference, TQuery = Query> = {
  collection(name: string): {
    doc(id: string): TDocRef;
    where(field: "spark_id", opStr: "==", value: string): TQuery;
  };
  runTransaction<T>(
    updateFunction: (transaction: {
      get: {
        (ref: TDocRef): Promise<FirestoreDocumentSnapshotLike>;
        (query: TQuery): Promise<{ docs: readonly FirestoreDocumentSnapshotLike[] }>;
      };
      set(ref: TDocRef, data: FirestoreDecisionDocument): void;
    }) => Promise<T>,
  ): Promise<T>;
};

export type BlockFirestoreQueryLike = {
  get(): Promise<{ docs: readonly FirestoreDocumentSnapshotLike[] }>;
};

export type BlockFirestoreClient<
  TDocRef = DocumentReference,
  TQuery extends BlockFirestoreQueryLike = Query,
> = {
  collection(name: string): {
    doc(id: string): TDocRef;
    where(field: "blocker_id" | "blocked_id", opStr: "==", value: string): TQuery;
  };
  getAll(...refs: readonly TDocRef[]): Promise<readonly FirestoreDocumentSnapshotLike[]>;
  runTransaction<T>(
    updateFunction: (transaction: {
      get(ref: TDocRef): Promise<FirestoreDocumentSnapshotLike>;
      set(ref: TDocRef, data: FirestoreBlockDocument): void;
      delete(ref: TDocRef): void;
    }) => Promise<T>,
  ): Promise<T>;
};

export type FriendshipFirestoreDocRefLike = {
  get(): Promise<FirestoreDocumentSnapshotLike>;
};

export type FriendshipFirestoreQueryLike = {
  get(): Promise<{ docs: readonly FirestoreDocumentSnapshotLike[] }>;
};

export type FriendshipFirestoreClient<
  TDocRef extends FriendshipFirestoreDocRefLike = DocumentReference,
  TQuery extends FriendshipFirestoreQueryLike = Query,
> = {
  collection(name: string): {
    doc(id: string): TDocRef;
    where(field: "user_low" | "user_high", opStr: "==", value: string): TQuery;
  };
  runTransaction<T>(
    updateFunction: (transaction: {
      get(ref: TDocRef): Promise<FirestoreDocumentSnapshotLike>;
      set(ref: TDocRef, data: FirestoreFriendshipDocument): void;
    }) => Promise<T>,
  ): Promise<T>;
};

export type ConversationFirestoreDocRefLike = {
  get(): Promise<FirestoreDocumentSnapshotLike>;
};

export type ConversationFirestoreQueryLike = {
  get(): Promise<{ docs: readonly FirestoreDocumentSnapshotLike[] }>;
};

export type ConversationFirestoreClient<
  TDocRef extends ConversationFirestoreDocRefLike = DocumentReference,
  TQuery extends ConversationFirestoreQueryLike = Query,
> = {
  collection(name: string): {
    doc(id: string): TDocRef;
    where(field: "user_low" | "user_high", opStr: "==", value: string): TQuery;
  };
  runTransaction<T>(
    updateFunction: (transaction: {
      get(ref: TDocRef): Promise<FirestoreDocumentSnapshotLike>;
      set(
        ref: TDocRef,
        data: FirestoreConversationDocument | FirestoreConversationFriendshipLock,
      ): void;
    }) => Promise<T>,
  ): Promise<T>;
};

export type ReportFirestoreDocRefLike = {
  get(): Promise<FirestoreDocumentSnapshotLike>;
};

export type ReportFirestoreQueryLike = {
  get(): Promise<{ docs: readonly FirestoreDocumentSnapshotLike[] }>;
};

export type ReportFirestoreClient<
  TDocRef extends ReportFirestoreDocRefLike = DocumentReference,
  TQuery extends ReportFirestoreQueryLike = Query,
> = {
  collection(name: string): {
    doc(id: string): TDocRef;
    where(field: "reporter_id", opStr: "==", value: string): TQuery;
  };
  runTransaction<T>(
    updateFunction: (transaction: {
      get(ref: TDocRef): Promise<FirestoreDocumentSnapshotLike>;
      set(ref: TDocRef, data: FirestoreReportDocument): void;
    }) => Promise<T>,
  ): Promise<T>;
};

export type SocialTransactionsFirestoreClient<TDocRef = DocumentReference> = {
  collection(name: string): {
    doc(id: string): TDocRef;
  };
  runTransaction<T>(
    updateFunction: (transaction: {
      get(ref: TDocRef): Promise<FirestoreDocumentSnapshotLike>;
      set(ref: TDocRef, data: FirestoreSocialWriteRecord): void;
    }) => Promise<T>,
  ): Promise<T>;
};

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

export type AtomicFriendshipOutcome =
  | {
      ok: true;
      createdFriendship: boolean;
      friendship: FriendshipRecord;
      createdConversation: boolean;
      conversation: ConversationRecord;
    }
  | { ok: false; reason: "PAIR_BLOCKED" };

export type AtomicBlockOutcome = {
  createdBlock: boolean;
  block: BlockRecord;
  removedFriendship: FriendshipRecord | null;
};
