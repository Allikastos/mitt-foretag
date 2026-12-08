import assert from "node:assert/strict";
import test from "node:test";
import { buildAccountingReports } from "./reports.ts";

test("reports use posted lines only and reconcile ledger, profit and balance", () => {
  const accounts = [{ accountNumber: "1930", name: "Bank", kind: "asset" }, { accountNumber: "2018", name: "Insättning", kind: "equity" }, { accountNumber: "3041", name: "Försäljning", kind: "income" }, { accountNumber: "5460", name: "Material", kind: "expense" }];
  const entries = [{ id: "prior", postedOn: "2026-01-31", series: "A", number: 1, description: "Ingående" }, { id: "sale", postedOn: "2026-02-15", series: "A", number: 2, description: "Försäljning" }, { id: "cost", postedOn: "2026-02-28", series: "A", number: 3, description: "Kostnad" }, { id: "other", postedOn: "2026-03-01", series: "A", number: 4, description: "Senare" }];
  const lines = [{ entryId: "prior", accountNumber: "1930", debitMinor: 10000, creditMinor: 0 }, { entryId: "prior", accountNumber: "2018", debitMinor: 0, creditMinor: 10000 }, { entryId: "sale", accountNumber: "1930", debitMinor: 12500, creditMinor: 0 }, { entryId: "sale", accountNumber: "3041", debitMinor: 0, creditMinor: 12500 }, { entryId: "cost", accountNumber: "5460", debitMinor: 3000, creditMinor: 0 }, { entryId: "cost", accountNumber: "1930", debitMinor: 0, creditMinor: 3000 }, { entryId: "other", accountNumber: "1930", debitMinor: 1, creditMinor: 0 }, { entryId: "other", accountNumber: "3041", debitMinor: 0, creditMinor: 1 }];
  const report = buildAccountingReports({ accounts, entries, lines, period: { from: "2026-02-01", to: "2026-02-28" }, fiscalYearStart: "2026-01-01" });
  assert.equal(report.ledger.find((row) => row.account.accountNumber === "1930")?.openingMinor, 10000);
  assert.equal(report.ledger.find((row) => row.account.accountNumber === "1930")?.closingMinor, 19500);
  assert.equal(report.revenueMinor, 12500); assert.equal(report.expenseMinor, 3000); assert.equal(report.resultMinor, 9500);
  assert.equal(report.currentResultMinor, 9500); assert.equal(report.assets.reduce((s, r) => s + r.amountMinor, 0), 19500); assert.equal(report.equity.reduce((s, r) => s + r.amountMinor, 0) + report.currentResultMinor, 19500);
});

for (const scenario of [
  { name: "loss", revenueMinor: 0, resultMinor: -15000, transferDebit: 0, transferCredit: 15000 },
  { name: "profit", revenueMinor: 30000, resultMinor: 15000, transferDebit: 15000, transferCredit: 0 },
]) {
  test(`reports present a year-end ${scenario.name} transfer separately and settle the balance sheet result`, () => {
    const accounts = [
      { accountNumber: "1930", name: "Bank", kind: "asset" },
      { accountNumber: "2019", name: "Årets resultat", kind: "equity" },
      { accountNumber: "3041", name: "Försäljning", kind: "income" },
      { accountNumber: "5460", name: "Material", kind: "expense" },
      { accountNumber: "6992", name: "Övriga kostnader", kind: "expense" },
      { accountNumber: "8999", name: "Årets resultat", kind: "expense" },
    ];
    const transfer = { id: "transfer", postedOn: "2026-12-31", series: "A", number: 5, description: "Omföring" };
    const sale = { id: "sale", postedOn: "2026-11-28", series: "A", number: 3, description: "Försäljning" };
    const entries = [
      { id: "cost", postedOn: "2026-11-28", series: "A", number: 4, description: "Kostnader" },
      transfer,
    ];
    const lines = [
      { entryId: "cost", accountNumber: "1930", debitMinor: 0, creditMinor: 15000 },
      { entryId: "cost", accountNumber: "5460", debitMinor: 10000, creditMinor: 0 },
      { entryId: "cost", accountNumber: "6992", debitMinor: 5000, creditMinor: 0 },
      { entryId: transfer.id, accountNumber: "2019", debitMinor: scenario.transferCredit, creditMinor: scenario.transferDebit },
      { entryId: transfer.id, accountNumber: "8999", debitMinor: scenario.transferDebit, creditMinor: scenario.transferCredit },
    ];
    if (scenario.revenueMinor > 0) {
      entries.push(sale);
      lines.push(
        { entryId: sale.id, accountNumber: "1930", debitMinor: scenario.revenueMinor, creditMinor: 0 },
        { entryId: sale.id, accountNumber: "3041", debitMinor: 0, creditMinor: scenario.revenueMinor },
      );
    }
    const from = "2026-04-06";
    const before = buildAccountingReports({ accounts, entries, lines, period: { from, to: "2026-12-30" }, fiscalYearStart: from });
    const after = buildAccountingReports({ accounts, entries, lines, period: { from, to: "2026-12-31" }, fiscalYearStart: from });
    assert.equal(before.resultTransfer, null);
    assert.equal(before.currentResultMinor, scenario.resultMinor);
    for (const report of [before, after]) {
      assert.equal(report.revenueMinor, scenario.revenueMinor);
      assert.equal(report.expenseMinor, 15000);
      assert.equal(report.resultMinor, scenario.resultMinor);
      assert.deepEqual(report.expenses.map(({ account }) => account.accountNumber), ["5460", "6992"]);
    }
    assert.deepEqual(after.resultTransfer, { accountNumber: "8999", amountMinor: -scenario.resultMinor });
    assert.deepEqual(after.ledger.find(({ account }) => account.accountNumber === "8999")?.transactions.map(({ entry }) => entry), [transfer]);
    assert.equal(after.equity.find(({ account }) => account.accountNumber === "2019")?.amountMinor, scenario.resultMinor);
    assert.equal(after.currentResultMinor, 0);
    const total = (rows: { amountMinor: number }[]) => rows.reduce((sum, row) => sum + row.amountMinor, 0);
    assert.equal(total(after.assets) - total(after.equity) - total(after.liabilities) - after.currentResultMinor, 0);
  });
}

test("an AB opening voucher contributes to opening and closing balances and remains traceable", () => {
  const startsOn = "2026-04-05";
  const entry = {
    id: "opening", postedOn: startsOn, series: "A", number: 1,
    description: "Öppningsbalans", postingRuleId: "ab_opening_balance",
  };
  const report = buildAccountingReports({
    accounts: [
      { accountNumber: "1930", name: "Företagskonto", kind: "asset" },
      { accountNumber: "2081", name: "Aktiekapital", kind: "equity" },
    ],
    entries: [entry],
    lines: [
      { entryId: entry.id, accountNumber: "1930", debitMinor: 2500000, creditMinor: 0 },
      { entryId: entry.id, accountNumber: "2081", debitMinor: 0, creditMinor: 2500000 },
    ],
    period: { from: startsOn, to: "2026-12-31" },
    fiscalYearStart: startsOn,
  });
  assert.equal(report.assets[0]?.amountMinor, 2500000);
  assert.equal(report.equity[0]?.amountMinor, 2500000);
  assert.equal(report.resultMinor, 0);
  for (const row of report.ledger) {
    assert.equal(row.openingMinor, 2500000);
    assert.equal(row.closingMinor, 2500000);
    assert.equal(row.debitMinor + row.creditMinor, 0);
    assert.equal(row.transactions[0]?.entry.id, entry.id);
  }
  assert.equal(report.ledger.length, 2);
});
