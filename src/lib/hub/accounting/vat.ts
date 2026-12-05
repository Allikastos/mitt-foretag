export const vatClassifications = [
  "none",
  "domestic_sales_25_base",
  "domestic_sales_25_vat",
  "domestic_purchase_25_base",
  "domestic_purchase_25_vat",
  "eu_service_25_base",
  "eu_service_25_output_vat",
  "eu_service_25_input_vat",
  "unsupported",
] as const;

export type VatClassification = (typeof vatClassifications)[number];

export type VatReportEntry = {
  id: string;
  postedOn: string;
  series: string;
  number: number;
  description: string;
};

export type VatReportLine = {
  accountNumber?: string;
  entryId: string;
  debitMinor: number;
  creditMinor: number;
  vatClassification: string | null;
};

export type VatReportPeriod = { from: string; to: string };

export const vatBoxMapping = {
  box05: {
    label: "Ruta 05 · Momspliktig försäljning i Sverige, exklusive moms",
    classifications: ["domestic_sales_25_base"],
  },
  box10: {
    label: "Ruta 10 · Utgående moms 25 %",
    classifications: ["domestic_sales_25_vat"],
  },
  box21: {
    label: "Ruta 21 · Inköp av tjänster från ett annat EU-land",
    classifications: ["eu_service_25_base"],
  },
  box30: {
    label: "Ruta 30 · Utgående moms 25 % på inköp",
    classifications: ["eu_service_25_output_vat"],
  },
  box48: {
    label: "Ruta 48 · Ingående moms att dra av",
    classifications: ["domestic_purchase_25_vat", "eu_service_25_input_vat"],
  },
  box49: {
    label: "Ruta 49 · Moms att betala eller få tillbaka",
    classifications: [],
  },
} as const;

const classificationSet = new Set<string>(vatClassifications);

export function isVatClassification(value: string): value is VatClassification {
  return classificationSet.has(value);
}

export function roundVat25Minor(taxableBaseMinor: number) {
  const sign = Math.sign(taxableBaseMinor);
  return sign * Math.round(Math.abs(taxableBaseMinor) / 4);
}

export function wholeKronorWithoutOres(minor: number) {
  return Math.trunc(minor / 100);
}

function amountFor(line: VatReportLine, classification: VatClassification) {
  switch (classification) {
    case "domestic_sales_25_base":
    case "domestic_sales_25_vat":
    case "eu_service_25_output_vat":
      return line.creditMinor - line.debitMinor;
    case "domestic_purchase_25_base":
    case "domestic_purchase_25_vat":
    case "eu_service_25_base":
    case "eu_service_25_input_vat":
      return line.debitMinor - line.creditMinor;
    default:
      return 0;
  }
}

function sum(lines: VatReportLine[], classification: VatClassification) {
  return lines
    .filter((line) => line.vatClassification === classification)
    .reduce((total, line) => total + amountFor(line, classification), 0);
}

type EntryIssue = {
  entry: VatReportEntry;
  reason: string;
};

type SupportedEntry = {
  entry: VatReportEntry;
  taxableBaseMinor: number;
  inputBaseMinor: number;
  outputVatMinor: number;
  inputVatMinor: number;
  euServiceBaseMinor?: number;
  euServiceOutputVatMinor?: number;
};

