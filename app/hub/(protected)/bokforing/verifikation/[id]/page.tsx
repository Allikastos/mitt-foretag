import Link from "next/link";
import { notFound } from "next/navigation";
import { HubCard, HubShell, StatusBadge } from "@/components/hub/ui";
import { createJournalReversalAction } from "@/app/hub/accounting-actions";
import { bankReconciliationEnabled, bankReconciliationPath } from "@/src/lib/hub-bank-reconciliation-server";
import { getJournalEntryDetail } from "@/src/lib/hub-accounting-server";

function formatMinor(amountMinor: number) {
  return new Intl.NumberFormat("sv-SE", {
    style: "currency",
    currency: "SEK",
  }).format(amountMinor / 100);
}

export default async function JournalEntryPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ correctionError?: string }>;
}) {
  const [{ id }, { correctionError }] = await Promise.all([params, searchParams]);
  const detail = await getJournalEntryDetail(id).catch(() => null);

  if (!detail) notFound();

  const debitTotal = detail.lines.reduce((total, line) => total + line.debit_minor, 0);
  const creditTotal = detail.lines.reduce((total, line) => total + line.credit_minor, 0);

  return (
    <HubShell
      title={`Verifikation ${detail.entry.journal_series}${detail.entry.journal_number}`}
      description="Bokförd verifikation. Raderna är skrivskyddade; en rättelse måste skapas separat."
      actions={<div className="flex items-center gap-4"><Link href="/hub/bokforing/ny">Ny verifikation</Link><Link href="/hub/bokforing/verifikationer" className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-black/10 bg-[var(--hub-card)] px-5 py-3 text-sm font-medium text-[var(--hub-text)]">Verifikationsregister</Link></div>}
    >
      <HubCard>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-[var(--hub-accent-strong)]">Serie {detail.entry.journal_series}</p>
            <h2 className="mt-2 text-xl font-semibold text-[var(--hub-text)]">{detail.entry.description}</h2>
            <p className="mt-2 text-sm text-[var(--hub-muted)]">Bokförd {detail.entry.posted_on}</p>
          </div>
          <StatusBadge tone="success">Bokförd och låst</StatusBadge>
        </div>
      </HubCard>

      {detail.bankSource && bankReconciliationEnabled() && (
        <HubCard>
          <Link className="underline" href={`${bankReconciliationPath}?statement=${detail.bankSource.statementId}#bankrad-${detail.bankSource.id}`}>
            Öppna bankraden för matchning
          </Link>
        </HubCard>
      )}

      {detail.documentId && (
        <HubCard>
          <Link className="underline" href={`/hub/dokument/${detail.documentId}`}>Öppna underlag</Link>
        </HubCard>
      )}

      {detail.corrections.length > 0 && (
        <HubCard>
          <h2 className="font-semibold">Rättelse</h2>
          {detail.corrections.map((correction) => (
            <div key={correction.id} className="mt-2">
              <Link className="underline" href={`/hub/bokforing/verifikation/${correction.id}`}>
                {correction.isOriginal ? "Öppna original" : "Öppna rättelse"}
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

      {detail.canCreateCorrection && (
        <HubCard>
          <h2 className="font-semibold">Återför hela verifikationen</h2>
          {correctionError && (
            <p role="alert">Rättelsen kunde inte sparas. Kontrollera rättelsedatum, öppen period och aktiva konton.</p>
          )}
          <form action={createJournalReversalAction} className="mt-3 flex flex-wrap items-end gap-3">
            <input type="hidden" name="organization_id" value={detail.organization.id} />
            <input type="hidden" name="original_id" value={detail.entry.id} />
            <label className="grid gap-1">
              Rättelsedatum
              <input className="rounded border p-2" type="date" name="happened_on"
                min={detail.entry.posted_on} defaultValue={detail.entry.posted_on} required />
            </label>
            <label className="grid flex-1 gap-1">
              Rättelseorsak
              <input className="rounded border p-2" name="reason" required maxLength={400} />
            </label>
            <button className="rounded border px-4 py-2" type="submit">Skapa rättelse</button>
          </form>
        </HubCard>
      )}

      <HubCard>
        <h2 className="text-lg font-semibold text-[var(--hub-text)]">Konteringsrader</h2>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[38rem] text-left text-sm">
            <thead className="border-b border-black/10 text-xs uppercase tracking-[0.12em] text-[var(--hub-muted)]"><tr><th className="pb-3 pr-4">Konto</th><th className="pb-3 pr-4">Radtext</th><th className="pb-3 text-right">Debet</th><th className="pb-3 text-right">Kredit</th></tr></thead>
            <tbody>
              {detail.lines.map((line) => <tr key={line.id} className="border-b border-black/6"><td className="py-3 pr-4 font-mono text-[var(--hub-text)]">{line.account_number}</td><td className="py-3 pr-4 text-[var(--hub-muted)]">{line.description ?? "—"}</td><td className="py-3 text-right tabular-nums">{line.debit_minor ? formatMinor(line.debit_minor) : "—"}</td><td className="py-3 text-right tabular-nums">{line.credit_minor ? formatMinor(line.credit_minor) : "—"}</td></tr>)}
            </tbody>
            <tfoot className="font-semibold text-[var(--hub-text)]"><tr><td colSpan={2} className="pt-4">Summa</td><td className="pt-4 text-right tabular-nums">{formatMinor(debitTotal)}</td><td className="pt-4 text-right tabular-nums">{formatMinor(creditTotal)}</td></tr></tfoot>
          </table>
        </div>
      </HubCard>
    </HubShell>
  );
}
