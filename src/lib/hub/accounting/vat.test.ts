import assert from "node:assert/strict";
import test from "node:test";
import { buildVatReport, wholeKronorWithoutOres } from "./vat.ts";
import { vatReportPeriod } from "./report-period.ts";

const entries = [
  { id: "sale", postedOn: "2026-01-31", series: "A", number: 1, description: "Försäljning" },
  { id: "purchase", postedOn: "2026-02-15", series: "A", number: 2, description: "Inköp" },
  { id: "correction", postedOn: "2026-02-28", series: "A", number: 3, description: "Rättelse" },
  { id: "draft", postedOn: "2026-02-20", series: "A", number: 99, description: "Får inte komma från utkast" },
  { id: "boundary", postedOn: "2026-03-01", series: "A", number: 4, description: "Efter perioden" },
  { id: "unknown", postedOn: "2026-02-10", series: "A", number: 5, description: "Historisk rad" },
];

const lines = [
  { entryId: "sale", debitMinor: 125_00, creditMinor: 0, vatClassification: "none" },
  { entryId: "sale", debitMinor: 0, creditMinor: 100_00, vatClassification: "domestic_sales_25_base" },
  { entryId: "sale", debitMinor: 0, creditMinor: 25_00, vatClassification: "domestic_sales_25_vat" },
  { entryId: "purchase", debitMinor: 80_00, creditMinor: 0, vatClassification: "domestic_purchase_25_base" },
  { entryId: "purchase", debitMinor: 20_00, creditMinor: 0, vatClassification: "domestic_purchase_25_vat" },
  { entryId: "purchase", debitMinor: 0, creditMinor: 100_00, vatClassification: "none" },
  { entryId: "correction", debitMinor: 25_00, creditMinor: 0, vatClassification: "none" },
  { entryId: "correction", debitMinor: 20_00, creditMinor: 0, vatClassification: "domestic_sales_25_base" },
  { entryId: "correction", debitMinor: 5_00, creditMinor: 0, vatClassification: "domestic_sales_25_vat" },
  { entryId: "draft", debitMinor: 125_00, creditMinor: 0, vatClassification: "none" },
  { entryId: "draft", debitMinor: 0, creditMinor: 100_00, vatClassification: "domestic_sales_25_base" },
  { entryId: "draft", debitMinor: 0, creditMinor: 25_00, vatClassification: "domestic_sales_25_vat" },
  { entryId: "boundary", debitMinor: 125_00, creditMinor: 0, vatClassification: "none" },
  { entryId: "boundary", debitMinor: 0, creditMinor: 100_00, vatClassification: "domestic_sales_25_base" },
  { entryId: "boundary", debitMinor: 0, creditMinor: 25_00, vatClassification: "domestic_sales_25_vat" },
  { entryId: "unknown", debitMinor: 125_00, creditMinor: 0, vatClassification: null },
];

test("first VAT day excludes preceding entries even for an explicit earlier report start", () => {
  const requested = { from: "2026-01-01", to: "2026-02-28" };
  assert.deepEqual(vatReportPeriod(requested, null), requested);
  const period = vatReportPeriod(requested, "2026-02-01");
  assert.deepEqual(period, { from: "2026-02-01", to: requested.to });
  const report = buildVatReport({ entries: entries.slice(0, 2), lines, period });
  assert.equal(report.outputVatMinor, 0);
  assert.equal(report.inputVatMinor, 20_00);
});

test("VAT report totals only explicit posted classifications and handles a correction", () => {
  const report = buildVatReport({
    entries: entries.filter((entry) => entry.id !== "draft"),
    lines,
    period: { from: "2026-01-01", to: "2026-02-28" },
  });

  assert.equal(report.taxableBaseMinor, 80_00);
  assert.equal(report.outputVatMinor, 20_00);
  assert.equal(report.inputBaseMinor, 80_00);
  assert.equal(report.inputVatMinor, 20_00);
  assert.equal(report.payableMinor, 0);
  assert.deepEqual(report.boxes, { box05: 80, box10: 20, box21: 0, box30: 0, box48: 20, box49: 0 });
  assert.equal(report.entries.length, 3);
  assert.deepEqual(report.issues.map((issue) => issue.entry.id), ["unknown"]);
});

