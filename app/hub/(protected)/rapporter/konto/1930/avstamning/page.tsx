import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { saveBankReconciliationAction } from "@/app/hub/bank-reconciliation-actions";
import { HubCard, HubShell } from "@/components/hub/ui";
import { parseOrganizationId } from "@/src/lib/hub/active-organization";
import { getReportPeriod } from "@/src/lib/hub-accounting-server";
import { bankReconciliationPath, getBankReconciliation } from "@/src/lib/hub-bank-reconciliation-server";

const money = new Intl.NumberFormat("sv-SE", { style: "currency", currency: "SEK" });
const format = (minor: number) => money.format(minor / 100);
const fieldClass = "rounded border p-2";
const buttonClass = "rounded border px-4 py-2";
const formClass = "mt-3 flex flex-wrap items-end gap-3";

function FormScope({ organizationId, operation, statementId }: {
  organizationId: string;
  operation: string;
  statementId?: string;
}) {
  return <>
    <input type="hidden" name="organizationId" value={organizationId} />
    <input type="hidden" name="operation" value={operation} />
    {statementId && <input type="hidden" name="statementId" value={statementId} />}
  </>;
}

function BalanceFields({ opening, closing }: { opening?: number; closing?: number }) {
  return <>
    <label className="grid gap-1">Bankens ingående saldo
      <input className={fieldClass} name="opening" inputMode="decimal" defaultValue={opening === undefined ? undefined : (opening / 100).toFixed(2)} required />
    </label>
    <label className="grid gap-1">Bankens utgående saldo
      <input className={fieldClass} name="closing" inputMode="decimal" defaultValue={closing === undefined ? undefined : (closing / 100).toFixed(2)} required />
    </label>
  </>;
}

export default async function BankReconciliationPage({ searchParams }: {
  searchParams: Promise<{ statement?: string; from?: string; to?: string; error?: string }>;
}) {
  const query = await searchParams;
  const statementId = parseOrganizationId(query.statement);
  if (query.statement && !statementId) notFound();
  const { statements, organizationId, canEdit, detail } = await getBankReconciliation(statementId ?? undefined);
  const period = detail
    ? { from: detail.statement.starts_on, to: detail.statement.ends_on }
    : await getReportPeriod(query);

  return <HubShell title="Manuell bankavstämning · 1930" description="Jämför kontoutdraget med huvudboken för samma period. Avstämningen ändrar inga verifikationer.">
    <Link className="underline" href={`/hub/rapporter/konto/1930?from=${period.from}&to=${period.to}`}>Till konto 1930</Link>
    {query.error && <p role="alert">{query.error === "pair"
      ? "Paret kunde inte sparas. Kontrollera rättelselänken, perioden, beloppen och att raderna är omatchade."
      : "Åtgärden kunde inte sparas. Kontrollera datum, belopp och om perioden redan finns eller raden redan är matchad."}</p>}
    {statements.length > 0 && <HubCard>
      <h2 className="font-semibold">Kontoutdrag</h2>
      <ul className="mt-2 flex flex-wrap gap-4">
        {statements.map((statement) => <li key={statement.id}>
          <Link className="underline" href={`${bankReconciliationPath}?statement=${statement.id}`} aria-current={statement.id === statementId ? "page" : undefined}>
            {statement.starts_on} till {statement.ends_on}
          </Link>
        </li>)}
      </ul>
      {detail && canEdit && <Link href={bankReconciliationPath} className="mt-3 inline-block underline">Nytt kontoutdrag</Link>}
    </HubCard>}
    {!detail && canEdit && <HubCard>
      <h2 className="font-semibold">Lägg till kontoutdrag</h2>
      <form action={saveBankReconciliationAction} className={formClass}>
        <FormScope organizationId={organizationId} operation="create" />
        <label className="grid gap-1">Från <input className={fieldClass} type="date" name="from" defaultValue={period.from} required /></label>
        <label className="grid gap-1">Till <input className={fieldClass} type="date" name="to" defaultValue={period.to} required /></label>
        <BalanceFields />
        <button className={buttonClass}>Spara kontoutdrag</button>
      </form>
    </HubCard>}
    {detail && <StatementDetail detail={detail} organizationId={organizationId} canEdit={canEdit} />}
  </HubShell>;
}

type Statement = NonNullable<Awaited<ReturnType<typeof getBankReconciliation>>["detail"]>;