function classifyEntry(entry: VatReportEntry, lines: VatReportLine[]) {
  const classifications = lines.map((line) => line.vatClassification);
  if (classifications.some((classification) => !classification || !isVatClassification(classification))) {
    return { issue: { entry, reason: "Saknad eller okänd momsklassning på minst en rad." } satisfies EntryIssue };
  }

  if (classifications.includes("unsupported")) {
    return { issue: { entry, reason: "Har momsklassning som inte stöds i denna version." } satisfies EntryIssue };
  }

  const hasSales = classifications.some((classification) => classification?.startsWith("domestic_sales_25_"));
  const hasPurchase = classifications.some((classification) => classification?.startsWith("domestic_purchase_25_"));
  const hasEuService = classifications.some((classification) => classification?.startsWith("eu_service_25_"));
  if (hasEuService) {
    const euServiceBaseMinor = sum(lines, "eu_service_25_base");
    const euServiceOutputVatMinor = sum(lines, "eu_service_25_output_vat");
    const inputVatMinor = sum(lines, "eu_service_25_input_vat");
    const expectedVatMinor = roundVat25Minor(euServiceBaseMinor);
    const wrongSide = lines.some((line) =>
      line.vatClassification === "eu_service_25_output_vat" ? line.debitMinor !== 0 :
        (line.vatClassification === "eu_service_25_base" || line.vatClassification === "eu_service_25_input_vat") &&
        line.creditMinor !== 0
    );
    if (hasSales || hasPurchase || wrongSide || expectedVatMinor <= 0 ||
        euServiceOutputVatMinor !== expectedVatMinor || inputVatMinor !== expectedVatMinor) {
      return { issue: { entry, reason: "Inkonsekvent underlag eller moms för EU-tjänsteinköp med fullt avdrag." } satisfies EntryIssue };
    }
    return {
      supported: {
        entry,
        taxableBaseMinor: 0,
        inputBaseMinor: euServiceBaseMinor,
        outputVatMinor: euServiceOutputVatMinor,
        inputVatMinor,
        euServiceBaseMinor,
        euServiceOutputVatMinor,
      } satisfies SupportedEntry,
    };
  }
  if (hasSales && hasPurchase) {
    return { issue: { entry, reason: "Blandar försäljnings- och inköpsmoms i samma verifikation." } satisfies EntryIssue };
  }

  if (!hasSales && !hasPurchase) {
    return { supported: { entry, taxableBaseMinor: 0, inputBaseMinor: 0, outputVatMinor: 0, inputVatMinor: 0 } satisfies SupportedEntry };
  }

  if (hasSales) {
    const taxableBaseMinor = sum(lines, "domestic_sales_25_base");
    const outputVatMinor = sum(lines, "domestic_sales_25_vat");
    if (!taxableBaseMinor || outputVatMinor !== roundVat25Minor(taxableBaseMinor)) {
      return { issue: { entry, reason: "Saknar eller har inkonsekvent underlag/moms för svensk försäljning 25 %." } satisfies EntryIssue };
    }
    return { supported: { entry, taxableBaseMinor, inputBaseMinor: 0, outputVatMinor, inputVatMinor: 0 } satisfies SupportedEntry };
  }

  const inputBaseMinor = sum(lines, "domestic_purchase_25_base");
  const inputVatMinor = sum(lines, "domestic_purchase_25_vat");
  if (!inputBaseMinor || inputVatMinor !== roundVat25Minor(inputBaseMinor)) {
    return { issue: { entry, reason: "Saknar eller har inkonsekvent underlag/moms för svenskt inköp 25 %." } satisfies EntryIssue };
  }
  return { supported: { entry, taxableBaseMinor: 0, inputBaseMinor, outputVatMinor: 0, inputVatMinor } satisfies SupportedEntry };
}

export function buildVatReport(params: {
  entries: VatReportEntry[];
  lines: VatReportLine[];
  period: VatReportPeriod;
}) {
  const linesByEntry = new Map<string, VatReportLine[]>();
  for (const line of params.lines) {
    const current = linesByEntry.get(line.entryId) ?? [];
    current.push(line);
    linesByEntry.set(line.entryId, current);
  }

  const supported: SupportedEntry[] = [];
  const issues: EntryIssue[] = [];
  const entries = params.entries.filter(
    (entry) => entry.postedOn >= params.period.from && entry.postedOn <= params.period.to,
  );

  for (const entry of entries) {
    const result = classifyEntry(entry, linesByEntry.get(entry.id) ?? []);
    if ("issue" in result && result.issue) issues.push(result.issue);
    else supported.push(result.supported);
  }

  const taxableBaseMinor = supported.reduce((total, entry) => total + entry.taxableBaseMinor, 0);
  const inputBaseMinor = supported.reduce((total, entry) => total + entry.inputBaseMinor, 0);
  const outputVatMinor = supported.reduce((total, entry) => total + entry.outputVatMinor, 0);
  function rowsFor(box: "box21" | "box30" | "box48") {
    const boxClassifications: readonly string[] = vatBoxMapping[box].classifications;
    return supported.flatMap(({ entry }) => (linesByEntry.get(entry.id) ?? []).flatMap(line => {
      const classification = line.vatClassification;
      return classification && isVatClassification(classification) && boxClassifications.includes(classification)
        ? [{ entry, accountNumber: line.accountNumber, amountMinor: amountFor(line, classification) }]
        : [];
    }));
  }
  const rowsByBox = { box21: rowsFor("box21"), box30: rowsFor("box30"), box48: rowsFor("box48") };
  const inputVatMinor = rowsByBox.box48.reduce((total, row) => total + row.amountMinor, 0);
  const euServiceBaseMinor = rowsByBox.box21.reduce((total, row) => total + row.amountMinor, 0);
  const euServiceOutputVatMinor = rowsByBox.box30.reduce((total, row) => total + row.amountMinor, 0);
  const payableMinor = outputVatMinor - inputVatMinor;
  const box10 = wholeKronorWithoutOres(outputVatMinor - euServiceOutputVatMinor);
  const box30 = wholeKronorWithoutOres(euServiceOutputVatMinor);
  const box48 = wholeKronorWithoutOres(inputVatMinor);
  const boxes = {
    box05: wholeKronorWithoutOres(taxableBaseMinor),
    box10,
    box21: wholeKronorWithoutOres(euServiceBaseMinor),
    box30,
    box48,
    box49: box10 + box30 - box48,
  };

  return {
    entries: supported,
    rowsByBox,
    issues,
    taxableBaseMinor,
    inputBaseMinor,
    outputVatMinor,
    inputVatMinor,
    euServiceBaseMinor,
    euServiceOutputVatMinor,
    payableMinor,
    boxes,
  };
}
