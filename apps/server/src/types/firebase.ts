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

export type {
  RealtimePresenceRecord,
  RealtimeQueueRecord,
} from "../schemas/realtime-database.schema.js";

export type { FirestoreDocumentSnapshotLike } from "../repositories/firebase/firestore-boundary.js";

export type {
  RealtimeChildSnapshot,
  RealtimeCollectionSnapshot,
  RealtimeDatabaseClient,
  RealtimeQueueRepositoryOptions,
  RealtimeReferenceClient,
  RealtimeTransactionUpdate,
} from "../repositories/firebase/queue-repository.js";

export type { RealtimeStoredRecord } from "../repositories/firebase/realtime-records.js";

export type {
  FirestoreSocialSnapshotLike,
  FirestoreSocialWriteRecord,
} from "../repositories/firebase/social-documents.js";

export type {
  AtomicBlockOutcome,
  AtomicFriendshipOutcome,
  SocialTransactionsFirestoreClient,
} from "../repositories/firebase/social-transactions.js";

export type {
  FirestoreSparkRepositoryOptions,
  SparkFirestoreClient,
  SparkFirestoreDocRefLike,
} from "../repositories/firebase/spark-repository.js";

export type { FirestoreSparkWriteRecord } from "../repositories/firebase/spark-documents.js";

export type { DecisionFirestoreClient } from "../repositories/firebase/decision-repository.js";

export type {
  BlockFirestoreClient,
  BlockFirestoreQueryLike,
} from "../repositories/firebase/block-repository.js";

export type {
  ConversationFirestoreClient,
  ConversationFirestoreDocRefLike,
  ConversationFirestoreQueryLike,
} from "../repositories/firebase/conversation-repository.js";

export type {
  FriendshipFirestoreClient,
  FriendshipFirestoreDocRefLike,
  FriendshipFirestoreQueryLike,
} from "../repositories/firebase/friendship-repository.js";

export type {
  ReportFirestoreClient,
  ReportFirestoreDocRefLike,
  ReportFirestoreQueryLike,
} from "../repositories/firebase/report-repository.js";
