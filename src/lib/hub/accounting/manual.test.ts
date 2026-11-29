import assert from "node:assert/strict";
import test from "node:test";
import { parseManualJournalLines, summarizeManualAmounts } from "./manual.ts";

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
