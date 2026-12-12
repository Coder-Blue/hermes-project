import type {
  BlockRecord,
  ConnectDecisionRecord,
  ConversationRecord,
  FriendshipRecord,
  MessageCursor,
  MessageRecord,
  QueueEntry,
  ReportRecord,
  SparkSession,
  UserPresence,
  UserProfile,
  UserRecord,
} from "./domain.js";

export type UserSaveResult = { ok: true } | { ok: false; reason: "BIRTH_DATE_IMMUTABLE" };

export type UserRepository = {
  findById(id: string): Promise<UserRecord | null>;
  findByIds(ids: readonly string[]): Promise<UserRecord[]>;
  save(user: UserRecord): Promise<UserSaveResult>;
};

export type ProfileRepository = {
  findByUserId(userId: string): Promise<UserProfile | null>;
  findByUserIds(userIds: readonly string[]): Promise<UserProfile[]>;
  save(profile: UserProfile): Promise<void>;
};

export type QueueListOptions = {
  dateMode?: boolean | undefined;
};

export type QueueRepository = {
  enqueue(entry: QueueEntry): Promise<void>;
  dequeue(userId: string): Promise<boolean>;
  claim(userId: string): Promise<boolean>;
  listWaiting(options?: QueueListOptions): Promise<QueueEntry[]>;
  setPresence(presence: UserPresence): Promise<void>;
  getPresence(userId: string): Promise<UserPresence | null>;
};

export type CreateSparkResult =
  | { ok: true }
  | { ok: false; reason: "SPARK_ALREADY_ACTIVE" | "ALREADY_EXISTS" };

export type SparkRepository = {
  findById(id: string): Promise<SparkSession | null>;
  findActiveByUserId(userId: string): Promise<SparkSession | null>;
  create(session: SparkSession): Promise<CreateSparkResult>;
  save(session: SparkSession): Promise<void>;
  endActiveBetweenUsers(
    userA: string,
    userB: string,
    endedBy: string,
    endReason: string,
    endedAt: string,
  ): Promise<SparkSession | null>;
};

export type SaveDecisionResult =
  | { ok: true; record: ConnectDecisionRecord }
  | { ok: false; existing: ConnectDecisionRecord };

export type DecisionRepository = {
  findBySparkAndUser(sparkId: string, userId: string): Promise<ConnectDecisionRecord | null>;
  listBySparkId(sparkId: string): Promise<ConnectDecisionRecord[]>;
  saveOnce(record: ConnectDecisionRecord): Promise<SaveDecisionResult>;
};

export type CreateFriendshipResult = {
  created: boolean;
  friendship: FriendshipRecord;
};

export type FriendshipRepository = {
  findByUsers(userA: string, userB: string): Promise<FriendshipRecord | null>;
  listByUserId(userId: string): Promise<FriendshipRecord[]>;
  createIfAbsent(friendship: FriendshipRecord): Promise<CreateFriendshipResult>;
  removeBetweenUsers(
    userA: string,
    userB: string,
    removedAt: string,
  ): Promise<FriendshipRecord | null>;
};

export type BlockCreateResult = {
  created: boolean;
  record: BlockRecord;
};

export type BlockRepository = {
  isBlocked(userA: string, userB: string): Promise<boolean>;
  listBlockedByUser(blockerId: string): Promise<BlockRecord[]>;
  block(record: BlockRecord): Promise<BlockCreateResult>;
  unblock(blockerId: string, blockedId: string): Promise<boolean>;
};

export type CreateConversationResult = {
  created: boolean;
  conversation: ConversationRecord;
};

export type ConversationRepository = {
  findById(id: string): Promise<ConversationRecord | null>;
  findByFriendshipId(friendshipId: string): Promise<ConversationRecord | null>;
  listByUserId(userId: string): Promise<ConversationRecord[]>;
  createIfAbsent(conversation: ConversationRecord): Promise<CreateConversationResult>;
  touchLastMessage(id: string, lastMessageAt: string): Promise<void>;
};

export type MessagePage = {
  items: MessageRecord[];
  nextCursor: string | null;
};

export type ListMessagesQuery = {
  conversationId: string;
  limit: number;
  cursor?: MessageCursor | undefined;
};

export type MarkMessagesReceiptResult = {
  messages: MessageRecord[];
  changedIds: string[];
};

export type MessageRepository = {
  create(message: MessageRecord): Promise<void>;
  findById(conversationId: string, messageId: string): Promise<MessageRecord | null>;
  findByIds(conversationId: string, messageIds: readonly string[]): Promise<MessageRecord[]>;
  listByConversation(query: ListMessagesQuery): Promise<MessagePage>;
  markDelivered(
    conversationId: string,
    messageIds: readonly string[],
    recipientId: string,
    deliveredAt: string,
  ): Promise<MarkMessagesReceiptResult>;
  markRead(
    conversationId: string,
    messageIds: readonly string[],
    recipientId: string,
    readAt: string,
  ): Promise<MarkMessagesReceiptResult>;
};

export type ReportRepository = {
  create(report: ReportRecord): Promise<void>;
  findById(id: string): Promise<ReportRecord | null>;
  listByReporterId(reporterId: string): Promise<ReportRecord[]>;
};