function StatementDetail({ detail, organizationId, canEdit }: { detail: Statement; organizationId: string; canEdit: boolean }) {
  const { statement, bankRows, ledgerRows, matches, reversalPairs, correctionLinks, opening, closing } = detail;
  const matchedBankIds = new Set(matches.map((match) => match.bank_transaction_id));
  const matchedLedgerIds = new Set(matches.map((match) => match.journal_line_id));
  const unmatchedBank = bankRows.filter((row) => !matchedBankIds.has(row.id));
  const pairedLedgerIds = new Set(reversalPairs.flatMap((pair) => [pair.original_line_id, pair.reversal_line_id]));
  const unmatchedLedger = ledgerRows.filter((row) => !matchedLedgerIds.has(row.id) && !pairedLedgerIds.has(row.id));
  const ledgerById = new Map(ledgerRows.map((row) => [row.id, row]));
  const candidatePairs = correctionLinks.flatMap((link) =>
    unmatchedLedger.filter((row) => row.journal_entry_id === link.original_journal_entry_id).flatMap((original) =>
      unmatchedLedger.filter((row) => row.journal_entry_id === link.correction_journal_entry_id
        && row.debit_minor === original.credit_minor && row.credit_minor === original.debit_minor)
        .map((reversal) => ({ original, reversal })),
    ),
  );
  const ledgerLabel = (row: Statement["ledgerRows"][number]) =>
    `${row.journal_entries.posted_on} · ${row.journal_entries.journal_series}${row.journal_entries.journal_number} · ${format(row.debit_minor - row.credit_minor)}`;
  const bankLabel = (row: Statement["bankRows"][number]) =>
    `${row.booked_on} · ${format(row.amount_minor)}${row.description ? ` · ${row.description}` : ""}`;
  const movement = bankRows.reduce((total, row) => total + row.amount_minor, 0);
  const bankRowDifference = statement.closing_minor - statement.opening_minor - movement;

  return <>
    <HubCard>
      <h2 className="font-semibold">Saldon {statement.starts_on} till {statement.ends_on}</h2>
      <table className="mt-3 w-full text-left">
        <thead><tr><th scope="col">Saldo</th><th scope="col">Bank</th><th scope="col">Huvudbok</th><th scope="col">Differens (bank minus huvudbok)</th></tr></thead>
        <tbody>
          <tr><th scope="row">Ingående</th><td>{format(statement.opening_minor)}</td><td>{format(opening)}</td><td>{format(statement.opening_minor - opening)}</td></tr>
          <tr><th scope="row">Utgående</th><td>{format(statement.closing_minor)}</td><td>{format(closing)}</td><td>{format(statement.closing_minor - closing)}</td></tr>
        </tbody>
      </table>
      <p className="mt-3">Summa inmatade bankrader {format(movement)}.</p>
      <p>{bankRowDifference === 0
        ? "Inmatade bankrader förklarar bankens saldoändring."
        : `Oförklarad del av bankens saldoändring: ${format(bankRowDifference)}.`}</p>
      {canEdit ? <form action={saveBankReconciliationAction} className={formClass}>
        <FormScope organizationId={organizationId} operation="details" statementId={statement.id} />
        <BalanceFields opening={statement.opening_minor} closing={statement.closing_minor} />
        <label className="grid flex-1 gap-1">Kommentar om kvarstående differens
          <textarea name="comment" className={fieldClass} maxLength={1000} defaultValue={statement.difference_comment} />
        </label>
        <button className={buttonClass}>Spara saldon och kommentar</button>
      </form> : statement.difference_comment && <p>Kommentar om kvarstående differens: {statement.difference_comment}</p>}
    </HubCard>
    {canEdit && <HubCard>
      <h2 className="font-semibold">Lägg till bankrad</h2>
      <form action={saveBankReconciliationAction} className={formClass}>
        <FormScope organizationId={organizationId} operation="bank_row" statementId={statement.id} />
        <input type="hidden" name="requestId" value={randomUUID()} />
        <label className="grid gap-1">Bankdatum <input className={fieldClass} name="date" type="date" min={statement.starts_on} max={statement.ends_on} required /></label>
        <label className="grid gap-1">Belopp i kr (+ in, − ut) <input className={fieldClass} name="amount" inputMode="decimal" required /></label>
        <label className="grid gap-1">Bankradens text <input className={fieldClass} name="description" maxLength={200} /></label>
        <button className={buttonClass}>Spara bankrad</button>
      </form>
    </HubCard>}
    <div className="grid gap-4 lg:grid-cols-2">
      <HubCard>
        <h2 className="font-semibold">Omatchade bankrader</h2>
        {!unmatchedBank.length && <p>Inga omatchade bankrader.</p>}
        <ul className="space-y-3">
          {unmatchedBank.map((row) => {
            const candidates = unmatchedLedger.filter((line) => line.debit_minor - line.credit_minor === row.amount_minor);
            return <li key={row.id} id={`bankrad-${row.id}`} className="mt-2 border-t pt-2">
              <p>{bankLabel(row)}</p>
              {!candidates.length && <p>Ingen omatchad bokförd rad med samma belopp och riktning.</p>}
              {canEdit && !candidates.length && <Link className="underline" href={`/hub/bokforing/ny?statement=${statement.id}&bank=${row.id}`}>Förbered kontering</Link>}
              {canEdit && candidates.length > 0 && <form action={saveBankReconciliationAction} className={formClass}>
                <FormScope organizationId={organizationId} operation="match" statementId={statement.id} />
                <input type="hidden" name="bankId" value={row.id} />
                <label className="grid gap-1">Bokförd rad
                  <select className={fieldClass} name="lineId" defaultValue="" required>
                    <option value="" disabled>Välj rad</option>
                    {candidates.map((line) => <option key={line.id} value={line.id}>{ledgerLabel(line)}</option>)}
                  </select>
                </label>
                <button className={buttonClass}>Matcha</button>
              </form>}
            </li>;
          })}
        </ul>
      </HubCard>
      <HubCard>
        <h2 className="font-semibold">Omatchade bokförda rader</h2>
        {!unmatchedLedger.length && <p>Inga omatchade bokförda rader.</p>}
        <ul className="space-y-2">
          {unmatchedLedger.map((row) => <li key={row.id}>
            <Link className="underline" href={`/hub/bokforing/verifikation/${row.journal_entry_id}`}>{ledgerLabel(row)}</Link>
          </li>)}
        </ul>
      </HubCard>
    </div>
    {canEdit && candidatePairs.length > 0 && <HubCard>
      <h2 className="font-semibold">Länkade återföringar</h2>
      <p>Bekräfta paret om varken originalet eller återföringen motsvarar en bankrörelse.</p>
      <ul className="mt-2 space-y-3">
        {candidatePairs.map(({ original, reversal }) => (
          <li key={`${original.id}-${reversal.id}`} className="flex flex-wrap items-center gap-3 border-t pt-2">
            <span>{ledgerLabel(original)} ↔ {ledgerLabel(reversal)}</span>
            <form action={saveBankReconciliationAction}>
              <FormScope organizationId={organizationId} operation="confirm_pair" statementId={statement.id} />
              <input type="hidden" name="originalLineId" value={original.id} />
              <input type="hidden" name="reversalLineId" value={reversal.id} />
              <button className={buttonClass}>Bekräfta utan bankrörelse</button>
            </form>
          </li>
        ))}
      </ul>
    </HubCard>}
    {reversalPairs.length > 0 && <HubCard>
      <h2 className="font-semibold">Återfört utan bankrörelse</h2>
      <ul className="mt-2 space-y-3">
        {reversalPairs.map((pair) => (
          <li key={pair.id} className="flex flex-wrap items-center gap-3 border-t pt-2">
            {[pair.original_line_id, pair.reversal_line_id].map((lineId) => {
              const row = ledgerById.get(lineId);
              return row && <Link key={lineId} className="underline" href={`/hub/bokforing/verifikation/${row.journal_entry_id}`}>{ledgerLabel(row)}</Link>;
            })}
            <time dateTime={pair.confirmed_at}>Bekräftad {new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Stockholm" }).format(new Date(pair.confirmed_at))}</time>
            {canEdit && <form action={saveBankReconciliationAction}>
              <FormScope organizationId={organizationId} operation="undo_pair" statementId={statement.id} />
              <input type="hidden" name="pairId" value={pair.id} />
              <button className={buttonClass}>Ångra parmarkering</button>
            </form>}
          </li>
        ))}
      </ul>
    </HubCard>}
    {matches.length > 0 && <HubCard>
      <h2 className="font-semibold">Matchade rader</h2>
      <ul className="space-y-3">
        {matches.map((match) => {
          const bankRow = bankRows.find((row) => row.id === match.bank_transaction_id);
          const ledgerRow = ledgerRows.find((row) => row.id === match.journal_line_id);
          return <li key={match.id} id={`bankrad-${match.bank_transaction_id}`} className="flex flex-wrap items-center gap-3 border-t pt-2">
            <span>{bankRow && bankLabel(bankRow)} ↔ {ledgerRow && ledgerLabel(ledgerRow)}</span>
            {canEdit && <form action={saveBankReconciliationAction}>
              <FormScope organizationId={organizationId} operation="undo" statementId={statement.id} />
              <input type="hidden" name="matchId" value={match.id} />
              <button className={buttonClass}>Ångra matchning</button>
            </form>}
          </li>;
        })}
      </ul>
    </HubCard>}
  </>;
}
