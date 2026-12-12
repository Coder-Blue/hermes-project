import type { AuthPrincipal, CallEndReason, DirectCallRecord, IdGenerator } from "./domain.js";
import type {
  BlockRepository,
  CallRepository,
  FriendshipRepository,
  UserRepository,
} from "./repositories.js";
import type { Clock, IdempotencyStore } from "./runtime.js";
import type { DomainEventPublisher } from "./services.js";

export type CallFailureReason =
  | "ACCOUNT_SUSPENDED"
  | "AGE_VERIFICATION_REQUIRED"
  | "CANNOT_CALL_SELF"
  | "USER_NOT_FOUND"
  | "PAIR_BLOCKED"
  | "NOT_FRIENDS"
  | "FRIENDSHIP_INACTIVE"
  | "CALLER_BUSY"
  | "CALLEE_BUSY"
  | "CALL_ALREADY_EXISTS"
  | "CALL_NOT_FOUND"
  | "NOT_CALL_PARTICIPANT"
  | "NOT_CALL_CALLEE"
  | "CALL_NOT_RINGING"
  | "CALL_MISSED"
  | "CALL_ALREADY_ENDED"
  | "IDEMPOTENCY_KEY_REUSED";

export type GetActiveCallResult =
  | { ok: true; call: DirectCallRecord | null }
  | { ok: false; reason: CallFailureReason };

export type CallMutationResult =
  | { ok: true; call: DirectCallRecord }
  | { ok: false; reason: CallFailureReason };

export type CallServiceDependencies = {
  users: UserRepository;
  friendships: FriendshipRepository;
  blocks: BlockRepository;
  calls: CallRepository;
  idempotency: IdempotencyStore;
  clock: Clock;
  idGenerator: IdGenerator;
  ringTimeoutSeconds?: number | undefined;
  onEvent?: DomainEventPublisher | undefined;
};

export type CallService = {
  getActiveCall(principal: AuthPrincipal): Promise<GetActiveCallResult>;
  getCall(principal: AuthPrincipal, callId: string): Promise<CallMutationResult>;
  inviteCall(
    principal: AuthPrincipal,
    params: { calleeId: string; idempotencyKey: string },
  ): Promise<CallMutationResult>;
  acceptCall(principal: AuthPrincipal, callId: string): Promise<CallMutationResult>;
  declineCall(principal: AuthPrincipal, callId: string): Promise<CallMutationResult>;
  endCall(principal: AuthPrincipal, callId: string): Promise<CallMutationResult>;
  endActiveBetweenUsers(
    userA: string,
    userB: string,
    endedBy: string,
    reason: Extract<CallEndReason, "blocked" | "unfriended">,
  ): Promise<DirectCallRecord | null>;
  sweepExpiredCalls(): Promise<number>;
  startSweepTimer(intervalMs?: number): void;
  stopSweepTimer(): void;
};
