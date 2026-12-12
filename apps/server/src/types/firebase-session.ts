import type { DirectCallRecord } from "./domain.js";
import type { AtomicBlockOutcome } from "./firebase.js";
import type { LeaveRoomRepoResult } from "./repositories.js";

export type AtomicSessionBlockOutcome = AtomicBlockOutcome & {
  evictedRooms: Extract<LeaveRoomRepoResult, { ok: true }>[];
  endedCall: DirectCallRecord | null;
};
