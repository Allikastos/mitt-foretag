export type ReportAccountKind = "asset" | "liability" | "equity" | "income" | "expense";
export type ReportAccount = { accountNumber: string; name: string; kind: ReportAccountKind | string };
export type ReportEntry = { id: string; postedOn: string; series: string; number: number; description: string; postingRuleId?: string };
export type ReportLine = { entryId: string; accountNumber: string; debitMinor: number; creditMinor: number };

export type ReportPeriod = { from: string; to: string };

const mappedKinds = new Set<ReportAccountKind>(["asset", "liability", "equity", "income", "expense"]);
const yearEndResultTransferAccountNumber = "8999";
const normalBalance = (kind: ReportAccountKind) => kind === "asset" || kind === "expense" ? 1 : -1;
const dateIn = (date: string, period: ReportPeriod) => date >= period.from && date <= period.to;

export function buildAccountingReports(params: {
  accounts: ReportAccount[];
  entries: ReportEntry[];
  lines: ReportLine[];
  period: ReportPeriod;
  fiscalYearStart: string | null;
}) {
  const accounts = new Map(params.accounts.map((account) => [account.accountNumber, account]));
  const entries = new Map(params.entries.map((entry) => [entry.id, entry]));
  const transactions = params.lines.flatMap((line) => {
    const entry = entries.get(line.entryId);
    const account = accounts.get(line.accountNumber);
    return entry && account ? [{ ...line, entry, account }] : [];
  });
  const unmapped = [...new Set(params.lines.filter((line) => !mappedKinds.has(accounts.get(line.accountNumber)?.kind as ReportAccountKind)).map((line) => line.accountNumber))].sort();
  const balanceFor = (account: ReportAccount, lines: typeof transactions) =>
    lines.filter((line) => line.accountNumber === account.accountNumber).reduce((sum, line) => sum + normalBalance(account.kind as ReportAccountKind) * (line.debitMinor - line.creditMinor), 0);
  const mapped = params.accounts.filter((account): account is ReportAccount & { kind: ReportAccountKind } => mappedKinds.has(account.kind as ReportAccountKind));
  const periodLines = transactions.filter((line) => dateIn(line.entry.postedOn, params.period));
  const openingAtStart = (line: typeof transactions[number]) =>
    line.entry.postedOn === params.period.from && line.entry.postingRuleId === "ab_opening_balance";
  const beforeLines = transactions.filter((line) => line.entry.postedOn < params.period.from || openingAtStart(line));
  // Keep the opening voucher in the drill-down while excluding it from movements.
  const movementLines = periodLines.filter((line) => !openingAtStart(line));
  const toLines = transactions.filter((line) => line.entry.postedOn <= params.period.to);
  const ledger = mapped.map((account) => ({ account, openingMinor: balanceFor(account, beforeLines), debitMinor: movementLines.filter((line) => line.accountNumber === account.accountNumber).reduce((sum, line) => sum + line.debitMinor, 0), creditMinor: movementLines.filter((line) => line.accountNumber === account.accountNumber).reduce((sum, line) => sum + line.creditMinor, 0), closingMinor: balanceFor(account, toLines), transactions: periodLines.filter((line) => line.accountNumber === account.accountNumber) })).filter((row) => row.openingMinor || row.debitMinor || row.creditMinor || row.closingMinor);
  // 8999 is presented separately in the income statement and still settles the balance sheet result.
  const beforeTransferAccounts = mapped.filter((account) => account.accountNumber !== yearEndResultTransferAccountNumber);
  const income = beforeTransferAccounts.filter((account) => account.kind === "income").map((account) => ({ account, amountMinor: balanceFor(account, periodLines) })).filter((row) => row.amountMinor);
  const expenses = beforeTransferAccounts.filter((account) => account.kind === "expense").map((account) => ({ account, amountMinor: balanceFor(account, periodLines) })).filter((row) => row.amountMinor);
  const transferLines = periodLines.filter((line) => line.accountNumber === yearEndResultTransferAccountNumber);
  const resultTransfer = transferLines.length ? {
    accountNumber: yearEndResultTransferAccountNumber,
    amountMinor: transferLines.reduce((sum, line) => sum + line.creditMinor - line.debitMinor, 0),
  } : null;
  const revenueMinor = income.reduce((sum, row) => sum + row.amountMinor, 0);
  const expenseMinor = expenses.reduce((sum, row) => sum + row.amountMinor, 0);
  const fiscalYearStart = params.fiscalYearStart;
  const currentYearLines = fiscalYearStart ? transactions.filter((line) => line.entry.postedOn >= fiscalYearStart && line.entry.postedOn <= params.period.to) : [];
  const currentResultMinor = mapped.filter((account) => account.kind === "income" || account.kind === "expense").reduce((sum, account) => sum + (account.kind === "income" ? balanceFor(account, currentYearLines) : -balanceFor(account, currentYearLines)), 0);
  const balance = (kind: ReportAccountKind) => mapped.filter((account) => account.kind === kind).map((account) => ({ account, amountMinor: balanceFor(account, toLines) })).filter((row) => row.amountMinor);
  return { ledger, income, expenses, revenueMinor, expenseMinor, resultMinor: revenueMinor - expenseMinor, resultTransfer, assets: balance("asset"), equity: balance("equity"), liabilities: balance("liability"), currentResultMinor, unmapped };
}
