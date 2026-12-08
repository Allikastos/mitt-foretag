import Link from "next/link";
import { HubCard, HubShell } from "@/components/hub/ui";
import { getAccountingReports, getReportPeriod } from "@/src/lib/hub-accounting-server";

import type { ReportDateFilters } from "@/src/lib/hub/accounting/report-period";

const money = (value: number, signDisplay: Intl.NumberFormatOptions["signDisplay"] = "auto") =>
  new Intl.NumberFormat("sv-SE", { style: "currency", currency: "SEK", signDisplay }).format(value / 100);

export default async function ReportsPage({ searchParams }: { searchParams: Promise<ReportDateFilters> }) {
  const { from, to } = await getReportPeriod(await searchParams);
  const report = await getAccountingReports({ from, to });
  const rows = (items: { account: { accountNumber: string; name: string }; amountMinor: number }[]) => items.length ? items.map((row) => <Link key={row.account.accountNumber} href={`/hub/rapporter/konto/${row.account.accountNumber}?from=${from}&to=${to}`} className="flex justify-between gap-4 border-b border-black/5 py-2 hover:underline"><span>{row.account.accountNumber} · {row.account.name}</span><span className="tabular-nums">{money(row.amountMinor)}</span></Link>) : <p className="text-sm text-[var(--hub-muted)]">Inga bokförda rader i urvalet.</p>;
  return <HubShell title="Löpande rapporter" description="Bygger enbart på bokförda verifikationer. Detta är inte ett färdigt årsbokslut.">
    <Link href={`/hub/rapporter/moms?from=${from}&to=${to}`} className="text-sm font-medium text-[var(--hub-accent-strong)] hover:underline">Öppna momsunderlag →</Link>
    <form className="flex flex-wrap gap-3"><label>Från <input name="from" type="date" defaultValue={from} className="ml-2 rounded border p-2" /></label><label>Till <input name="to" type="date" defaultValue={to} className="ml-2 rounded border p-2" /></label><button className="rounded bg-[var(--hub-panel)] px-4 text-white">Visa</button></form>
    <p className="text-sm text-[var(--hub-muted)]">Ingående balans bygger på bokförda rader före perioden. Om historik saknas kan den inte antas vara noll.</p>
    {report.unmapped.length ? <p className="rounded bg-amber-50 p-4 text-sm">Konton utan rapportmappning: {report.unmapped.join(", ")}. De ingår inte i rapporttotalerna.</p> : null}
    <div className="grid gap-6 xl:grid-cols-2">
      <HubCard>
        <h2 className="text-xl font-semibold">Resultatrapport</h2>
        <h3 className="mt-4 font-medium">Intäkter</h3>
        {rows(report.income)}
        <h3 className="mt-4 font-medium">Kostnader</h3>
        {rows(report.expenses)}
        <p className="flex justify-between gap-4 py-2 font-medium">
          <span>Summa kostnader</span><span>{money(report.expenseMinor)}</span>
        </p>
        <p className="mt-5 flex justify-between gap-4 font-semibold">
          <span>Periodens resultat före omföring</span><span>{money(report.resultMinor)}</span>
        </p>
        {report.resultTransfer ? (
          <Link
            href={`/hub/rapporter/konto/${report.resultTransfer.accountNumber}?from=${from}&to=${to}`}
            className="mt-3 flex justify-between gap-4 border-t border-black/5 py-2 hover:underline"
          >
            <span>{report.resultTransfer.accountNumber} · Omföring av årets resultat</span>
            <span className="tabular-nums">{money(report.resultTransfer.amountMinor, "exceptZero")}</span>
          </Link>
        ) : null}
      </HubCard>
      <HubCard><h2 className="text-xl font-semibold">Balansrapport</h2><h3 className="mt-4 font-medium">Tillgångar</h3>{rows(report.assets)}<h3 className="mt-4 font-medium">Eget kapital</h3>{rows(report.equity)}<p className="flex justify-between border-b py-2"><span>Ej omfört resultat hittills i räkenskapsåret</span><span>{money(report.currentResultMinor)}</span></p><h3 className="mt-4 font-medium">Skulder</h3>{rows(report.liabilities)}</HubCard>
    </div>
    <HubCard><h2 className="text-xl font-semibold">Huvudbok</h2>{report.ledger.length ? <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[44rem] text-sm"><thead><tr><th>Konto</th><th className="text-right">Ingående</th><th className="text-right">Debet</th><th className="text-right">Kredit</th><th className="text-right">Utgående</th></tr></thead><tbody>{report.ledger.map((row) => <tr key={row.account.accountNumber} className="border-t"><td className="py-2"><Link className="hover:underline" href={`/hub/rapporter/konto/${row.account.accountNumber}?from=${from}&to=${to}`}>{row.account.accountNumber} · {row.account.name}</Link></td><td className="text-right">{money(row.openingMinor)}</td><td className="text-right">{money(row.debitMinor)}</td><td className="text-right">{money(row.creditMinor)}</td><td className="text-right">{money(row.closingMinor)}</td></tr>)}</tbody></table></div> : <p className="mt-4 text-sm text-[var(--hub-muted)]">Inga bokförda transaktioner i eller före urvalet.</p>}</HubCard>
  </HubShell>;
}
