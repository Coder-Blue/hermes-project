import type { ReportRecord } from "../domain/social.js";

export type ReportRepository = {
  create(report: ReportRecord): Promise<void>;
  findById(id: string): Promise<ReportRecord | null>;
  listByReporterId(reporterId: string): Promise<ReportRecord[]>;
};

function cloneReport(record: ReportRecord): ReportRecord {
  return { ...record };
}

export function createInMemoryReportRepository(
  initialReports: readonly ReportRecord[] = [],
): ReportRepository {
  const store = new Map<string, ReportRecord>(
    initialReports.map((item) => [item.id, cloneReport(item)]),
  );

  return {
    async create(report: ReportRecord): Promise<void> {
      store.set(report.id, cloneReport(report));
    },

    async findById(id: string): Promise<ReportRecord | null> {
      const found = store.get(id);

      return found === undefined ? null : cloneReport(found);
    },

    async listByReporterId(reporterId: string): Promise<ReportRecord[]> {
      return [...store.values()]
        .filter((item) => item.reporterId === reporterId)
        .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map(cloneReport);
    },
  };
}
