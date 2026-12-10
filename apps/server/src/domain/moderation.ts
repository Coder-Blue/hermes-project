export type ReportCategory =
  | "harassment"
  | "inappropriate_media"
  | "underage_suspicion"
  | "spam"
  | "other";

export type ReportStatus = "open" | "reviewing" | "resolved";

export interface ReportRecord {
  readonly id: string;
  readonly reporterId: string;
  readonly reportedId: string;
  readonly sparkId: string | null;
  readonly category: ReportCategory;
  readonly description: string;
  readonly status: ReportStatus;
  readonly createdAt: string;
}