test("VAT report does not silently include unsupported or mismatched VAT data", () => {
  const report = buildVatReport({
    entries: [
      { id: "unsupported", postedOn: "2026-02-01", series: "A", number: 6, description: "EU" },
      { id: "mismatch", postedOn: "2026-02-02", series: "A", number: 7, description: "Fel moms" },
    ],
    lines: [
      { entryId: "unsupported", debitMinor: 100, creditMinor: 0, vatClassification: "unsupported" },
      { entryId: "mismatch", debitMinor: 0, creditMinor: 100, vatClassification: "domestic_sales_25_base" },
      { entryId: "mismatch", debitMinor: 0, creditMinor: 24, vatClassification: "domestic_sales_25_vat" },
    ],
    period: { from: "2026-02-01", to: "2026-02-28" },
  });

  assert.equal(report.taxableBaseMinor, 0);
  assert.equal(report.outputVatMinor, 0);
  assert.equal(report.issues.length, 2);
});

const workspaceEntry = { id: "workspace", postedOn: "2026-10-31", series: "A", number: 8, description: "Syntetiskt Workspace-inköp" };
const workspaceLines: typeof lines = [
  { entryId: "workspace", debitMinor: 153_00, creditMinor: 0, vatClassification: "eu_service_25_base" },
  { entryId: "workspace", debitMinor: 0, creditMinor: 153_00, vatClassification: "none" },
  { entryId: "workspace", debitMinor: 0, creditMinor: 38_25, vatClassification: "eu_service_25_output_vat" },
  { entryId: "workspace", debitMinor: 38_25, creditMinor: 0, vatClassification: "eu_service_25_input_vat" },
];
const workspacePeriod = { from: "2026-04-05", to: "2026-12-31" };

test("VAT report includes a fully deductible EU service with zero net VAT", () => {
  const report = buildVatReport({ entries: [workspaceEntry], lines: workspaceLines, period: workspacePeriod });

  assert.deepEqual(report.issues, []);
  assert.equal(report.euServiceBaseMinor, 153_00);
  assert.equal(report.euServiceOutputVatMinor, 38_25);
  assert.equal(report.inputVatMinor, 38_25);
  assert.equal(report.payableMinor, 0);
  assert.deepEqual(report.boxes, { box05: 0, box10: 0, box21: 153, box30: 38, box48: 38, box49: 0 });
  assert.deepEqual(Object.values(report.rowsByBox).map(rows => rows.map(row => [row.entry.id, row.amountMinor])),
    [[["workspace", 15300]], [["workspace", 3825]], [["workspace", 3825]]]);
});

test("VAT report keeps Swedish output VAT separate from EU output VAT", () => {
  const report = buildVatReport({
    entries: [...entries.filter((entry) => ["sale", "purchase"].includes(entry.id)), workspaceEntry],
    lines: [...lines, ...workspaceLines],
    period: { from: "2026-01-01", to: "2026-12-31" },
  });

  assert.deepEqual(report.issues, []);
  assert.equal(report.outputVatMinor, 63_25);
  assert.equal(report.inputVatMinor, 58_25);
  assert.equal(report.payableMinor, 5_00);
  assert.deepEqual(report.boxes, { box05: 100, box10: 25, box21: 153, box30: 38, box48: 58, box49: 5 });
});

test("VAT report flags incomplete EU VAT, incorrect amounts and mixed classifications", () => {
  const variants = [
    workspaceLines.slice(0, -1),
    workspaceLines.map((line) => line.vatClassification === "eu_service_25_input_vat" ? { ...line, debitMinor: 38_24 } : line),
    workspaceLines.map((line) => line.vatClassification === "none" ? { ...line, vatClassification: "domestic_purchase_25_base" } : line),
    workspaceLines.map((line) => ({ ...line, debitMinor: line.creditMinor, creditMinor: line.debitMinor })),
  ];
  for (const variant of variants) {
    const report = buildVatReport({ entries: [workspaceEntry], lines: variant, period: workspacePeriod });
    assert.deepEqual(report.issues.map(({ entry }) => entry.id), ["workspace"]);
    assert.deepEqual(report.boxes, { box05: 0, box10: 0, box21: 0, box30: 0, box48: 0, box49: 0 });
    assert.deepEqual(report.rowsByBox, { box21: [], box30: [], box48: [] });
  }
});

test("declaration boxes discard öres while accounting remains exact in minor units", () => {
  assert.equal(wholeKronorWithoutOres(10_099), 100);
  assert.equal(wholeKronorWithoutOres(-10_099), -100);
});
