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
import { allowsManualEuServiceVat } from "@/src/lib/hub/runtime-environment";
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
  const isAb = overview.settings?.company_form === "limited_company" && overview.settings.accounting_method === "accrual";
  const euAvailableInEnvironment = allowsManualEuServiceVat(process.env);
  const drafts = explicitPeriod ? openDrafts : overview.drafts;
  const events = explicitPeriod ? openDrafts.map((draft) => draft.business_events) : overview.events;
  const eventsById = new Map(events.map((event) => [event.id, event]));
  const directPostingUserId = overview.directBookkeepingOwners.find(
    (owner) => owner.is_current_user && owner.enabled,
  )?.user_id;

  return (
    <HubShell
      compact
      title="Bokföring"
      badge="Förhandsversion"
      actions={(
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {canPersist && (
            <Link className="altura-menu-link inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--hub-panel)] px-4 py-2 font-semibold text-[var(--hub-panel-contrast)] hover:bg-[var(--hub-panel-hover)]" href="/hub/bokforing/ny">
              <span aria-hidden="true">+</span> {isAb ? "Ny öppningsbalans" : "Ny verifikation"}
            </Link>
          )}
          {isAb && <Link className="underline" href="/hub/bokforing/leverantorsfakturor">Leverantörsfakturor</Link>}
          <Link className="altura-menu-link inline-flex min-h-11 items-center rounded-lg border border-black/12 px-3 font-medium text-[var(--hub-accent-strong)] hover:bg-[var(--hub-chip)]" href="/hub/bokforing/verifikationer">Verifikationsregister</Link>
        </div>
      )}
    >
      {selectedPeriod && (
        <div className="rounded-2xl border border-black/8 bg-[var(--hub-card)] p-4 sm:p-5">
          <section aria-labelledby="period-checklist" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
              <h2 id="period-checklist" className="text-lg font-semibold tracking-tight">Återstår för perioden</h2>
              <form action="/hub/bokforing" className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-sm sm:flex sm:w-auto sm:flex-wrap">
                <label htmlFor="accounting-period" className="col-span-2 text-xs font-medium text-[var(--hub-muted)]">Välj period</label>
                <select id="accounting-period" key={selectedPeriod.id} name="period" defaultValue={selectedPeriod.id} className="altura-menu-link min-w-0 rounded-lg border border-black/15 bg-[var(--hub-input)] px-2 py-2 text-xs max-[359px]:col-span-2 sm:text-sm">
                  {overview.periods.map((period) => (
                    <option key={period.id} value={period.id}>{period.starts_on}–{period.ends_on} · {periodStatusLabels[period.status]}</option>
                  ))}
                </select>
                <button className="altura-menu-link rounded-lg border border-black/15 px-2 py-2 text-xs font-medium hover:bg-[var(--hub-chip)] max-[359px]:justify-self-start sm:px-3 sm:text-sm">Visa period</button>
              </form>
            </div>
            <dl className="grid gap-2 text-sm sm:grid-cols-3 sm:gap-3">
              <div className="rounded-xl border border-black/8 bg-[var(--hub-card-soft)] px-3 py-2 sm:p-3">
                <dt className="font-semibold">Öppna utkast</dt>
                <dd>{openDrafts.length === 0 ? "Inget återstår" : openDrafts.length === 1 ? "1 öppet utkast" : `${openDrafts.length} öppna utkast`}</dd>
                <dd><Link className="altura-menu-link font-medium text-[var(--hub-accent-strong)] underline decoration-[color:var(--hub-accent-strong)]/40 underline-offset-2" href={`/hub/bokforing?period=${selectedPeriod.id}#period-drafts`}>Visa öppna utkast</Link></dd>
              </div>
              <div className="rounded-xl border border-black/8 bg-[var(--hub-card-soft)] px-3 py-2 sm:p-3">
                <dt className="font-semibold">Momsavvikelser</dt>
                <dd>{vatIssues === null ? "Kontrollen är inte tillgänglig här" : vatIssues === 0 ? "Inget återstår" : `${vatIssues} att kontrollera`}</dd>
                {vatIssues !== null && <dd><Link className="altura-menu-link font-medium text-[var(--hub-accent-strong)] underline decoration-[color:var(--hub-accent-strong)]/40 underline-offset-2" href={`/hub/rapporter/moms?${dateQuery}`}>Visa momsunderlag</Link></dd>}
              </div>
              <div className="rounded-xl border border-black/8 bg-[var(--hub-card-soft)] px-3 py-2 sm:p-3">
                <dt className="font-semibold">Bankavstämning · 1930</dt>
                <dd>{!bank ? "Kontrollen är inte tillgänglig här"
                  : !bankDetail ? "Kontoutdrag saknas"
                  : bankDetail.unmatchedBank.length || bankDetail.unmatchedLedger.length
                    || bankDetail.openingDifference || bankDetail.closingDifference || bankDetail.bankRowDifference
                    ? "Avstämning återstår" : "Inget återstår"}</dd>
                {bank && <dd><Link className="altura-menu-link font-medium text-[var(--hub-accent-strong)] underline decoration-[color:var(--hub-accent-strong)]/40 underline-offset-2" href={bankHref}>Visa bankavstämning</Link></dd>}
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
        </div>
      )}

      {!overview.runtimeEnabled ? (
        <div className="rounded-[1.5rem] border border-amber-200 bg-amber-50 px-5 py-4 text-amber-950">
          <p className="font-semibold">Förhandsläge, inget sparas</p>
          <p className="mt-1 text-sm leading-6 text-amber-800">
            Du kan prova en kontering på den här sidan. Sparande, godkännande och bokföring är avstängt i den här miljön.
          </p>
        </div>
      ) : !overview.databaseReady ? (
        <div className="rounded-[1.5rem] border border-red-200 bg-red-50 px-5 py-4 text-red-950">
          <p className="font-semibold">Bokföringsdatabasen är inte installerad</p>
          <p className="mt-1 text-sm leading-6 text-red-800">Bokföringens databasuppdateringar saknas. Sparande är avstängt.</p>
        </div>
      ) : null}

      {overview.runtimeEnabled && overview.databaseReady && !overview.settings && overview.pilotApproved ? (
        <HubCard className="grid gap-6 xl:grid-cols-[1fr_0.8fr]">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-[var(--hub-accent-strong)]">Grundinställning</p>
            <h2 className="mt-2 text-xl font-semibold text-[var(--hub-text)]">Skapa ett avgränsat räkenskapsår</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--hub-muted)]">{overview.abAccrualApproved
              ? "Det här företaget är godkänt för AB-piloten med faktureringsmetoden. Första räkenskapsåret kan börja under året och slutar den 31 december."
              : "Grundinställningen gäller enskild firma med bokslutsmetoden och SEK. Första räkenskapsåret kan börja under året och slutar den 31 december."}</p>
          </div>
          {overview.permissions.canConfigure ? (
            <AccountingSetupForm
              fiscalYear={new Date().getFullYear()}
              abAccrualApproved={overview.abAccrualApproved}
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

      <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
        <StatCard compact label="Att granska" value={overview.stats.needsReview} hint="utkast" />
        <StatCard compact label="Godkända" value={overview.stats.readyToPost} hint="redo att bokföra" />
        <StatCard compact label="Bokförda" value={overview.stats.posted} hint="verifikationer" />
        <StatCard compact label="Öppna" value={overview.stats.openPeriods} hint="perioder" />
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
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-[var(--hub-text)]">{event ? accountingEventLabel(event.event_type) : "Konteringsutkast"}</p>
                        <StatusBadge tone={accountingStatusTone(draft.status)}>{accountingStatusLabel(draft.status)}</StatusBadge>
                      </div>
                      <p className="mt-2 text-sm text-[var(--hub-muted)]">{event ? descriptionFromFacts(event.facts, event.event_type === "manual_journal_entry" ? draft.explanation ?? "Manuell kontering" : undefined) : draft.explanation ?? "Underlag saknas"}</p>
                      {lines.length ? (
                        <details className="mt-3 text-sm text-[var(--hub-muted)]">
                          <summary className="cursor-pointer font-medium text-[var(--hub-text)]">Visa konteringsrader ({lines.length})</summary>
                          <div className="mt-2 grid gap-1 rounded-xl bg-white/60 p-3 font-mono text-xs">
                            {lines.map((line, index) => (
                              <p className="flex justify-between gap-2 tabular-nums" key={`${line.accountNumber}-${line.side}-${index}`}>
                                <span>{line.accountNumber} · {line.side === "debit" ? "Debet" : "Kredit"}</span>
                                <span className="whitespace-nowrap text-right">{formatMinor(line.amountMinor)}</span>
                              </p>
                            ))}
                          </div>
                        </details>
                      ) : null}
                    </div>
                    <p className="text-right text-sm font-semibold whitespace-nowrap tabular-nums">{event && formatMinor(event.amount_minor)}</p>
                    <div className="col-span-2">
                      <DraftWorkflowActions
                        draftId={draft.id}
                        organizationId={overview.organization.id}
                        status={draft.status}
                        canApprove={isConfigured && overview.permissions.canApproveDraft}
                        canPost={isConfigured && overview.permissions.canPostJournal}
                        canPostDirectly={event?.event_type === "manual_journal_entry" && !(event.facts && typeof event.facts === "object" && ("reversesJournalEntryId" in event.facts || "bankTransactionId" in event.facts)) && draft.created_by === directPostingUserId}
                      />
                    </div>
                  </div>
                </article>
              );
            }) : (
              explicitPeriod ? <p>Inga öppna utkast i perioden.</p>
                : <EmptyState title="Inga utkast ännu" description="Sparade konteringsutkast visas här." />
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
              <p className="rounded-[1.2rem] bg-[var(--hub-card-soft)] p-4 text-sm leading-6 text-[var(--hub-muted)]">Inga verifikationer har bokförts.</p>
            )}
          </div>
        </HubCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.35fr_0.65fr]">
        {isAb ? <HubCard>
          <h2 className="font-semibold">Aktiebolag · faktureringsmetoden</h2>
          <p>AB-piloten omfattar öppningsbalans, svenska leverantörsfakturor med 25 procent moms och hela betalningar i SEK.</p>
        </HubCard> : <AccountingPreview
          organizationId={overview.organization.id}
          canPersist={canPersist}
          smartInputEnabled={overview.featureFlags.smartAccountingInput}
        />}
        <div className="space-y-6">
          <HubCard>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-[var(--hub-accent-strong)]">Din åtkomst</p>
            <h2 className="mt-2 text-lg font-semibold text-[var(--hub-text)]">{overview.role === "owner" ? "Ägare" : overview.role === "admin" ? "Administratör" : overview.role === "member" ? "Medarbetare" : "Läsbehörighet"}</h2>
            <div className="mt-4 space-y-2 text-sm text-[var(--hub-muted)]">
              <p>{canPersist ? "Du kan skapa konteringsutkast." : "Du kan inte skapa konteringsutkast."}</p>
              <p>{isConfigured && (overview.permissions.canApproveDraft ? "Du kan godkänna och bokföra efter granskning." : "Godkännande kräver ägare eller admin.")}</p>
              {canPersist && !isAb && (
                <p>{!euAvailableInEnvironment
                  ? "Mallen EU-tjänst 25 % är spärrad i den här miljön."
                  : overview.settings?.eu_service_vat_approved
                    ? "Mallen EU-tjänst 25 % finns under Ny verifikation."
                    : "Mallen EU-tjänst 25 % kräver ett separat plattformsgodkännande för företaget."}</p>
              )}
              {!isAb && directPostingUserId ? <p>Du kan direktbokföra egna manuella utkast.</p> : null}
            </div>
            {!isAb && overview.directBookkeepingOwners.length > 0 ? (
              <DirectBookkeepingGrantForms organizationId={overview.organization.id} owners={overview.directBookkeepingOwners} />
            ) : null}
          </HubCard>
          <HubCard>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-[var(--hub-accent-strong)]">Säkerhetsprincip</p>
            <p className="mt-3 text-sm leading-6 text-[var(--hub-muted)]">Sparade förslag kräver godkännande. Ägare med direktbokföringsrätt kan även bokföra egna manuella utkast direkt. Bokförda rader är låsta.</p>
          </HubCard>
        </div>
      </div>

      {overview.periods.length > 0 && (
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
        </HubCard>
      )}
    </HubShell>
  );
}
