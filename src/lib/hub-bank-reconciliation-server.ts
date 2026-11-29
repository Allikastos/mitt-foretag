import "server-only";

import { notFound } from "next/navigation";
import { requireHubContext } from "./hub-server.ts";
import { hubFeatureFlags } from "./hub/feature-flags.ts";
import { hasAccountingCapability } from "./hub/accounting/access.ts";
import { fetchAll, readAccountTransactions, readReports } from "./hub/accounting/journal-queries.ts";

export const bankReconciliationPath = "/hub/rapporter/konto/1930/avstamning";

export function bankReconciliationEnabled() {
  return process.env.NEXT_PUBLIC_HUB_DATA_ENVIRONMENT === "local"
    && hubFeatureFlags.accounting && hubFeatureFlags.safeMutations;
}

export async function getBankReconciliation(statementId?: string) {
  if (!bankReconciliationEnabled()) notFound();
  const { supabase, organization, membership } = await requireHubContext();
  const { data: account, error } = await supabase.from("accounting_accounts")
    .select("account_number").eq("organization_id", organization.id).eq("account_number", "1930").maybeSingle();
  if (error) throw error;
  if (!account) notFound();

  const statements = await fetchAll((from, to) => supabase.from("bank_reconciliation_statements")
    .select("id, starts_on, ends_on, opening_minor, closing_minor, difference_comment")
    .eq("organization_id", organization.id).order("starts_on", { ascending: false }).range(from, to));
  const statement = statements.find((row) => row.id === statementId);
  if (statementId && !statement) notFound();
  const base = { statements, organizationId: organization.id, canEdit: hasAccountingCapability(membership.role, "create_draft") };
  if (!statement) return { ...base, detail: null };

  const period = { from: statement.starts_on, to: statement.ends_on };
  const [bankRows, ledgerRows, report, reversalPairs] = await Promise.all([
    fetchAll((from, to) => supabase.from("bank_transactions")
      .select("id, booked_on, amount_minor, description")
      .eq("organization_id", organization.id).eq("account_label", "1930")
      .eq("reconciliation_statement_id", statement.id).order("booked_on").order("id").range(from, to)),
    readAccountTransactions(supabase, organization.id, "1930", period),
    readReports(supabase, organization.id, period),
    fetchAll((from, to) => supabase.from("bank_reconciliation_reversal_pairs")
      .select("id, original_line_id, reversal_line_id, confirmed_at")
      .eq("organization_id", organization.id).eq("statement_id", statement.id)
      .is("undone_at", null).order("id").range(from, to)),
  ]);
  const matches = (await Promise.all(
    Array.from({ length: Math.ceil(bankRows.length / 100) }, (_, index) => {
      const ids = bankRows.slice(index * 100, (index + 1) * 100).map((row) => row.id);
      return fetchAll((from, to) => supabase.from("reconciliation_matches")
        .select("id, bank_transaction_id, journal_line_id")
        .eq("organization_id", organization.id).eq("status", "accepted")
        .not("journal_line_id", "is", null).in("bank_transaction_id", ids).order("id").range(from, to));
    }),
  )).flat();
  const entryIds = [...new Set(ledgerRows.map((row) => row.journal_entry_id))];
  const correctionLinks = (await Promise.all(
    Array.from({ length: Math.ceil(entryIds.length / 100) }, (_, index) =>
      fetchAll((from, to) => supabase.from("correction_links")
        .select("original_journal_entry_id, correction_journal_entry_id")
        .eq("organization_id", organization.id)
        .in("original_journal_entry_id", entryIds.slice(index * 100, (index + 1) * 100))
        .order("id").range(from, to)),
    ),
  )).flat();
  const ledger = report.ledger.find((row) => row.account.accountNumber === "1930");
  return {
    ...base,
    detail: { statement, bankRows, ledgerRows, matches, reversalPairs, correctionLinks, opening: ledger?.openingMinor ?? 0, closing: ledger?.closingMinor ?? 0 },
  };
}
