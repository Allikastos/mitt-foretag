import { AccountingSetupForm, DirectBookkeepingGrantForms, DraftWorkflowActions } from "@/components/hub/accounting-forms";
import { AccountingPreview } from "@/components/hub/accounting-preview";
import { SubmitButton } from "@/components/hub/submit-button";
import { EmptyState, HubCard, HubShell, StatCard, StatusBadge } from "@/components/hub/ui";
import { lockAccountingPeriodAction } from "@/app/hub/accounting-actions";
import Link from "next/link";
import {
  accountingEventLabel,
  accountingStatusLabel,
  accountingStatusTone,
} from "@/src/lib/hub/accounting";
import { getAccountingOverview, getOpenPeriodDrafts, getVatReport } from "@/src/lib/hub-accounting-server";
import { bankReconciliationPath, getPeriodBankReconciliation } from "@/src/lib/hub-bank-reconciliation-server";

const periodStatusLabels = { open: "Öppen", review: "Under granskning", locked: "Låst" };

function formatMinor(amountMinor: number | null) {
  return new Intl.NumberFormat("sv-SE", {
    style: "currency",
    currency: "SEK",
  }).format((amountMinor ?? 0) / 100);
}

function descriptionFromFacts(facts: unknown, fallback = "Ingen beskrivning") {
  if (
    facts &&
    typeof facts === "object" &&
    "description" in facts &&
    typeof facts.description === "string"
  ) {
    return facts.description;
  }

  return fallback;
}

function draftLines(value: unknown) {
  if (!Array.isArray(value)) return [];

  return value.flatMap((line) => {
    if (!line || typeof line !== "object") return [];
    const candidate = line as Record<string, unknown>;
    if (
      typeof candidate.accountNumber !== "string" ||
      (candidate.side !== "debit" && candidate.side !== "credit") ||
      typeof candidate.amountMinor !== "number"
    ) {
      return [];
    }

    return [{
      accountNumber: candidate.accountNumber,
      side: candidate.side,
      amountMinor: candidate.amountMinor,
    }];
  });
}

