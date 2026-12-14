import type { ReactNode } from "react";
import { hubExample as ex } from "@/components/marketing/hub-example";
import { HubDemoLinks } from "@/components/marketing/hub-demo-links";

// Static demonstration of how one entry is followed from a report back to the
// verification and its original document. All three views are in the server
// HTML. On desktop a radio group switches view with CSS only, so it works
// without JavaScript and nothing moves at hydration. On smaller screens the
// views follow each other from top to bottom.

const views = [
  { id: "rapport", label: "Rapport" },
  { id: "verifikation", label: "Verifikation" },
  { id: "originalunderlag", label: "Originalunderlag" },
] as const;

type ViewId = (typeof views)[number]["id"];

const muted = "text-[var(--altura-ink-muted)]";
const appCard = "rounded-2xl border border-[var(--altura-line)] bg-white";
const followLink =
  "altura-menu-link group inline-flex items-center gap-2 rounded-lg font-semibold text-[var(--altura-green)] underline decoration-[var(--altura-green)]/30 underline-offset-4 hover:decoration-[var(--altura-green)]";

function GoTo({ view, children, className = "" }: { view: ViewId; children: ReactNode; className?: string }) {
  return (
    <a href={`#exempel-${view}`} data-demo-go={view} className={`${followLink} ${className}`}>
      {children}
      <span aria-hidden="true" className="altura-menu-arrow">→</span>
    </a>
  );
}

function Explanation({ children }: { children: ReactNode }) {
  return (
    <p className="flex gap-3 rounded-xl border border-dashed border-[#cfc8b8] bg-[var(--altura-paper)] px-4 py-3 text-sm leading-6 text-[var(--altura-ink-muted)]">
      <span className="shrink-0 font-semibold text-[var(--altura-graphite)]">Förklaring</span>
      <span>{children}</span>
    </p>
  );
}

function PanelHeading({ index, view, title, lead }: { index: number; view: ViewId; title: string; lead: string }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
      <div>
        <p className="text-xs font-semibold tracking-[0.16em] text-[var(--altura-green)] uppercase">
          Steg {index} av 3 · {views[index - 1].label}
        </p>
        <h3 id={`exempel-${view}-rubrik`} tabIndex={-1} className="mt-1 text-xl font-semibold tracking-tight outline-none sm:text-2xl">
          {title}
        </h3>
      </div>
      <p className={`max-w-[38ch] text-sm leading-6 ${muted}`}>{lead}</p>
    </header>
  );
}

