import type {
  DATE_MATCHABLE_FIELDS,
  GENDERS,
  SMOKING_HABITS,
  SMOKING_PREFERENCES,
} from "../domain/profile.js";
import type { REPORT_CATEGORIES } from "../domain/social.js";

export type AuthPrincipal = {
  uid: string;
  email: string | null;
  phoneNumber: string | null;
  signInProvider: string;
};

export type TokenVerifier = {
  verifyIdToken(idToken: string): Promise<AuthPrincipal | null>;
};

export type UserRecord = {
  id: string;
  email: string | null;
  phoneNumber: string | null;
  signInProvider: string;
  displayName: string | null;
  birthDate: string | null;
  isSuspended: boolean;
  createdAt: string;
  updatedAt: string;
};

export type PublicUser = {
  id: string;
  email: string | null;
  phoneNumber: string | null;
  signInProvider: string;
  displayName: string | null;
  isAgeVerified: boolean;
  isSuspended: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Gender = (typeof GENDERS)[number];

export type SmokingHabit = (typeof SMOKING_HABITS)[number];

export type SmokingPreference = (typeof SMOKING_PREFERENCES)[number];

export type DateMatchableField = (typeof DATE_MATCHABLE_FIELDS)[number];

export type AgeRange = {
  min: number;
  max: number;
};

export type DatePreferences = {
  ageRange: AgeRange | null;
  genders: Gender[];
  languages: string[];
  interests: string[];
  smoking: SmokingPreference | null;
};

export type DateModeSettings = {
  enabled: boolean;
  matchableFields: DateMatchableField[];
  preferences: DatePreferences;
};

export type UserProfile = {
  userId: string;
  bio: string | null;
  avatarUrl: string | null;
  gender: Gender | null;
  languages: string[];
  interests: string[];
  smoking: SmokingHabit | null;
  dateMode: DateModeSettings;
  createdAt: string;
  updatedAt: string;
};

export type DatePreferencesPatch = {
  ageRange?: AgeRange | null | undefined;
  genders?: Gender[] | undefined;
  languages?: string[] | undefined;
  interests?: string[] | undefined;
  smoking?: SmokingPreference | null | undefined;
};

export type DateModePatch = {
  enabled?: boolean | undefined;
  matchableFields?: DateMatchableField[] | undefined;
  preferences?: DatePreferencesPatch | undefined;
};

export type ProfilePatch = {
  bio?: string | null | undefined;
  avatarUrl?: string | null | undefined;
  gender?: Gender | null | undefined;
  languages?: string[] | undefined;
  interests?: string[] | undefined;
  smoking?: SmokingHabit | null | undefined;
  dateMode?: DateModePatch | undefined;
};

export type IdGenerator = () => string;

export type QueueEntry = {
  userId: string;
  joinedAt: string;
  dateMode: boolean;
};

export type UserPresence = {
  userId: string;
  online: boolean;
  updatedAt: string;
  expiresAt: string;
};

export type SparkState = "matched" | "active" | "ended" | "cancelled";

export type SparkSession = {
  id: string;
  userA: string;
  userB: string;
  dateMode: boolean;
  state: SparkState;
  createdAt: string;
  endedAt: string | null;
  endedBy: string | null;
  endReason: string | null;
};

export type PublicSparkSession = {
  id: string;
  userA: string;
  userB: string;
  dateMode: boolean;
  state: SparkState;
  createdAt: string;
  endedAt: string | null;
};

export type LeaveCooldownState = {
  consecutiveImmediateLeaves: number;
  cooldownUntilMs: number | null;
};

export type DecisionChoice = "accept" | "decline";

export type ConnectDecisionRecord = {
  sparkId: string;
  userId: string;
  decision: DecisionChoice;
  decidedAt: string;
};

export type PublicDecisionReceipt = {
  sparkId: string;
  decision: DecisionChoice;
  decidedAt: string;
};

export type DecisionEligibilityResult =
  | { ok: true; deadlineIso: string }
  | { ok: false; reason: "SPARK_NOT_ENDED" | "DECISION_WINDOW_CLOSED" };

export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

export type CanonicalUserPair = {
  userLow: string;
  userHigh: string;
  pairId: string;
};

export type FriendshipRecord = {
  id: string;
  userLow: string;
  userHigh: string;
  createdAt: string;
  removedAt: string | null;
};

export type BlockRecord = {
  blockerId: string;
  blockedId: string;
  createdAt: string;
};

export type ConversationRecord = {
  id: string;
  friendshipId: string;
  userLow: string;
  userHigh: string;
  createdAt: string;
  lastMessageAt: string | null;
};

export type MessageRecord = {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  sentAt: string;
  deliveredAt: string | null;
  readAt: string | null;
};

export type MessageCursor = {
  sentAt: string;
  messageId: string;
};

export type ApplyDeliveryOutcome =
  | { ok: true; message: MessageRecord; changed: boolean }
  | { ok: false; reason: "CANNOT_ACKNOWLEDGE_OWN_MESSAGE" };

export type ApplyReadOutcome =
  | { ok: true; message: MessageRecord; changed: boolean }
  | { ok: false; reason: "CANNOT_READ_OWN_MESSAGE" };

export type FriendUser = {
  id: string;
  displayName: string | null;
};

export type ReportStatus = "open" | "reviewing" | "resolved" | "dismissed";

export type ReportRecord = {
  id: string;
  reporterId: string;
  reportedUserId: string;
  sparkId: string | null;
  category: ReportCategory;
  description: string;
  status: ReportStatus;
  createdAt: string;
};

export type CallState = "ringing" | "accepted" | "declined" | "missed" | "ended";

export type CallEndReason =
  | "completed"
  | "cancelled"
  | "declined"
  | "missed"
  | "blocked"
  | "unfriended";

export type DirectCallRecord = {
  id: string;
  callerId: string;
  calleeId: string;
  state: CallState;
  createdAt: string;
  ringExpiresAt: string;
  acceptedAt: string | null;
  endedAt: string | null;
  endedBy: string | null;
  endReason: CallEndReason | null;
};

export type DomainEvent =
  | {
      type: "friendship.created";
      friendshipId: string;
      conversationId: string;
      userIds: [string, string];
      occurredAt: string;
    }
  | {
      type: "friend.removed";
      friendshipId: string;
      userIds: [string, string];
      removedBy: string;
      reason: "unfriended" | "blocked";
      occurredAt: string;
    }
  | {
      type: "chat.message.sent";
      conversationId: string;
      message: MessageRecord;
      recipientId: string;
      occurredAt: string;
    }
  | {
      type: "chat.delivered";
      conversationId: string;
      messageIds: string[];
      deliveredTo: string;
      deliveredAt: string;
    }
  | {
      type: "chat.read";
      conversationId: string;
      messageIds: string[];
      readBy: string;
      readAt: string;
    }
  | {
      type: "room.participant.joined";
      roomId: string;
      userId: string;
      role: RoomParticipantRole;
      recipientIds: string[];
      occurredAt: string;
    }
  | {
      type: "room.participant.left";
      roomId: string;
      userId: string;
      reason: Extract<RoomLeaveReason, "left" | "blocked">;
      nextOwnerId: string | null;
      recipientIds: string[];
      occurredAt: string;
    }
  | {
      type: "room.ended";
      roomId: string;
      endedBy: string;
      recipientIds: string[];
      occurredAt: string;
    }
  | {
      type: "call.invited";
      call: DirectCallRecord;
      recipientIds: [string, string];
      occurredAt: string;
    }
  | {
      type: "call.accepted";
      call: DirectCallRecord;
      recipientIds: [string, string];
      occurredAt: string;
    }
  | {
      type: "call.declined";
      call: DirectCallRecord;
      recipientIds: [string, string];
      occurredAt: string;
    }
  | {
      type: "call.missed";
      call: DirectCallRecord;
      recipientIds: [string, string];
      occurredAt: string;
    }
  | {
      type: "call.ended";
      call: DirectCallRecord;
      recipientIds: [string, string];
      occurredAt: string;
    }
  | {
      type: "spark.ended";
      sparkId: string;
      endedBy: string;
      reason: "completed" | "skipped" | "blocked";
      recipientIds: [string, string];
      occurredAt: string;
    };

export type RoomState = "created" | "active" | "ended";

export type RoomParticipantRole = "owner" | "member";

export type RoomLeaveReason = "left" | "blocked" | "room_ended";

export type RoomRecord = {
  id: string;
  ownerId: string | null;
  title: string | null;
  state: RoomState;
  maxParticipants: number;
  createdAt: string;
  endedAt: string | null;
  endedBy: string | null;
};

export type RoomParticipantRecord = {
  roomId: string;
  userId: string;
  role: RoomParticipantRole;
  joinedAt: string;
  leftAt: string | null;
  leaveReason: RoomLeaveReason | null;
};

export type RoomJoinEvaluation =
  | { ok: true; alreadyJoined: boolean }
  | { ok: false; reason: "ROOM_ENDED" | "ROOM_FULL" };
