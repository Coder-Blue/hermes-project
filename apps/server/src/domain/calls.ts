export type DirectCallState = "ringing" | "accepted" | "declined" | "missed" | "ended";

export interface DirectCallRecord {
  readonly id: string;
  readonly callerId: string;
  readonly calleeId: string;
  readonly state: DirectCallState;
  readonly createdAt: string;
  readonly answeredAt: string | null;
  readonly endedAt: string | null;
}
