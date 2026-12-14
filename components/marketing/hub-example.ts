// One synthetic example, shared by the start page, /hubben and /hubben/exempel.
//
// The figures and links come from the local synthetic Altura Nova pilot
// (docs/implementation-status.md, "Lokal syntetisk testperiod för Altura
// Nova-piloten" and the A1 row in "Verifikationer, underlag och rapporter"):
// a Swedish purchase on 28 November 2026, 125 kr including 25 kr VAT, paid
// from the business account and posted as A1 after a separate approval.
// Verified there: A1 opened from the account 5460 ledger, the income
// statement showed 100 kr in costs, the VAT report showed 25 kr in box 48 and
// -25 kr in box 49 for the day, and the receipt and A1 linked to each other.
//
// Descriptions and the receipt layout are illustrative. Change a figure here
// only after the same chain has been verified again in the Hub.

export const hubExample = {
  company: "syntetiskt testföretag",
  date: "2026-11-28",
  dateLabel: "28 november 2026",
  voucher: "A1",
  description: "Inköp av förbrukningsmaterial",
  total: "125,00 kr",
  net: "100,00 kr",
  vat: "25,00 kr",
  rows: [
    { account: "5460", name: "Förbrukningsmaterial", debit: "100,00", credit: "" },
    { account: "2641", name: "Debiterad ingående moms", debit: "25,00", credit: "" },
    { account: "1930", name: "Företagskonto", debit: "", credit: "125,00" },
  ],
  vatBoxes: [
    { box: "48", label: "Ingående moms att dra av", amount: "25,00 kr" },
    { box: "49", label: "Moms att betala eller få tillbaka", amount: "−25,00 kr" },
  ],
} as const;

export const hubExampleSource =
  "Siffrorna och sambanden kommer från ett syntetiskt testföretag i Hubbens lokala testmiljö. Kvittot är fiktivt.";
