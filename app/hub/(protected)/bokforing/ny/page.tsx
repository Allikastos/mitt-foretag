import Link from "next/link";
import { randomUUID } from "node:crypto";
import { ManualJournalForm } from "@/components/hub/manual-journal-form";
import { fetchAll, readActiveAccounts } from "@/src/lib/hub/accounting/journal-queries";
import { getAccountingOverview } from "@/src/lib/hub-accounting-server";
import { hubFeatureFlags } from "@/src/lib/hub/feature-flags";
import { allowsManualEuServiceVat } from "@/src/lib/hub/runtime-environment";
import { requireHubContext } from "@/src/lib/hub-server";

export default async function NewJournalPage() {
  const { supabase, organization } = await requireHubContext();
  const overview = await getAccountingOverview();
  const enabled = overview.runtimeEnabled && overview.databaseReady && overview.settings?.accounting_enabled;
  const canCreate = enabled && overview.permissions.canCreateDraft;
  const allowEuServiceVat = overview.settings?.eu_service_vat_approved === true && allowsManualEuServiceVat(process.env);
  const allowDocumentSelection = allowEuServiceVat && hubFeatureFlags.documentProcessing;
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
    <h1 className="my-3 text-2xl font-semibold">Ny verifikation</h1>
    {canCreate
      ? <ManualJournalForm key={organization.id} organizationId={organization.id} requestKey={randomUUID()} accounts={accounts}
          allowEuServiceVat={allowEuServiceVat}
          documents={allowDocumentSelection ? documents.filter((document) => !linkedIds.has(document.id)) : undefined} />
      : <p>Registrering kräver aktiverad bokföring, konfigurerat räkenskapsår och behörighet att skapa utkast.</p>}
  </main>;
}
