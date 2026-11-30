import assert from "node:assert/strict";
import test from "node:test";
import { euServiceTemplateLines, parseManualJournalLines, summarizeManualAmounts } from "./manual.ts";

test("EU service template proposes four balanced Workspace lines", () => {
  const { lines } = parseManualJournalLines(euServiceTemplateLines("153,00", "4535", "1940"));
  assert.deepEqual(lines.map(({ accountNumber, side, amountMinor }) => [accountNumber, side, amountMinor]), [
    ["4535", "debit", 15300], ["2614", "credit", 3825], ["2645", "debit", 3825], ["1940", "credit", 15300],
  ]);
  assert.throws(() => euServiceTemplateLines("0,00", "4535", "1940"));
});

test("manual journal lines preserve exact öre amounts and balance", () => {
  const result = parseManualJournalLines([
    { accountNumber: "1930", debitSek: "1 250,50", creditSek: "", vatClassification: "none" },
    { accountNumber: "3041", debitSek: "", creditSek: "1 250,50", vatClassification: "domestic_sales_25_base" },
  ]);

  assert.deepEqual(result.lines, [
    { accountNumber: "1930", side: "debit", amountMinor: 125_050, vatClassification: "none" },
    { accountNumber: "3041", side: "credit", amountMinor: 125_050, vatClassification: "domestic_sales_25_base" },
  ]);
  assert.equal(result.debitTotal, result.creditTotal);
});

test("manual journal lines reject an invalid account, ambiguous row and imbalance", () => {
  assert.throws(() => parseManualJournalLines([
    { accountNumber: "bad", debitSek: "10", creditSek: "", vatClassification: "none" },
    { accountNumber: "1930", debitSek: "", creditSek: "10", vatClassification: "none" },
  ]), /konto/);
  assert.throws(() => parseManualJournalLines([
    { accountNumber: "1930", debitSek: "10", creditSek: "1", vatClassification: "none" },
    { accountNumber: "3041", debitSek: "", creditSek: "9", vatClassification: "none" },
  ]), /antingen debet eller kredit/);
  assert.throws(() => parseManualJournalLines([
    { accountNumber: "1930", debitSek: "10", creditSek: "", vatClassification: "none" },
    { accountNumber: "3041", debitSek: "", creditSek: "9", vatClassification: "none" },
  ]), /balansera/);
  assert.throws(() => parseManualJournalLines([
    { accountNumber: "1930", debitSek: "10", creditSek: "", vatClassification: "" },
    { accountNumber: "3041", debitSek: "", creditSek: "10", vatClassification: "none" },
  ]), /momsklassning/);
});

test("invalid amounts cannot balance and one öre remains visible", () => {
  const row = {accountNumber:"1930", debitSek:"12,01", creditSek:"", vatClassification:"none"};
  const credit = {...row, debitSek:"", creditSek:"12,00"};
  const valid = summarizeManualAmounts([row, credit]);
  assert.equal(valid.incomplete, false);
  assert.equal(valid.debit - valid.credit, 1);
  const invalid = summarizeManualAmounts([{...row, debitSek:"12,abc"}, credit]);
  assert.ok(invalid.incomplete && invalid.errors[0]);
  assert.equal(invalid.credit, 1200);
});
