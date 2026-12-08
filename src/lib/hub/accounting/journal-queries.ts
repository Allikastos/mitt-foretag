import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../supabase.ts";
import { buildAccountingReports, type ReportPeriod } from "./reports.ts";

type Client = SupabaseClient<Database>;
type QueryError = { code?: string; message?: string } | null;

export async function fetchAll<T>(fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: QueryError }>) {
  const result: T[] = [];
  for (let from = 0; ; from += 1000) {
    const page = await fetchPage(from, from + 999);
    if (page.error) throw page.error;
    const rows = page.data ?? [];
    result.push(...rows);
    if (rows.length < 1000) return result;
  }
}

export async function readReports(supabase: Client, organizationId: string, period: ReportPeriod) {
  const [accounts, entries, fiscalYears] = await Promise.all([
    fetchAll((from, to) => supabase.from("accounting_accounts").select("account_number, name, kind").eq("organization_id", organizationId).order("account_number").range(from, to)),
    fetchAll((from, to) => supabase.from("journal_entries").select("id, posted_on, journal_series, journal_number, description, posting_rule_id").eq("organization_id", organizationId).lte("posted_on", period.to).order("posted_on").order("journal_number").order("id").range(from, to)),
    supabase.from("fiscal_years").select("starts_on, ends_on").eq("organization_id", organizationId).lte("starts_on", period.to).gte("ends_on", period.to).maybeSingle(),
  ]);
  if (fiscalYears.error) throw fiscalYears.error;
  const lines = await fetchAll((from, to) => supabase.from("journal_lines").select("journal_entry_id, account_number, debit_minor, credit_minor").eq("organization_id", organizationId).order("created_at").order("id").range(from, to));
  return buildAccountingReports({
    accounts: accounts.map((row) => ({ accountNumber: row.account_number, name: row.name, kind: row.kind })),
    entries: entries.map((row) => ({ id: row.id, postedOn: row.posted_on, series: row.journal_series, number: row.journal_number, description: row.description, postingRuleId: row.posting_rule_id ?? undefined })),
    lines: lines.map((row) => ({ entryId: row.journal_entry_id, accountNumber: row.account_number, debitMinor: row.debit_minor, creditMinor: row.credit_minor })),
    period,
    fiscalYearStart: fiscalYears.data?.starts_on ?? null,
  });
}

export function readActiveAccounts(supabase: Client, organizationId: string) {
  return fetchAll((first, last) => supabase.from("accounting_accounts")
    .select("account_number, name, kind").eq("organization_id", organizationId).eq("is_active", true)
    .order("account_number").range(first, last));
}

export function readJournalLines(supabase: Client, organizationId: string, entryId: string) {
  return fetchAll((first, last) => supabase.from("journal_lines")
    .select("id, account_number, description, debit_minor, credit_minor, vat_classification, vat_code_id")
    .eq("organization_id", organizationId).eq("journal_entry_id", entryId)
    .order("created_at").order("account_number").order("id").range(first, last));
}

export function readAccountTransactions(supabase: Client, organizationId: string, accountNumber: string, period: ReportPeriod) {
  return fetchAll((first, last) => supabase.from("journal_lines")
    .select("id, journal_entry_id, debit_minor, credit_minor, description, journal_entries!inner(id, posted_on, journal_series, journal_number, description)")
    .eq("organization_id", organizationId).eq("account_number", accountNumber)
    .gte("journal_entries.posted_on", period.from).lte("journal_entries.posted_on", period.to)
    .order("created_at").order("id").range(first, last));
}
