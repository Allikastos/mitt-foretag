import Link from "next/link";
import { notFound } from "next/navigation";
import { parseOrganizationId } from "@/src/lib/hub/active-organization";
import { bankReconciliationPath, getBankReconciliation } from "@/src/lib/hub-bank-reconciliation-server";
import { randomUUID } from "node:crypto";
import { ManualJournalForm } from "@/components/hub/manual-journal-form";
import { fetchAll, readActiveAccounts } from "@/src/lib/hub/accounting/journal-queries";
import { getAccountingOverview } from "@/src/lib/hub-accounting-server";
import { hubFeatureFlags } from "@/src/lib/hub/feature-flags";
import { allowsManualEuServiceVat } from "@/src/lib/hub/runtime-environment";
import { requireHubContext } from "@/src/lib/hub-server";

export default async function NewJournalPage({ searchParams }: { searchParams: Promise<{ statement?: string; bank?: string }> }) {
  const query = await searchParams;
  const { supabase, organization } = await requireHubContext();
  const overview = await getAccountingOverview();
  const enabled = overview.runtimeEnabled && overview.databaseReady && overview.settings?.accounting_enabled;
  const isAb = overview.settings?.company_form === "limited_company" && overview.settings.accounting_method === "accrual";
  const firstYear = isAb ? overview.fiscalYears.at(-1) : undefined;
  const openingDate = firstYear?.status === "open" && overview.periods.some(period =>
    period.fiscal_year_id === firstYear.id && period.starts_on === firstYear.starts_on &&
    period.status === "open") ? firstYear.starts_on : undefined;
  const canCreate = enabled && overview.permissions.canCreateDraft && (!isAb || Boolean(openingDate));
  const allowEuServiceVat = overview.settings?.eu_service_vat_approved === true && allowsManualEuServiceVat(process.env);
  let bank;
  if (query.bank || query.statement) {
    const statementId = parseOrganizationId(query.statement);
    const bankId = parseOrganizationId(query.bank);
    if (!canCreate || isAb || !statementId || !bankId) notFound();
    const { detail } = await getBankReconciliation(statementId);
    if (!detail) notFound();
    const row = detail.bankRows.find(item => item.id === bankId);
    const unavailableLines = new Set([
      ...detail.matches.map(match => match.journal_line_id),
      ...detail.reversalPairs.flatMap(pair => [pair.original_line_id, pair.reversal_line_id]),
    ]);
    if (!row || detail.matches.some(match => match.bank_transaction_id === bankId) ||
      detail.ledgerRows.some(line => !unavailableLines.has(line.id) &&
        line.debit_minor - line.credit_minor === row.amount_minor)) notFound();
    bank = { ...row, href: `${bankReconciliationPath}?statement=${statementId}#bankrad-${bankId}` };
  }
  const allowDocumentSelection = !isAb && hubFeatureFlags.documentProcessing;
  const [accounts, documents, linkedSources] = await Promise.all([
    canCreate ? readActiveAccounts(supabase, organization.id) : [],
    canCreate && allowDocumentSelection
      ? fetchAll((from, to) => supabase.from("documents").select("id, file_name, created_at")
        .eq("organization_id", organization.id).order("created_at", { ascending: false }).order("id").range(from, to))
      : [],
    canCreate && allowDocumentSelection
      ? fetchAll((from, to) => supabase.from("source_documents").select("document_id")
        .eq("organization_id", organization.id).not("business_event_id", "is", null).order("id").range(from, to))
      : [],
  ]);
  const linkedIds = new Set(linkedSources.map((source) => source.document_id));
  return <main className="min-w-0 rounded-xl border bg-white p-4 md:p-6">
    <Link className="text-sm underline" href="/hub/bokforing/verifikationer">Verifikationsregister</Link>
    <h1 className="my-3 text-2xl font-semibold">{isAb ? "Ny öppningsbalans" : "Ny verifikation"}</h1>
    {canCreate
      ? <ManualJournalForm key={bank?.id ?? organization.id} bank={bank} organizationId={organization.id} requestKey={randomUUID()}
          accounts={isAb ? accounts.filter(account => ["asset", "liability", "equity"].includes(account.kind)) : accounts}
          openingDate={openingDate} allowEuServiceVat={!isAb && allowEuServiceVat}
          documents={allowDocumentSelection ? documents.filter((document) => !linkedIds.has(document.id)) : undefined} />
      : <p>{isAb ? "Öppningsbalans kräver behörighet och en öppen första period i det första räkenskapsåret."
        : "Registrering kräver aktiverad bokföring, konfigurerat räkenskapsår och behörighet att skapa utkast."}</p>}
  </main>;
}
