import Link from "next/link";
import { notFound } from "next/navigation";
import { Field, HubCard, HubShell, StatusBadge, inputClassName } from "@/components/hub/ui";
import { createJournalReversalAction, saveAbSupplierPaymentAction } from "@/app/hub/accounting-actions";
import { bankReconciliationEnabled, bankReconciliationPath } from "@/src/lib/hub-bank-reconciliation-server";
import { getJournalEntryDetail } from "@/src/lib/hub-accounting-server";

import { SubmitButton } from "@/components/hub/submit-button";

const periodStatusLabels = { open: "Öppen", locked: "Låst", review: "Under granskning" };

function formatMinor(amountMinor: number) {
  return new Intl.NumberFormat("sv-SE", {
    style: "currency",
    currency: "SEK",
  }).format(amountMinor / 100);
}

type JournalLine = NonNullable<Awaited<ReturnType<typeof getJournalEntryDetail>>>["lines"][number];

function JournalLinesTable({ lines }: { lines: JournalLine[] }) {
  const debitTotal = lines.reduce((total, line) => total + line.debit_minor, 0);
  const creditTotal = lines.reduce((total, line) => total + line.credit_minor, 0);
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[22rem] text-left text-sm">
        <thead className="border-b border-black/10 text-xs uppercase tracking-[0.12em] text-[var(--hub-muted)]">
          <tr>
            <th scope="col" className="pb-3 pr-4">Konto</th>
            <th scope="col" className="pb-3 pr-4">Radtext</th>
            <th scope="col" className="pb-3 pr-2 text-right">Debet</th>
            <th scope="col" className="pb-3 text-right">Kredit</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={line.id} className="border-b border-black/6">
              <td className="py-3 pr-4 font-mono">{line.account_number}</td>
              <td className="py-3 pr-4 text-[var(--hub-muted)]">{line.description ?? "—"}</td>
              <td className="py-3 pr-2 text-right tabular-nums">{line.debit_minor ? formatMinor(line.debit_minor) : "—"}</td>
              <td className="py-3 text-right tabular-nums">{line.credit_minor ? formatMinor(line.credit_minor) : "—"}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="font-semibold">
          <tr>
            <th scope="row" colSpan={2} className="pt-4">Summa</th>
            <td className="pt-4 pr-2 text-right tabular-nums">{formatMinor(debitTotal)}</td>
            <td className="pt-4 text-right tabular-nums">{formatMinor(creditTotal)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export default async function JournalEntryPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ correctionError?: string; paymentError?: string }>;
}) {
  const [{ id }, { correctionError, paymentError }] = await Promise.all([params, searchParams]);
  const detail = await getJournalEntryDetail(id).catch(() => null);

  if (!detail) notFound();

  const correctionDate = "date" in detail.correction ? detail.correction.date : undefined;
  const reversalLines = correctionDate ? [...detail.lines]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((line) => ({ ...line, debit_minor: line.credit_minor, credit_minor: line.debit_minor })) : [];

  return (
    <HubShell
      title={`Verifikation ${detail.entry.journal_series}${detail.entry.journal_number}`}
      description="Bokförda rader är skrivskyddade."
      actions={<div className="flex items-center gap-4"><Link href="/hub/bokforing/ny">Ny verifikation</Link><Link href="/hub/bokforing/verifikationer" className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-black/10 bg-[var(--hub-card)] px-5 py-3 text-sm font-medium text-[var(--hub-text)]">Verifikationsregister</Link></div>}
    >
      <HubCard>
        <h2 className="text-xl font-semibold text-[var(--hub-text)]">{detail.entry.description}</h2>
        <dl className="mt-4 flex flex-wrap gap-6 text-sm">
          <div>
            <dt className="font-medium">Verifikationsstatus</dt>
            <dd className="mt-1 flex items-center gap-2"><StatusBadge tone="success">Bokförd</StatusBadge><time dateTime={detail.entry.posted_on}>{detail.entry.posted_on}</time></dd>
          </div>
          <div>
            <dt className="font-medium">Bokföringsperiod</dt>
            <dd className="mt-1 flex flex-wrap items-center gap-2">
              {detail.period ? <>
                <StatusBadge tone={detail.period.status === "open" ? "success" : "neutral"}>{periodStatusLabels[detail.period.status]}</StatusBadge>
                <span>{detail.period.starts_on}–{detail.period.ends_on}</span>
              </> : "Perioduppgift saknas"}
            </dd>
          </div>
        </dl>
        {detail.customerInvoice && (
          <Link className="mt-4 inline-block underline" href={`/hub/fakturor/${detail.customerInvoice.id}`}>
            Öppna kundfaktura {detail.customerInvoice.invoice_number}
          </Link>
        )}
        {detail.document && (
          <div className="mt-5 border-t border-black/8 pt-4">
            <h3 className="text-sm font-semibold">Originalunderlag</h3>
            <Link className="mt-1 inline-block break-all font-medium underline" href={`/hub/dokument/${detail.document.id}`}>
              Öppna {detail.document.file_name}
            </Link>
          </div>
        )}
      </HubCard>

      {detail.supplier?.type === "invoice" && (
        <HubCard>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-semibold">Betalning</h2>
            <StatusBadge tone={detail.supplier.paymentEntryId ? "success" : "neutral"}>
              {detail.supplier.paymentEntryId ? "Betald" : "Obetald"}
            </StatusBadge>
          </div>
          {paymentError && <p role="alert" className="mt-2">Kontrollera att betalningsdatumet är efter fakturadatumet och ligger i en öppen period.</p>}
          {detail.supplier.paymentEntryId ? (
            <Link className="mt-2 inline-block underline" href={`/hub/bokforing/verifikation/${detail.supplier.paymentEntryId}`}>Öppna betalningsverifikationen</Link>
          ) : detail.supplier.paymentDraftId ? (
            <Link className="mt-2 inline-block underline" href={`/hub/bokforing#${detail.supplier.paymentDraftId}`}>Öppna betalningsutkastet i granskningskön</Link>
          ) : detail.supplier.canSavePayment && detail.canCreateDraft && (
            <form action={saveAbSupplierPaymentAction} className="mt-3 space-y-3">
              <input type="hidden" name="organization_id" value={detail.organization.id} />
              <input type="hidden" name="invoice_entry_id" value={detail.entry.id} />
              <p className="text-sm">Hela skulden regleras mot 1930 när betalningen är granskad och bokförd.</p>
              <Field label="Betalningsdatum"><input type="date" name="happened_on" required className={inputClassName} /></Field>
              <SubmitButton>Spara betalningsutkast för granskning</SubmitButton>
            </form>
          )}
        </HubCard>
      )}

      {detail.supplier?.type === "payment" && detail.supplier.invoiceEntryId && (
        <HubCard>
          <Link className="underline" href={`/hub/bokforing/verifikation/${detail.supplier.invoiceEntryId}`}>Öppna leverantörsfakturan</Link>
        </HubCard>
      )}

      {detail.bankSource && bankReconciliationEnabled() && (
        <HubCard>
          <Link className="underline" href={`${bankReconciliationPath}?statement=${detail.bankSource.statementId}#bankrad-${detail.bankSource.id}`}>
            Öppna bankraden för matchning
          </Link>
        </HubCard>
      )}

      {detail.corrections.length > 0 && (
        <HubCard>
          <h2 className="font-semibold">Rättelse</h2>
          {detail.corrections.map((correction) => (
            <div key={correction.id} className="mt-2">
              <Link className="underline" href={`/hub/bokforing/verifikation/${correction.id}`}>
                {correction.isOriginal ? "Öppna originalverifikation" : "Öppna rättelse"}
                {correction.entry && ` ${correction.entry.journal_series}${correction.entry.journal_number}`}
              </Link>
              <p>Rättelseorsak: {correction.reason}</p>
            </div>
          ))}
        </HubCard>
      )}

      {detail.pendingCorrectionId && (
        <HubCard>
          <Link className="underline" href={`/hub/bokforing#${detail.pendingCorrectionId}`}>
            Öppna rättelseutkast i granskningskön
          </Link>
        </HubCard>
      )}

      <HubCard>
        <h2 className="text-lg font-semibold">Återför hela verifikationen</h2>
        {correctionError && (
          <p role="alert" className="mt-2">Rättelsen kunde inte sparas. Kontrollera rättelsedatum, öppen period och aktiva konton.</p>
        )}
        {correctionDate ? (
          <form action={createJournalReversalAction} className="mt-3 space-y-4">
            <input type="hidden" name="organization_id" value={detail.organization.id} />
            <input type="hidden" name="original_id" value={detail.entry.id} />
            <div className="flex flex-wrap gap-3">
              <label className="grid gap-1">
                Rättelsedatum
                <input className="rounded border p-2" type="date" name="happened_on"
                  aria-describedby="correction-date-hint" min={correctionDate} defaultValue={correctionDate} required />
              </label>
              <label className="grid min-w-48 flex-1 gap-1">
                Rättelseorsak
                <input className="rounded border p-2" name="reason" required maxLength={400} />
              </label>
            </div>
            <p id="correction-date-hint" className="text-sm text-[var(--hub-muted)]">Välj ett datum i en öppen period på eller efter originaldatumet.</p>
            <div>
              <h3 className="font-medium">Förhandsvisning av rättelserader</h3>
              <JournalLinesTable lines={reversalLines} />
            </div>
            <button className="rounded border px-4 py-2" type="submit">Spara rättelseutkast</button>
          </form>
        ) : <p className="mt-2 text-sm">{detail.correction.reason}</p>}
      </HubCard>

      <HubCard>
        <h2 className="text-lg font-semibold text-[var(--hub-text)]">Konteringsrader</h2>
        <JournalLinesTable lines={detail.lines} />
      </HubCard>
    </HubShell>
  );
}