function ReportView() {
  const [box48, box49] = ex.vatBoxes;
  return (
    <>
      <PanelHeading
        index={1}
        view="rapport"
        title="Löpande rapporter"
        lead="Rapporterna bygger enbart på bokförda verifikationer. Urvalet är en dag: 28 november 2026."
      />
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <section aria-label="Resultatrapport" className={`${appCard} p-5`}>
          <h4 className="font-semibold">Resultatrapport</h4>
          <p className={`mt-4 text-sm font-medium ${muted}`}>Kostnader</p>
          <p className="hub-demo-trace mt-2 flex items-center justify-between gap-4 rounded-xl px-3 py-2.5">
            <span><span className="font-mono font-semibold">5460</span> · Förbrukningsmaterial</span>
            <span className="tabular-nums whitespace-nowrap">{ex.net}</span>
          </p>
          <p className="mt-2 flex justify-between gap-4 border-t border-[var(--altura-line)] px-3 pt-3 text-sm font-medium">
            <span>Summa kostnader</span>
            <span className="tabular-nums">{ex.net}</span>
          </p>
        </section>
        <section aria-label="Momsunderlag" className={`${appCard} p-5`}>
          <h4 className="font-semibold">Momsunderlag</h4>
          <dl className="mt-4 divide-y divide-[var(--altura-line)] text-sm">
            {[box48, box49].map((row) => (
              <div key={row.box} className="flex items-baseline justify-between gap-4 py-2.5">
                <dt>
                  <span className="font-semibold">Ruta {row.box}</span>
                  <span className={`block ${muted}`}>{row.label}</span>
                </dt>
                <dd className="tabular-nums whitespace-nowrap">{row.amount}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
      <section aria-label="Konto 5460" className={`${appCard} mt-4 p-5`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="font-semibold"><span className="font-mono">5460</span> · Förbrukningsmaterial</h4>
          <p className={`text-sm ${muted}`}>Öppnas från raden i resultatrapporten</p>
        </div>
        <p className={`mt-1 text-sm ${muted}`}>Bokförda kontotransaktioner. Klicka på verifikationen för dess rader.</p>
        <div className="hub-demo-trace mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-xl px-4 py-3">
          <span>
            <span className="tabular-nums">{ex.date}</span> · <span className="font-semibold">{ex.voucher}</span>
            <span className={`block text-sm ${muted}`}>{ex.description}</span>
          </span>
          <span className="tabular-nums whitespace-nowrap">Debet {ex.net}</span>
        </div>
        <div className="mt-4">
          <GoTo view="verifikation">Öppna verifikation {ex.voucher}</GoTo>
        </div>
      </section>
    </>
  );
}

function VoucherView() {
  return (
    <>
      <PanelHeading
        index={2}
        view="verifikation"
        title={`Verifikation ${ex.voucher}`}
        lead="Bokförda rader är skrivskyddade. En rättelse görs med en ny verifikation."
      />
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section aria-label={`Rader i verifikation ${ex.voucher}`} className={`${appCard} p-4 sm:p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h4 className="font-semibold">{ex.description}</h4>
            <p className="flex items-center gap-2 text-sm">
              <span className="rounded-full bg-[var(--altura-green-light)] px-2.5 py-0.5 text-xs font-semibold text-[var(--altura-green)]">Bokförd</span>
              <time dateTime={ex.date} className="tabular-nums">{ex.date}</time>
            </p>
          </div>
          <div className="-mx-1 mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <caption className="sr-only">Konteringsrader i verifikation {ex.voucher}</caption>
              <thead className={`text-xs tracking-wide uppercase ${muted}`}>
                <tr className="border-b border-[var(--altura-line)]">
                  <th scope="col" className="py-2 pr-2 pl-3 font-semibold">Konto</th>
                  <th scope="col" className="px-2 py-2 text-right font-semibold sm:px-3">Debet</th>
                  <th scope="col" className="py-2 pr-3 pl-2 text-right font-semibold sm:pl-3">Kredit</th>
                </tr>
              </thead>
              <tbody>
                {ex.rows.map((row) => (
                  <tr key={row.account} className={`border-b border-[#efece5] ${row.account === "5460" ? "hub-demo-trace-row" : ""}`}>
                    <th scope="row" className="py-2.5 pr-2 pl-3 font-normal">
                      <span className="font-mono font-semibold">{row.account}</span>
                      <span className={`block ${muted}`}>{row.name}</span>
                    </th>
                    <td className="px-2 py-2.5 text-right tabular-nums whitespace-nowrap sm:px-3">{row.debit || "–"}</td>
                    <td className="py-2.5 pr-3 pl-2 text-right tabular-nums whitespace-nowrap sm:pl-3">{row.credit || "–"}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-semibold">
                  <th scope="row" className="py-2.5 pr-2 pl-3">Summa</th>
                  <td className="px-2 py-2.5 text-right tabular-nums sm:px-3">125,00</td>
                  <td className="py-2.5 pr-3 pl-2 text-right tabular-nums sm:pl-3">125,00</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
        <div className="space-y-4">
          <section aria-label="Originalunderlag" className={`${appCard} p-5`}>
            <h4 className="text-sm font-semibold">Originalunderlag</h4>
            <p className={`mt-1 text-sm leading-6 ${muted}`}>Kvittot är kopplat till verifikationen och öppnas härifrån.</p>
            <div className="mt-3">
              <GoTo view="originalunderlag">Öppna kvittot</GoTo>
            </div>
          </section>
          <Explanation>
            Kostnaden på 5460 är raden i resultatrapporten. Momsen på 2641 räknas in i ruta 48, och betalningen från företagskontot 1930 syns på bankkontot i huvudboken.
          </Explanation>
        </div>
      </div>
    </>
  );
}

function DocumentView() {
  return (
    <>
      <PanelHeading
        index={3}
        view="originalunderlag"
        title="Originalunderlag"
        lead="Originalet sparas som det laddades upp, och det leder tillbaka till verifikationen."
      />
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <figure className="rounded-2xl bg-[var(--altura-paper)] p-5 sm:p-8">
          <dl className="mx-auto max-w-[18rem] rounded-md border border-[var(--altura-line)] bg-white px-5 py-5 font-mono text-xs shadow-[0_18px_40px_-30px_rgba(23,63,53,0.55)] sm:text-[0.8rem]">
            <div className="text-center">
              <dt className="sr-only">Typ</dt>
              <dd className="font-semibold tracking-[0.25em] uppercase">Kvitto</dd>
              <dt className="sr-only">Datum</dt>
              <dd className={`mt-1 ${muted}`}>{ex.date}</dd>
            </div>
            <div className="mt-4 flex justify-between gap-4 border-t border-dashed border-[var(--altura-line)] pt-3">
              <dt>Förbrukningsmaterial</dt>
              <dd className="tabular-nums whitespace-nowrap">{ex.net}</dd>
            </div>
            <div className="mt-2 flex justify-between gap-4">
              <dt className={muted}>Moms 25 %</dt>
              <dd className={`${muted} tabular-nums whitespace-nowrap`}>{ex.vat}</dd>
            </div>
            <div className="mt-3 flex justify-between gap-4 border-t border-dashed border-[var(--altura-line)] pt-3 font-semibold">
              <dt>Totalt</dt>
              <dd className="tabular-nums whitespace-nowrap">{ex.total}</dd>
            </div>
            <div className="mt-2 flex justify-between gap-4">
              <dt className={muted}>Betalt</dt>
              <dd className={`${muted} text-right`}>från företagskontot</dd>
            </div>
          </dl>
          <figcaption className={`mt-4 text-center text-xs ${muted}`}>Fiktivt kvitto, återgivet förenklat.</figcaption>
        </figure>
        <div className="space-y-4">
          <section aria-label="Arbetsflöde" className={`${appCard} p-5`}>
            <h4 className="text-xs font-semibold tracking-[0.16em] text-[var(--altura-green)] uppercase">Arbetsflöde</h4>
            <ol className="mt-4 space-y-3">
              {["Original uppladdat", "Uppgifter kontrollerade", "Bokförd"].map((label, index) => (
                <li key={label} className="flex items-center gap-3">
                  <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-full bg-[var(--altura-green)] text-xs font-semibold text-white">0{index + 1}</span>
                  <span>{label}</span>
                </li>
              ))}
            </ol>
          </section>
          <section aria-label="Kopplad verifikation" className={`${appCard} p-5`}>
            <h4 className="text-sm font-semibold">Kopplad verifikation</h4>
            <p className={`mt-1 text-sm leading-6 ${muted}`}>Från kvittot kommer du tillbaka till raderna det gav upphov till.</p>
            <div className="mt-3">
              <GoTo view="verifikation">Öppna verifikation {ex.voucher}</GoTo>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

const panels: Record<ViewId, () => ReactNode> = {
  rapport: ReportView,
  verifikation: VoucherView,
  originalunderlag: DocumentView,
};

export function HubDemo() {
  return (
    <div id="demo" className="hub-demo scroll-mt-24">
      <fieldset className="hub-demo-switch mb-4 hidden lg:flex">
        <legend className="sr-only">Välj vy i exemplet</legend>
        {views.map((view, index) => (
          <span key={view.id} className="contents">
            <input type="radio" name="hub-demo-view" id={`vy-${view.id}`} value={view.id} defaultChecked={index === 0} className="sr-only" />
            <label htmlFor={`vy-${view.id}`}>
              <span aria-hidden="true" className="hub-demo-switch-number">{index + 1}</span>
              {view.label}
            </label>
          </span>
        ))}
      </fieldset>

      <div className="hub-demo-window overflow-hidden rounded-[1.75rem] border border-[var(--altura-line)] bg-[#fbfaf7] shadow-[0_40px_80px_-60px_rgba(23,63,53,0.6)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--altura-line)] bg-white px-5 py-3 text-sm">
          <span className="font-semibold text-[var(--altura-green)]">Altura Nova Hub</span>
          <span className={`flex flex-wrap gap-2 text-xs ${muted}`}>
            <span className="rounded-full border border-[var(--altura-line)] px-2.5 py-1">Syntetiskt testföretag</span>
            <span className="rounded-full border border-[var(--altura-line)] px-2.5 py-1">Statisk demonstration</span>
          </span>
        </div>
        <div className="divide-y divide-[var(--altura-line)] lg:divide-y-0">
          {views.map((view) => {
            const Panel = panels[view.id];
            return (
              <section
                key={view.id}
                id={`exempel-${view.id}`}
                data-panel={view.id}
                aria-labelledby={`exempel-${view.id}-rubrik`}
                className="hub-demo-panel scroll-mt-24 p-4 sm:p-7 lg:min-h-[34rem]"
              >
                <Panel />
              </section>
            );
          })}
        </div>
      </div>
      <HubDemoLinks />
    </div>
  );
}
