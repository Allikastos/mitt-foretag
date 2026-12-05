import { parseSekToMinor } from "./presentation.ts";
import { isVatClassification, roundVat25Minor, type VatClassification } from "./vat.ts";

export type ManualJournalInputLine = {
  accountNumber: string;
  description?: string;
  debitSek: string;
  creditSek: string;
  vatClassification: string;
};

export type ManualJournalLine = {
  accountNumber: string;
  side: "debit" | "credit";
  description?: string;
  amountMinor: number;
  vatClassification: VatClassification;
};

export function euServiceTemplateLines(amountSek: string, expenseAccount: string, paymentAccount: string): ManualJournalInputLine[] {
  const base = parseSekToMinor(amountSek);
  const vat = roundVat25Minor(base);
  if (!vat || !Number.isSafeInteger(base + vat)) throw new Error("Beloppet ger ingen giltig kontering.");
  const line = (accountNumber: string, side: "debitSek" | "creditSek", minor: number, vatClassification: VatClassification) => ({
    accountNumber, debitSek: "", creditSek: "",
    [side]: `${Math.floor(minor / 100)}.${String(minor % 100).padStart(2, "0")}`, vatClassification,
  });
  return [
    line(expenseAccount, "debitSek", base, "eu_service_25_base"),
    line("2614", "creditSek", vat, "eu_service_25_output_vat"),
    line("2645", "debitSek", vat, "eu_service_25_input_vat"),
    line(paymentAccount, "creditSek", base, "none"),
  ];
}

export function parseManualJournalLines(lines: ManualJournalInputLine[]) {
  const parsed: ManualJournalLine[] = [];

  for (const [index, line] of lines.entries()) {
    const accountNumber = line.accountNumber.trim();
    if (!/^\d{4}$/.test(accountNumber)) {
      throw new Error(`Rad ${index + 1} måste ha ett konto från kontoplanen.`);
    }

    const debit = line.debitSek.trim() ? parseSekToMinor(line.debitSek) : 0;
    const credit = line.creditSek.trim() ? parseSekToMinor(line.creditSek) : 0;
    if ((debit > 0 && credit > 0) || (debit === 0 && credit === 0)) {
      throw new Error(`Rad ${index + 1} måste ha antingen debet eller kredit.`);
    }
    if (!isVatClassification(line.vatClassification)) {
      throw new Error(`Rad ${index + 1} måste ha en uttrycklig momsklassning.`);
    }

    parsed.push({
      accountNumber,
      ...(line.description?.trim() ? { description: line.description.trim() } : {}),
      side: debit > 0 ? "debit" : "credit",
      amountMinor: debit || credit,
      vatClassification: line.vatClassification,
    });
  }

  if (parsed.length < 2) {
    throw new Error("En manuell kontering behöver minst två rader.");
  }

  const debitTotal = parsed
    .filter((line) => line.side === "debit")
    .reduce((total, line) => total + line.amountMinor, 0);
  const creditTotal = parsed
    .filter((line) => line.side === "credit")
    .reduce((total, line) => total + line.amountMinor, 0);

  if (![debitTotal, creditTotal].every(Number.isSafeInteger)) throw new Error("Totalsumman är för stor.");
  if (debitTotal !== creditTotal) {
    throw new Error("Debet och kredit måste balansera innan utkastet kan sparas.");
  }

  return { lines: parsed, debitTotal, creditTotal };
}

export function summarizeManualAmounts(lines: ManualJournalInputLine[]) {
  let debit = 0, credit = 0, incomplete = false;
  const errors = lines.map(line => {
    try {
      const d = line.debitSek.trim() ? parseSekToMinor(line.debitSek) : 0;
      const c = line.creditSek.trim() ? parseSekToMinor(line.creditSek) : 0;
      if (d && c) throw new Error("Välj antingen debet eller kredit.");
      if (!d && !c) incomplete = true;
      if (!Number.isSafeInteger(debit + d) || !Number.isSafeInteger(credit + c)) throw new Error("Summan är för stor.");
      debit += d;
      credit += c;
      return "";
    } catch (error) {
      incomplete = true;
      return error instanceof Error ? error.message : "Ogiltigt belopp.";
    }
  });
  return { debit, credit, incomplete, errors };
}
