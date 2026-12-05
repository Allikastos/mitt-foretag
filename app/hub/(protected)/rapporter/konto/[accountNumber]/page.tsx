import Link from "next/link";
import { notFound } from "next/navigation";
import { HubCard, HubShell } from "@/components/hub/ui";
import { getReportPeriod } from "@/src/lib/hub-accounting-server";
import { bankReconciliationEnabled, bankReconciliationPath } from "@/src/lib/hub-bank-reconciliation-server";
import { requireHubContext } from "@/src/lib/hub-server";

import { readAccountTransactions } from "@/src/lib/hub/accounting/journal-queries";
import type { ReportDateFilters } from "@/src/lib/hub/accounting/report-period";

const money = (value: number) => new Intl.NumberFormat("sv-SE", { style: "currency", currency: "SEK" }).format(value / 100);
export default async function AccountTransactions({ params, searchParams }: { params: Promise<{ accountNumber: string }>; searchParams: Promise<ReportDateFilters> }) {
  const [{ accountNumber }, query] = await Promise.all([params, searchParams]);
  if (!/^\d{4}$/.test(accountNumber)) notFound();
  const { supabase, organization } = await requireHubContext();
  const [{ data: account }, period] = await Promise.all([
    supabase.from("accounting_accounts").select("account_number, name").eq("organization_id", organization.id).eq("account_number", accountNumber).maybeSingle(),
    getReportPeriod(query),
  ]);
  if (!account) notFound();
  const lines = await readAccountTransactions(supabase, organization.id, accountNumber, period);
  return <HubShell actions={accountNumber === "1930" && bankReconciliationEnabled()
    ? <Link className="underline" href={`${bankReconciliationPath}?from=${period.from}&to=${period.to}`}>Manuell bankavstämning</Link>
    : undefined} title={`${account.account_number} · ${account.name}`} description="Bokförda kontotransaktioner. Klicka på verifikationen för dess rader."><HubCard>{lines.length ? <div className="space-y-2">{lines.map((line) => <Link key={line.id} href={`/hub/bokforing/verifikation/${line.journal_entry_id}`} className="block rounded border p-3 hover:border-[var(--hub-accent)]"><div className="flex justify-between"><span>{line.journal_entries.posted_on} · {line.journal_entries.journal_series}{line.journal_entries.journal_number}</span><span>{line.debit_minor ? `Debet ${money(line.debit_minor)}` : `Kredit ${money(line.credit_minor)}`}</span></div><p className="mt-1 text-sm text-[var(--hub-muted)]">{line.description ?? line.journal_entries.description}</p></Link>)}</div> : <p className="text-sm text-[var(--hub-muted)]">Inga bokförda transaktioner i urvalet.</p>}</HubCard></HubShell>;
}