export default async function HubAccountingPage({ searchParams }: {
  searchParams: Promise<{ period?: string | string[] }>;
}) {
  const overview = await getAccountingOverview();
  const { period: periodId } = await searchParams;
  const isConfigured = Boolean(overview.settings?.accounting_enabled);
  const explicitPeriod = overview.periods.find((period) => period.id === periodId);
  const today = new Date().toISOString().slice(0, 10);
  const selectedPeriod = explicitPeriod
    ?? overview.periods.find((period) => period.starts_on <= today && today <= period.ends_on)
    ?? overview.periods.find((period) => period.status === "open")
    ?? overview.periods[0];
  const dates = selectedPeriod && { from: selectedPeriod.starts_on, to: selectedPeriod.ends_on };
  const [openDrafts, vat, bank] = dates
    ? await Promise.all([
      getOpenPeriodDrafts(dates),
      overview.permissions.canView ? getVatReport(dates) : null,
      getPeriodBankReconciliation(dates),
    ])
    : [[], null, null] as const;
  const vatIssues = vat?.databaseReady ? vat.report.issues.length + vat.configurationIssues.length : null;
  const bankDetail = bank?.detail;
  const dateQuery = dates && new URLSearchParams(dates).toString();
  const bankHref = `${bankReconciliationPath}?${dateQuery}${bankDetail ? `&statement=${bankDetail.statement.id}` : ""}`;
  const canLockPeriod =
    isConfigured &&
    overview.settings?.period_lock_approved &&
    process.env.NEXT_PUBLIC_HUB_DATA_ENVIRONMENT === "local" &&
    overview.role === "owner";
  const canPersist =
    overview.runtimeEnabled &&
    overview.databaseReady &&
    isConfigured &&
    overview.permissions.canCreateDraft;
  const drafts = explicitPeriod ? openDrafts : overview.drafts;
  const events = explicitPeriod ? openDrafts.map((draft) => draft.business_events) : overview.events;
  const eventsById = new Map(events.map((event) => [event.id, event]));
  const directPostingUserId = overview.directBookkeepingOwners.find(
    (owner) => owner.is_current_user && owner.enabled,
  )?.user_id;

  return (
    <HubShell
      actions={<div className="flex gap-4"><Link href="/hub/bokforing/verifikationer">Verifikationsregister</Link><Link className="font-semibold underline" href="/hub/bokforing/ny">Ny verifikation</Link></div>}
      title="Bokföring – förhandsversion"
      description="Förhandsgranska enkla svenska affärshändelser. Funktionen är inte redo för faktisk bokföring."
    >
      <section className="overflow-hidden rounded-[1.8rem] bg-[var(--hub-panel)] text-[var(--hub-panel-contrast)] shadow-[0_32px_80px_-54px_rgba(0,0,0,0.65)]">
        <div className="grid gap-7 p-6 md:p-8 xl:grid-cols-[1.35fr_0.65fr] xl:items-end">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.22em] text-[var(--hub-accent)]">
              Bokföringsstudio – förhandsversion
            </p>
            <h2 className="mt-3 max-w-2xl text-2xl font-semibold tracking-[-0.04em] md:text-3xl">
              Från händelse till verifierad verifikation, utan dolda steg.
            </h2>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {[
                ["01", "Beskriv vad som hänt"],
                ["02", "Granska konteringen"],
                ["03", "Godkänn och bokför"],
              ].map(([number, label]) => (
                <div key={number} className="rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                  <span className="font-mono text-xs text-[var(--hub-accent)]">{number}</span>
                  <p className="mt-2 text-sm leading-5 text-[var(--hub-panel-muted)]">{label}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-[1.4rem] border border-white/10 bg-white/[0.07] p-5">
            <p className="text-xs uppercase tracking-[0.18em] text-[var(--hub-accent)]">Avgränsad första version</p>
            <p className="mt-3 text-lg font-semibold">Enskild firma</p>
            <p className="mt-1 text-sm leading-6 text-[var(--hub-panel-muted)]">Endast enskild firma, kontantmetoden, kalenderår och SEK. Lön, lån, EU-handel, periodisering och bokslut stoppas.</p>
          </div>
        </div>
      </section>

      {!overview.runtimeEnabled ? (
        <div className="rounded-[1.5rem] border border-amber-200 bg-amber-50 px-5 py-4 text-amber-950">
          <p className="font-semibold">Förhandsläge, inget sparas</p>
          <p className="mt-1 text-sm leading-6 text-amber-800">
            Du kan prova alla konteringsregler lokalt. Databassparande, godkännande och bokföring är avstängt tills SQL-förslaget är granskat och båda säkerhetsflaggorna aktiveras.
          </p>
        </div>
      ) : !overview.databaseReady ? (
        <div className="rounded-[1.5rem] border border-red-200 bg-red-50 px-5 py-4 text-red-950">
          <p className="font-semibold">Bokföringsdatabasen är inte installerad</p>
          <p className="mt-1 text-sm leading-6 text-red-800">Funktionsflaggorna är aktiva, men de granskade databasmigreringarna saknas. Sparande förblir blockerat.</p>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Att granska" value={overview.stats.needsReview} hint="utkast" />
        <StatCard label="Godkända" value={overview.stats.readyToPost} hint="redo att bokföra" />
        <StatCard label="Bokförda" value={overview.stats.posted} hint="verifikationer" />
        <StatCard label="Öppna" value={overview.stats.openPeriods} hint="perioder" />
      </div>

      {overview.periods.length > 0 ? (
        <HubCard>
          <h2 className="text-lg font-semibold">Bokföringsperioder</h2>
          <table className="mt-3 w-full text-left text-sm">
            <thead><tr><th scope="col">Från</th><th scope="col">Till</th><th scope="col">Status</th></tr></thead>
            <tbody>
              {overview.periods.map((period) => (
                <tr key={period.id} className="border-t">
                  <td className="py-2"><time dateTime={period.starts_on}>{period.starts_on}</time></td>
                  <td className="py-2"><time dateTime={period.ends_on}>{period.ends_on}</time></td>
                  <td className="py-2">{periodStatusLabels[period.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {selectedPeriod && (
            <section aria-labelledby="period-checklist" className="mt-5 space-y-4 border-t pt-4">
              <h3 id="period-checklist" className="font-semibold">Återstår för perioden</h3>
              <p className="text-sm">Vald period <strong>{selectedPeriod.starts_on}–{selectedPeriod.ends_on}</strong> · {periodStatusLabels[selectedPeriod.status]}</p>
              <form action="/hub/bokforing" className="flex flex-wrap items-center gap-3 text-sm">
                <label className="flex flex-wrap items-center gap-2">
                  Välj period
                  <select key={selectedPeriod.id} name="period" defaultValue={selectedPeriod.id} className="rounded border p-2">
                    {overview.periods.map((period) => (
                      <option key={period.id} value={period.id}>{period.starts_on}–{period.ends_on} · {periodStatusLabels[period.status]}</option>
                    ))}
                  </select>
                </label>
                <button className="rounded border px-3 py-2">Visa period</button>
              </form>
              <dl className="grid gap-3 text-sm sm:grid-cols-3">
                <div className="rounded-xl bg-[var(--hub-card-soft)] p-3">
                  <dt className="font-semibold">Öppna utkast</dt>
                  <dd>{openDrafts.length === 0 ? "Inget återstår" : openDrafts.length === 1 ? "1 öppet utkast" : `${openDrafts.length} öppna utkast`}</dd>
                  <dd><Link className="underline" href={`/hub/bokforing?period=${selectedPeriod.id}#period-drafts`}>Visa öppna utkast</Link></dd>
                </div>
                <div className="rounded-xl bg-[var(--hub-card-soft)] p-3">
                  <dt className="font-semibold">Momsavvikelser</dt>
                  <dd>{vatIssues === null ? "Kontrollen är inte tillgänglig här" : vatIssues === 0 ? "Inget återstår" : `${vatIssues} att kontrollera`}</dd>
                  {vatIssues !== null && <dd><Link className="underline" href={`/hub/rapporter/moms?${dateQuery}`}>Visa momsunderlag</Link></dd>}
                </div>
                <div className="rounded-xl bg-[var(--hub-card-soft)] p-3">
                  <dt className="font-semibold">Bankavstämning · 1930</dt>
                  <dd>{!bank ? "Kontrollen är inte tillgänglig här"
                    : !bankDetail ? "Kontoutdrag saknas"
                    : bankDetail.unmatchedBank.length || bankDetail.unmatchedLedger.length
                      || bankDetail.openingDifference || bankDetail.closingDifference || bankDetail.bankRowDifference
                      ? "Avstämning återstår" : "Inget återstår"}</dd>
                  {bank && <dd><Link className="underline" href={bankHref}>Visa bankavstämning</Link></dd>}
                </div>
              </dl>
              {canLockPeriod && selectedPeriod.status === "open" && (
                <div>
                  {openDrafts.length > 0 && (
                    <p id="period-lock-warning" className="rounded-lg bg-amber-50 p-3 text-sm font-medium text-amber-900">
                      Öppna utkast finns i perioden. Efter låsning går de inte att godkänna eller bokföra här.
                    </p>
                  )}
                  <form action={lockAccountingPeriodAction} aria-describedby={openDrafts.length ? "period-lock-warning" : undefined} className="mt-3 flex flex-wrap items-center gap-4">
                    <input type="hidden" name="organization_id" value={overview.organization.id} />
                    <input type="hidden" name="period_id" value={selectedPeriod.id} />
                    <label className="flex items-center gap-2 text-sm">
                      <input key={selectedPeriod.id} type="checkbox" name="confirm_lock" value="yes" required />
                      Jag bekräftar att {selectedPeriod.starts_on}–{selectedPeriod.ends_on} spärras för bokföring.
                    </label>
                    <SubmitButton pendingLabel="Låser perioden…">Lås period</SubmitButton>
                  </form>
                </div>
              )}
            </section>
          )}
        </HubCard>
      ) : null}

      {overview.runtimeEnabled && overview.databaseReady && !overview.settings && overview.pilotApproved ? (
        <HubCard className="grid gap-6 xl:grid-cols-[1fr_0.8fr]">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-[var(--hub-accent-strong)]">Grundinställning</p>
            <h2 className="mt-2 text-xl font-semibold text-[var(--hub-text)]">Skapa ett avgränsat räkenskapsår</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--hub-muted)]">Den här versionen accepterar bara kalenderår för enskild firma, kontantmetoden och SEK.</p>
          </div>
          {overview.permissions.canConfigure ? (
            <AccountingSetupForm
              fiscalYear={new Date().getFullYear()}
              organizationId={overview.organization.id}
            />
          ) : (
            <p className="rounded-2xl bg-[var(--hub-card-soft)] p-4 text-sm leading-6 text-[var(--hub-muted)]">En ägare eller administratör behöver skapa bokföringsgrunden.</p>
          )}
        </HubCard>
      ) : null}

      {overview.runtimeEnabled && overview.databaseReady && !overview.settings && !overview.pilotApproved && (
        <HubCard>
          <h2 className="font-semibold">Företaget väntar på pilotgodkännande</h2>
          <p>Altura Nova behöver godkänna företaget innan en ägare eller administratör kan aktivera bokföringen.</p>
        </HubCard>
      )}

      {overview.settings && !isConfigured && (
        <HubCard>
          <h2 className="font-semibold">Bokföringen är avstängd för företaget</h2>
          <p>Du kan läsa tidigare utkast, verifikationer, underlag och rapporter.</p>
        </HubCard>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.35fr_0.65fr]">
        <AccountingPreview
          organizationId={overview.organization.id}
          canPersist={canPersist}
          smartInputEnabled={overview.featureFlags.smartAccountingInput}
        />
        <div className="space-y-6">
          <HubCard>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-[var(--hub-accent-strong)]">Din åtkomst</p>
            <h2 className="mt-2 text-lg font-semibold text-[var(--hub-text)]">{overview.role === "owner" ? "Ägare" : overview.role === "admin" ? "Administratör" : overview.role === "member" ? "Medarbetare" : "Läsbehörighet"}</h2>
            <div className="mt-4 space-y-2 text-sm text-[var(--hub-muted)]">
              <p>{canPersist ? "Du kan skapa konteringsutkast." : "Du kan inte skapa konteringsutkast."}</p>
              <p>{isConfigured && (overview.permissions.canApproveDraft ? "Du kan godkänna och bokföra efter granskning." : "Godkännande kräver ägare eller admin.")}</p>
              {directPostingUserId ? <p>Du kan direktbokföra egna manuella utkast.</p> : null}
            </div>
            {overview.directBookkeepingOwners.length > 0 ? (
              <DirectBookkeepingGrantForms organizationId={overview.organization.id} owners={overview.directBookkeepingOwners} />
            ) : null}
          </HubCard>
          <HubCard>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-[var(--hub-accent-strong)]">Säkerhetsprincip</p>
            <p className="mt-3 text-sm leading-6 text-[var(--hub-muted)]">Sparade förslag kräver godkännande. Ägare med direktbokföringsrätt kan även bokföra egna manuella utkast direkt. Bokförda rader är låsta.</p>
          </HubCard>
        </div>
      </div>



      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <HubCard>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-[var(--hub-accent-strong)]">Arbetskö</p>
              <h2 id="period-drafts" className="mt-2 text-xl font-semibold text-[var(--hub-text)]">{explicitPeriod ? "Öppna konteringsutkast för perioden" : "Konteringsutkast"}</h2>
            </div>
            <p className="text-sm text-[var(--hub-muted)]">{explicitPeriod ? drafts.length : `Senaste ${drafts.length}`}</p>
          </div>
          <div className="mt-5 space-y-3">
            {drafts.length ? drafts.map((draft) => {
              const event = eventsById.get(draft.business_event_id);
              const lines = draftLines(draft.lines_json);
              return (
                <article id={draft.id} key={draft.id} className="rounded-[1.3rem] border border-black/8 bg-[var(--hub-card-soft)] p-4">
                  <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-[var(--hub-text)]">{event ? accountingEventLabel(event.event_type) : "Konteringsutkast"}</p>
                        <StatusBadge tone={accountingStatusTone(draft.status)}>{accountingStatusLabel(draft.status)}</StatusBadge>
                      </div>
                      <p className="mt-2 text-sm text-[var(--hub-muted)]">{event ? `${descriptionFromFacts(event.facts, event.event_type === "manual_journal_entry" ? draft.explanation ?? "Manuell kontering" : undefined)} · ${formatMinor(event.amount_minor)}` : draft.explanation ?? "Underlag saknas"}</p>
                      {lines.length ? (
                        <details className="mt-3 text-sm text-[var(--hub-muted)]">
                          <summary className="cursor-pointer font-medium text-[var(--hub-text)]">Visa konteringsrader ({lines.length})</summary>
                          <div className="mt-2 grid gap-1 rounded-xl bg-white/60 p-3 font-mono text-xs">
                            {lines.map((line, index) => (
                              <p key={`${line.accountNumber}-${line.side}-${index}`}>
                                {line.accountNumber} · {line.side === "debit" ? "Debet" : "Kredit"} {formatMinor(line.amountMinor)}
                              </p>
                            ))}
                          </div>
                        </details>
                      ) : null}
                    </div>
                    <DraftWorkflowActions
                      draftId={draft.id}
                      organizationId={overview.organization.id}
                      status={draft.status}
                      canApprove={isConfigured && overview.permissions.canApproveDraft}
                      canPost={isConfigured && overview.permissions.canPostJournal}
                      canPostDirectly={event?.event_type === "manual_journal_entry" && !(event.facts && typeof event.facts === "object" && ("reversesJournalEntryId" in event.facts || "bankTransactionId" in event.facts)) && draft.created_by === directPostingUserId}
                    />
                  </div>
                </article>
              );
            }) : (
              explicitPeriod ? <p>Inga öppna utkast i perioden.</p>
                : <EmptyState title="Inga utkast ännu" description="Förhandsvisa en händelse ovan. När databasen senare aktiveras kan behöriga användare spara den för granskning." />
            )}
          </div>
        </HubCard>

        <HubCard>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-[var(--hub-accent-strong)]">Verifikationsserie A</p>
          <h2 className="mt-2 text-xl font-semibold text-[var(--hub-text)]">Senast bokfört</h2>
          <div className="mt-5 space-y-3">
            {overview.journalEntries.length ? overview.journalEntries.map((entry) => (
              <Link href={`/hub/bokforing/verifikation/${entry.id}`} key={entry.id} className="block rounded-[1.2rem] border border-black/8 bg-[var(--hub-card-soft)] p-4 transition hover:border-[var(--hub-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--hub-accent)]">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-mono text-sm font-semibold text-[var(--hub-accent-strong)]">{entry.journal_series}{entry.journal_number}</p>
                  <StatusBadge tone="success">Bokförd</StatusBadge>
                </div>
                <p className="mt-2 text-sm font-medium text-[var(--hub-text)]">{entry.description}</p>
                <p className="mt-1 text-xs text-[var(--hub-muted)]">{entry.posted_on} · Öppna rader</p>
              </Link>
            )) : (
              <p className="rounded-[1.2rem] bg-[var(--hub-card-soft)] p-4 text-sm leading-6 text-[var(--hub-muted)]">Inga verifikationer har bokförts. Förhandsläget påverkar inte denna lista.</p>
            )}
          </div>
        </HubCard>
      </div>
    </HubShell>
  );
}
