import Link from "next/link";
import { notFound } from "next/navigation";
import { saveAbSupplierInvoiceAction } from "@/app/hub/accounting-actions";
import { SubmitButton } from "@/components/hub/submit-button";
import { Field, HubCard, HubShell, StatusBadge, inputClassName } from "@/components/hub/ui";
import { fetchAll } from "@/src/lib/hub/accounting/journal-queries";
import { hubFeatureFlags } from "@/src/lib/hub/feature-flags";
import { getAccountingOverview } from "@/src/lib/hub-accounting-server";
import { requireHubContext } from "@/src/lib/hub-server";

const money = new Intl.NumberFormat("sv-SE", { style: "currency", currency: "SEK" });
const formErrors: Record<string, string> = {
  input: "Fyll i fakturadatum, leverantör, fakturanummer, belopp, momssumma, kostnadskonto och originalunderlag.",
  duplicate: "Fakturan eller underlaget har redan registrerats med andra uppgifter.",
  unavailable: "Fakturan kunde inte sparas. Kontrollera pilotgodkännande, öppen period, 25 procent moms, aktiva konton och åtkomst till underlaget.",
};

export default async function SupplierInvoicesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const overview = await getAccountingOverview();
  const { supabase, organization } = await requireHubContext();
  const { error } = await searchParams;
  if (overview.settings?.company_form !== "limited_company" || overview.settings.accounting_method !== "accrual") notFound();

  const canCreate = overview.settings.accounting_enabled && overview.settings.vat_registered &&
    overview.abAccrualApproved && overview.permissions.canCreateDraft && hubFeatureFlags.documentProcessing;
  const [invoices, payments, documents, sources] = await Promise.all([
    fetchAll((from, to) => supabase.from("business_events").select("id, posted_journal_entry_id, facts, happened_on, amount_minor")
      .eq("organization_id", organization.id).eq("event_type", "ab_supplier_invoice").eq("status", "posted")
      .order("happened_on", { ascending: false }).order("id").range(from, to)),
    fetchAll((from, to) => supabase.from("business_events").select("source_entity_id")
      .eq("organization_id", organization.id).eq("event_type", "ab_supplier_payment").eq("status", "posted")
      .not("posted_journal_entry_id", "is", null).order("id").range(from, to)),
    canCreate ? fetchAll((from, to) => supabase.from("documents").select("id, file_name")
      .eq("organization_id", organization.id).order("file_name").order("id").range(from, to)) : [],
    canCreate ? fetchAll((from, to) => supabase.from("source_documents").select("document_id")
      .eq("organization_id", organization.id).not("business_event_id", "is", null).order("id").range(from, to)) : [],
  ]);
  const paid = new Set(payments.map(payment => payment.source_entity_id));
  const linked = new Set(sources.map(source => source.document_id));
  const availableDocuments = documents.filter(document => !linked.has(document.id));
  const expenseAccounts = overview.accounts.filter(account => account.kind === "expense");
  const errorMessage = error && Object.hasOwn(formErrors, error) ? formErrors[error] : null;

  return (
    <HubShell title="Leverantörsfakturor" actions={<Link className="underline" href="/hub/bokforing">Bokföring</Link>}>
      <HubCard>
        <h2 className="font-semibold">Bokförda fakturor</h2>
        {invoices.length ? <ul className="mt-3 space-y-3">
          {invoices.map(invoice => {
            const description = invoice.facts && typeof invoice.facts === "object" &&
              "description" in invoice.facts && typeof invoice.facts.description === "string"
              ? invoice.facts.description : "Leverantörsfaktura";
            return <li key={invoice.id} className="flex flex-wrap items-center gap-3">
              <Link className="underline" href={`/hub/bokforing/verifikation/${invoice.posted_journal_entry_id}`}>{description}</Link>
              <span>{invoice.happened_on} · {money.format((invoice.amount_minor ?? 0) / 100)}</span>
              <StatusBadge tone={paid.has(invoice.id) ? "success" : "neutral"}>{paid.has(invoice.id) ? "Betald" : "Obetald"}</StatusBadge>
            </li>;
          })}
        </ul> : <p className="mt-2 text-sm">Inga leverantörsfakturor har bokförts.</p>}
      </HubCard>
      <HubCard>
        <h2 className="font-semibold">Ny svensk leverantörsfaktura</h2>
        {errorMessage && <p role="alert" className="mt-2">{errorMessage}</p>}
        {canCreate ? availableDocuments.length ? (
          <form action={saveAbSupplierInvoiceAction} className="mt-4 max-w-3xl space-y-4">
            <input type="hidden" name="organization_id" value={organization.id} />
            <p className="text-sm">SEK med 25 % avdragsgill moms. Fakturan bokförs mot 2440 efter granskning.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Leverantör"><input required name="supplier" className={inputClassName} maxLength={160} /></Field>
              <Field label="Fakturanummer"><input required name="invoice_number" className={inputClassName} maxLength={100} /></Field>
              <Field label="Fakturadatum"><input required type="date" name="happened_on" className={inputClassName} /></Field>
              <Field label="Kostnadskonto">
                <select required name="expense_account" className={inputClassName} defaultValue="">
                  <option value="" disabled>Välj konto</option>
                  {expenseAccounts.map(account => <option key={account.id} value={account.account_number}>{account.account_number} · {account.name}</option>)}
                </select>
              </Field>
              <Field label="Belopp inklusive moms"><input required name="gross_sek" inputMode="decimal" className={inputClassName} /></Field>
              <Field label="Momsbelopp"><input required name="vat_sek" inputMode="decimal" className={inputClassName} /></Field>
            </div>
            <Field label="Originalunderlag">
              <select required name="document_id" className={inputClassName} defaultValue="">
                <option value="" disabled>Välj uppladdad faktura</option>
                {availableDocuments.map(document => <option key={document.id} value={document.id}>{document.file_name}</option>)}
              </select>
            </Field>
            <SubmitButton>Spara fakturautkast för granskning</SubmitButton>
          </form>
        ) : <p className="mt-3">Ladda upp en faktura under <Link className="underline" href="/hub/dokument">Underlag</Link>.</p>
          : <p className="mt-3">Registrering kräver aktiv AB-bokföring, plattformsgodkännande, dokumenthantering och rätt att skapa utkast.</p>}
      </HubCard>
    </HubShell>
  );
}
