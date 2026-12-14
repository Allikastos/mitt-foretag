import Link from "next/link";
import { hubExample as ex } from "@/components/marketing/hub-example";

// A readable excerpt of the report in the shared example, with the path from
// the cost back to the verification and the receipt. Static HTML.
export function ReportSample() {
  const trace = [
    { label: "Konto 5460", detail: "Kontot", href: "/hubben/exempel#exempel-rapport" },
    { label: `Verifikation ${ex.voucher}`, detail: "Verifikationen", href: "/hubben/exempel#exempel-verifikation" },
    { label: "Kvittot", detail: "Originalet", href: "/hubben/exempel#exempel-originalunderlag" },
  ];

  return (
    <figure className="min-w-0 rounded-[1.75rem] border border-[var(--altura-line)] bg-white p-4 shadow-[0_40px_80px_-60px_rgba(23,63,53,0.6)] sm:p-6">
      <figcaption className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-semibold text-[var(--altura-green)]">Resultatrapport</span>
        <span className="rounded-full border border-[var(--altura-line)] px-2.5 py-1 text-xs text-[var(--altura-ink-muted)]">
          Urval {ex.dateLabel} · syntetiskt exempel
        </span>
      </figcaption>

      <div className="mt-5">
        <p className="text-sm font-medium text-[var(--altura-ink-muted)]">Kostnader</p>
        <p className="hub-demo-trace mt-2 flex items-center justify-between gap-4 rounded-xl px-4 py-3 text-base">
          <span><span className="font-mono font-semibold">5460</span> · Förbrukningsmaterial</span>
          <span className="font-semibold tabular-nums whitespace-nowrap">{ex.net}</span>
        </p>
        <p className="mt-2 flex justify-between gap-4 border-t border-[var(--altura-line)] px-4 pt-3 text-sm">
          <span>Summa kostnader</span>
          <span className="tabular-nums">{ex.net}</span>
        </p>
      </div>

      <ol aria-label="Följ posten" className="mt-6 grid gap-2 sm:grid-cols-3">
        {trace.map((step, index) => (
          <li key={step.label}>
            <Link
              href={step.href}
              className="altura-menu-link flex h-full flex-col rounded-xl border border-[var(--altura-line)] bg-[var(--altura-paper)] px-4 py-3 hover:border-[var(--altura-green)] hover:bg-[var(--altura-green-light)]"
            >
              <span className="text-xs text-[var(--altura-ink-muted)]">{index + 1}. {step.detail}</span>
              <span className="mt-0.5 font-semibold text-[var(--altura-green)]">{step.label}</span>
            </Link>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-xs leading-5 text-[var(--altura-ink-muted)]">
        Kostnaden leder till kontot, kontot till verifikationen och verifikationen till kvittot.
      </p>
    </figure>
  );
}
