export type ReportDateFilters = { from?: string | string[]; to?: string | string[] };

export function isReportDate(date: unknown): date is string {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(date + "T00:00:00Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().startsWith(date);
}

export function reportPeriod(
  input: ReportDateFilters,
  now = new Date(),
  fiscalYear?: { starts_on: string; ends_on: string },
) {
  const today = now.toISOString().slice(0, 10);
  return {
    from: isReportDate(input.from) ? input.from : fiscalYear?.starts_on ?? today.slice(0, 4) + "-01-01",
    to: isReportDate(input.to) ? input.to : fiscalYear?.ends_on ?? today,
  };
}

export function vatReportPeriod(period: { from: string; to: string }, firstVatDay?: string | null) {
  return {
    from: firstVatDay && firstVatDay > period.from ? firstVatDay : period.from,
    to: period.to,
  };
}
