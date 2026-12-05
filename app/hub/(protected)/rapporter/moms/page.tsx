import Link from "next/link";
import { HubCard, HubShell } from "@/components/hub/ui";
import { getReportPeriod, getVatReport } from "@/src/lib/hub-accounting-server";
import type { ReportDateFilters } from "@/src/lib/hub/accounting/report-period";
import { vatBoxMapping } from "@/src/lib/hub/accounting/vat";

const money = (value: number) => new Intl.NumberFormat("sv-SE", {
  style: "currency",
  currency: "SEK",
}).format(value / 100);

const wholeKronor = (value: number) => new Intl.NumberFormat("sv-SE", {
  style: "currency",
  currency: "SEK",
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
}).format(value);

export default async function VatReportPage({
  searchParams,
}: {
  searchParams: Promise<ReportDateFilters>;
}) {
  const result = await getVatReport(await getReportPeriod(await searchParams));

  if (!result.databaseReady) {
    return (
      <HubShell
        title="Momsunderlag"
        description="Förutsätter den lokala momsrapportmigreringen. Inget skickas till Skatteverket."
      >
        <HubCard>
          <h2 className="text-xl font-semibold">Momsunderlaget är inte installerat</h2>
          <p className="mt-2 text-sm leading-6 text-[var(--hub-muted)]">
            Bokföringen är tillgänglig, men momsrapportens lokala databasstöd saknas ännu.
          </p>
        </HubCard>
      </HubShell>
    );
  }

  const { report, period: { from, to } } = result;
  const hasIssues = result.configurationIssues.length > 0 || report.issues.length > 0;
  const payableLabel = report.payableMinor >= 0 ? "Beräknad moms att betala" : "Beräknad moms att få tillbaka";

  return (
    <HubShell
      title="Momsunderlag – förhandsversion"
      description="Underlag från bokförda svenska momsfall och klassade EU-tjänsteinköp med 25 % moms."
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={`/hub/rapporter?from=${from}&to=${to}`} className="text-sm font-medium text-[var(--hub-accent-strong)] hover:underline">
          ← Till löpande rapporter
        </Link>
        <span className="rounded-full bg-amber-100 px-3 py-1.5 text-sm font-medium text-amber-900">Inte deklarationsklar</span>
      </div>

      <form className="flex flex-wrap gap-3">
        <label>Från <input name="from" type="date" defaultValue={from} className="ml-2 rounded border p-2" /></label>
        <label>Till <input name="to" type="date" defaultValue={to} className="ml-2 rounded border p-2" /></label>
        <button className="rounded bg-[var(--hub-panel)] px-4 text-white">Visa</button>
      </form>
      {result.settings?.vat_first_day && (
        <p className="text-sm text-[var(--hub-muted)]">Första momsdag {result.settings.vat_first_day}</p>
      )}

      <HubCard className={hasIssues ? "border border-amber-300 bg-amber-50" : "border border-slate-200"}>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--hub-accent-strong)]">Kontroll före deklaration</p>
        <h2 className="mt-2 text-xl font-semibold text-[var(--hub-text)]">Underlag, inte inlämning</h2>
        <p className="mt-2 text-sm leading-6 text-[var(--hub-muted)]">
          Momsregistrering och redovisningsperiod måste bekräftas i företagsinställningarna innan en period kan bedömas. Beloppen nedan är spårbara, men ingen moms deklareras, bokas om eller låses här.
        </p>
        {result.configurationIssues.length ? (
          <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-amber-950">
            {result.configurationIssues.map((issue) => <li key={issue}>{issue}</li>)}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-emerald-800">Momsregistrering och period har bekräftats, men rapporten är fortfarande endast ett underlag.</p>
        )}
      </HubCard>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <HubCard><p className="text-sm text-[var(--hub-muted)]">Beskattningsunderlag</p><p className="mt-2 text-2xl font-semibold">{money(report.taxableBaseMinor)}</p><p className="mt-1 text-xs text-[var(--hub-muted)]">Svensk försäljning 25 %, exkl. moms</p></HubCard>
        <HubCard><p className="text-sm text-[var(--hub-muted)]">Utgående moms</p><p className="mt-2 text-2xl font-semibold">{money(report.outputVatMinor)}</p><p className="mt-1 text-xs text-[var(--hub-muted)]">25 %</p></HubCard>
        <HubCard><p className="text-sm text-[var(--hub-muted)]">Avdragsgill ingående moms</p><p className="mt-2 text-2xl font-semibold">{money(report.inputVatMinor)}</p><p className="mt-1 text-xs text-[var(--hub-muted)]">Inköp med 25 % moms</p></HubCard>
        <HubCard><p className="text-sm text-[var(--hub-muted)]">{payableLabel}</p><p className="mt-2 text-2xl font-semibold">{money(Math.abs(report.payableMinor))}</p><p className="mt-1 text-xs text-[var(--hub-muted)]">Exakt beräkning i ören</p></HubCard>
      </div>

      <HubCard>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--hub-accent-strong)]">Skatteverkets rutor</p>
            <h2 className="mt-2 text-xl font-semibold">Preliminär mappning i hela kronor</h2>
          </div>
          <a className="text-sm font-medium text-[var(--hub-accent-strong)] hover:underline" href="https://www.skatteverket.se/foretag/moms/deklareramoms/skapaochskickainmomsdeklarationviafil.4.2fb39afe18dabf1e4d223cc.html">
            Skatteverkets rutbeskrivning
          </a>
        </div>
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          {[
            ["05", vatBoxMapping.box05.label, report.boxes.box05, report.taxableBaseMinor],
            ["10", vatBoxMapping.box10.label, report.boxes.box10, report.outputVatMinor - report.euServiceOutputVatMinor],
            ["21", vatBoxMapping.box21.label, report.boxes.box21, report.euServiceBaseMinor],
            ["30", vatBoxMapping.box30.label, report.boxes.box30, report.euServiceOutputVatMinor],
            ["48", vatBoxMapping.box48.label, report.boxes.box48, report.inputVatMinor],
            ["49", vatBoxMapping.box49.label, report.boxes.box49, report.payableMinor],
          ].map(([box, label, amount, exactMinor]) => (
            <div key={box} className="rounded-2xl bg-[var(--hub-card-soft)] p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[var(--hub-muted)]">Ruta {box}</p>
              <p className="mt-2 font-medium text-[var(--hub-text)]">{label}</p>
              <p className="mt-2 text-xl font-semibold tabular-nums">{wholeKronor(Number(amount))}</p>
              <p className="text-sm tabular-nums text-[var(--hub-muted)]">Före avrundning {money(Number(exactMinor))}</p>
              {(box === "21" || box === "30" || box === "48") && (
                <details className="mt-2 text-sm">
                  <summary className="cursor-pointer font-medium" aria-label={`Visa rader för ruta ${box}`}>Visa rader</summary>
                  {report.rowsByBox[`box${box}`].length ? (
                    <ul className="mt-2 space-y-2">
                      {report.rowsByBox[`box${box}`].map((row, index) => (
                        <li key={`${row.entry.id}-${index}`} className="flex flex-wrap justify-between gap-x-3">
                          <Link className="underline" href={`/hub/bokforing/verifikation/${row.entry.id}`}>
                            {row.entry.postedOn} · {row.entry.series}{row.entry.number} · {row.entry.description}
                          </Link>
                          <span className="tabular-nums">{row.accountNumber && `${row.accountNumber} · `}{money(row.amountMinor)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="mt-2">Inga rader i urvalet.</p>}
                </details>
              )}
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm leading-6 text-[var(--hub-muted)]">Ören faller bort per ruta. I det här underlaget är ruta 49 summan av ruta 10 och 30 minus ruta 48.</p>
      </HubCard>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <HubCard>
          <h2 className="text-xl font-semibold">Spårbara verifikationer</h2>
          {report.entries.length ? (
            <div className="mt-4 space-y-3">
              {report.entries.map((entry) => (
                <Link key={entry.entry.id} href={`/hub/bokforing/verifikation/${entry.entry.id}`} className="block rounded-2xl border border-black/8 p-4 hover:border-[var(--hub-accent)]">
                  <div className="flex flex-wrap justify-between gap-3"><span className="font-medium">{entry.entry.postedOn} · {entry.entry.series}{entry.entry.number}</span><span className="tabular-nums">Underlag {money(entry.taxableBaseMinor || entry.inputBaseMinor)} · Moms {money(entry.outputVatMinor || entry.inputVatMinor)}</span></div>
                  <p className="mt-1 text-sm text-[var(--hub-muted)]">{entry.entry.description}</p>
                </Link>
              ))}
            </div>
          ) : <p className="mt-4 text-sm text-[var(--hub-muted)]">Inga klassade, bokförda momsverifikationer i urvalet.</p>}
        </HubCard>
        <HubCard>
          <h2 className="text-xl font-semibold">Saknat eller utanför stöd</h2>
          <p className="mt-2 text-sm leading-6 text-[var(--hub-muted)]">Dessa verifikationer ingår inte i summeringen. Därför får underlaget inte användas som deklaration när listan inte är tom.</p>
          {report.issues.length ? (
            <ul className="mt-4 space-y-3">
              {report.issues.map((issue) => <li key={issue.entry.id}><Link href={`/hub/bokforing/verifikation/${issue.entry.id}`} className="block rounded-2xl bg-amber-50 p-4 text-sm hover:underline"><strong>{issue.entry.postedOn} · {issue.entry.series}{issue.entry.number}</strong><br />{issue.reason}</Link></li>)}
            </ul>
          ) : <p className="mt-4 text-sm text-emerald-800">Inga saknade eller okända momsklassningar i urvalet.</p>}
        </HubCard>
      </div>
    </HubShell>
  );
}
