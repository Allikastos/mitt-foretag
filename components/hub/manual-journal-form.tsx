"use client";

import Link from "next/link";
import { useId, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { saveManualJournalDraftAction } from "@/app/hub/accounting-actions";
import { euServiceTemplateLines, parseManualJournalLines, summarizeManualAmounts, type ManualJournalInputLine } from "@/src/lib/hub/accounting/manual";

type Account = { account_number: string; name: string; kind: string };
const blank = (id: number, openingDate?: string) => ({ id, accountNumber: "", description: "", debitSek: "", creditSek: "", vatClassification: openingDate ? "none" : "" });
const money = (minor: number) => (minor / 100).toLocaleString("sv-SE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const field = "min-w-0 w-full rounded border border-stone-300 bg-white px-2 py-1.5 focus-visible:outline-2 focus-visible:outline-blue-700";

export function ManualJournalForm({ organizationId, accounts, requestKey, allowEuServiceVat, documents, bank, openingDate }: {
  organizationId: string; accounts: Account[]; requestKey: string; allowEuServiceVat: boolean;
  openingDate?: string;
  bank?: { id: string; booked_on: string; description: string | null; amount_minor: number; href: string };
  documents?: { id: string; file_name: string; created_at: string }[];
}) {
  const [rows, setRows] = useState(() => [bank ? { ...blank(1), accountNumber: "1930", vatClassification: "none",
    debitSek: bank.amount_minor > 0 ? money(bank.amount_minor) : "",
    creditSek: bank.amount_minor < 0 ? money(-bank.amount_minor) : "" } : blank(1, openingDate), blank(2, openingDate)]);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const [balanceRowId, setBalanceRowId] = useState("");
  const key = useRef(requestKey);
  const next = useRef(3);
  const focus = useRef<number | null>(null);
  const inputs = useRef(new Map<number, HTMLInputElement>());
  const list = useId();
  const summaryRef = useRef<HTMLDivElement>(null);
  const compactLabel = "block text-xs font-medium text-stone-600 md:sr-only";
  const summary = summarizeManualAmounts(rows);
  const diff = summary.debit - summary.credit;
  const heading = ["Konto", "Radtext", "Debet", "Kredit", "Moms", "Åtgärd"];
  const grid = "md:grid md:grid-cols-[minmax(6rem,1fr)_minmax(5rem,1fr)_minmax(4rem,.65fr)_minmax(4rem,.65fr)_minmax(6rem,1fr)_2rem] md:gap-2";

  useLayoutEffect(() => {
    if (focus.current !== null) inputs.current.get(focus.current)?.focus();
    focus.current = null;
  }, [rows]);

  function change(id: number, name: keyof ManualJournalInputLine, value: string) {
    setRows(previous => previous.map(row => row.id === id ? { ...row, [name]: value } : row));
    setError("");
  }
  function append() {
    const id = next.current++;
    focus.current = id;
    setRows(previous => [...previous, blank(id, openingDate)]);
  }
  function fillEuTemplate(form: HTMLFormElement | null) {
    if (!form) return;
    const values = new FormData(form);
    const expense = values.get("eu_expense");
    const payment = values.get("eu_payment");
    const amount = values.get("eu_invoice_amount");
    if (typeof amount !== "string" || typeof expense !== "string" || typeof payment !== "string" ||
        !expense || !payment) {
      setError("Ange fakturabelopp och välj kostnads- och betalkonto.");
      return;
    }
    try {
      const proposed = euServiceTemplateLines(amount, expense, payment);
      if (proposed.some(line => !accounts.some(account => account.account_number === line.accountNumber))) {
        throw new Error("Mallen kräver aktiva konton, inklusive momskontona 2614 och 2645.");
      }
      setRows(proposed.map(line => ({ ...line, id: next.current++, description: "" })));
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Kontrollera fakturabeloppet.");
    }
  }
  function remove(index: number) {
    focus.current = rows[index + 1]?.id ?? rows[index - 1].id;
    setRows(previous => previous.filter(row => row.id !== rows[index].id));
  }
  function validateRows() {
    parseManualJournalLines(rows);
    const missing = rows.findIndex(row => !accounts.some(account => account.account_number === row.accountNumber));
    if (missing >= 0) throw new Error(`Rad ${missing + 1} behöver ett aktivt konto från kontoplanen.`);
  }

  const hasAmountError = summary.errors.some(Boolean);
  const isEmpty = rows.every(row => !row.accountNumber.trim() && !row.debitSek.trim() && !row.creditSek.trim());
  let summaryMessage: string;
  let balanced = false;
  if (isEmpty) {
    summaryMessage = "Välj konto och fyll i belopp";
  } else if (hasAmountError) {
    summaryMessage = "Kontrollera beloppen på markerade rader";
  } else if (diff) {
    summaryMessage = `${money(Math.abs(diff))} kr saknas i ${diff > 0 ? "kredit" : "debet"}`;
  } else if (summary.incomplete) {
    summaryMessage = "Fyll i belopp på alla rader";
  } else {
    try {
      validateRows();
      summaryMessage = "Balanserad · debet och kredit är lika";
      balanced = true;
    } catch (reason) {
      summaryMessage = reason instanceof Error ? reason.message : "Kontrollera konteringen.";
    }
  }

  function canBalanceOn(row: (typeof rows)[number]) {
    return !(bank && row.id === 1) &&
      !row.debitSek.trim() && !row.creditSek.trim() &&
      accounts.some(account => account.account_number === row.accountNumber);
  }

  const balanceRows = hasAmountError || !diff ? [] : rows.filter(canBalanceOn);
  const balanceSide = diff > 0 ? "creditSek" : "debitSek";
  const balanceLabel = diff > 0 ? "kredit" : "debet";
  const selectedBalanceRow = balanceRows.find(row => String(row.id) === balanceRowId);

  function applyBalance() {
    if (!selectedBalanceRow) return;

    setRows(previous => {
      const current = summarizeManualAmounts(previous);
      if (current.errors.some(Boolean) || current.debit - current.credit !== diff) return previous;

      return previous.map(row => row.id === selectedBalanceRow.id && canBalanceOn(row)
        ? { ...row, [balanceSide]: money(Math.abs(diff)) }
        : row);
    });
    setBalanceRowId("");
    setError("");
    summaryRef.current?.focus();
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || saved) return;
    const data = new FormData(event.currentTarget);
    try {
      validateRows();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Kontrollera konteringen.");
      return;
    }
    data.set("lines_json", JSON.stringify(rows));
    data.set("request_key", key.current);
    setBusy(true);
    try {
      const result = await saveManualJournalDraftAction(data);
      if (result.draftId) setSaved(result.draftId);
      else setError(result.error ?? "Utkastet kunde inte sparas.");
    } catch {
      setError("Sparandet kunde inte bekräftas. Kontrollera aktivt företag och försök igen.");
    } finally { setBusy(false); }
  }
  if (saved) return <div role="status"><p className="font-semibold">Utkast sparat för granskning</p>
    <Link className="underline" href={`/hub/bokforing#${saved}`}>Öppna utkastet i granskningskön</Link></div>;

  return <form onSubmit={save} className="text-sm">
    <fieldset disabled={busy} className="min-w-0 space-y-4">
      {bank && <><input type="hidden" name="bank_transaction_id" value={bank.id} />
        <Link href={bank.href} className="underline">Tillbaka till bankraden</Link></>}
      {openingDate && <input type="hidden" name="opening_balance" value="1" />}
      <input type="hidden" name="organization_id" value={organizationId}/>
      <div className="grid gap-3 sm:grid-cols-[10rem_4rem_1fr]">
        <label>Datum<input name="happened_on" type="date" defaultValue={openingDate ?? bank?.booked_on} readOnly={Boolean(openingDate || bank)} className={field} required/></label>
        <div>Serie<p className="py-2 font-mono">A</p></div>
        <label>Beskrivning<input name="description" defaultValue={bank ? bank.description?.trim() || "Banktransaktion" : openingDate ? "Öppningsbalans" : undefined} maxLength={500} className={field} required/></label>
      </div>
      <datalist id={list}>{accounts.map(a => <option key={a.account_number} value={a.account_number} label={a.account_number + " · " + a.name}/>)}</datalist>
      {allowEuServiceVat && !bank && (
        <details className="rounded border p-3">
          <summary className="cursor-pointer font-semibold">EU-tjänst 25 %</summary>
          <p className="mt-2">För en fullt betald EU-tjänst med full avdragsrätt. Förslaget ersätter raderna i konteringsbordet.</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            <label>Fakturabelopp i SEK<input name="eu_invoice_amount" inputMode="decimal" className={field} /></label>
            <label>Kostnadskonto
              <select name="eu_expense" className={field} defaultValue={accounts.some(a => a.account_number === "4535" && a.kind === "expense") ? "4535" : ""}>
                <option value="">Välj kostnadskonto</option>
                {accounts.filter(a => a.kind === "expense").map(a => <option key={a.account_number} value={a.account_number}>{a.account_number} · {a.name}</option>)}
              </select>
            </label>
            <label>Betalkonto
              <select name="eu_payment" className={field} defaultValue={accounts.some(a => a.account_number === "1930") ? "1930" : ""}>
                <option value="">Välj betalkonto</option>
                {accounts.filter(a => ["1930", "1940"].includes(a.account_number)).map(a => <option key={a.account_number} value={a.account_number}>{a.account_number} · {a.name}</option>)}
              </select>
            </label>
          </div>
          <button type="button" className="mt-2 rounded border px-3 py-2" onClick={event => fillEuTemplate(event.currentTarget.form)}>Föreslå fyra rader</button>
        </details>
      )}
      <div>
        <div aria-hidden="true" className={`hidden border-y bg-stone-100 p-2 font-semibold ${grid}`}>
          {heading.map(title => <span key={title}>{title === "Åtgärd" ? "" : title}</span>)}
        </div>
        {rows.map((row, i) => <div key={row.id} role="group" aria-label={`Rad ${i + 1}`} className="border-b p-2">
          <div className={`grid grid-cols-2 gap-2 ${grid}`}>
            <label><span className={compactLabel}>Konto</span><input className={field} aria-label={`Konto rad ${i+1}`} list={list} autoComplete="off" required
              ref={el => { if (el) inputs.current.set(row.id, el); else inputs.current.delete(row.id); }}
              readOnly={!!bank && row.id === 1} value={row.accountNumber} onChange={e => change(row.id,"accountNumber",e.target.value)}/>
              <small>{accounts.find(a => a.account_number === row.accountNumber)?.name}</small></label>
            <label><span className={compactLabel}>Radtext</span><input className={field} value={row.description} maxLength={500} onChange={e => change(row.id,"description",e.target.value)}/></label>
            {(["debitSek","creditSek"] as const).map((name,j) => <label key={name}><span className={compactLabel}>{heading[j+2]}</span>
              <input className={field + " text-right tabular-nums"} inputMode="decimal" readOnly={!!bank && row.id === 1} value={row[name]} placeholder="0,00" onChange={e => change(row.id,name,e.target.value)}/></label>)}
            {openingDate ? <span>Ingen moms</span> : <label><span className={compactLabel}>Moms</span><select className={field} required disabled={!!bank && row.id === 1} value={row.vatClassification} onChange={e => change(row.id,"vatClassification",e.target.value)}>
              <option value="">Välj moms</option><option value="none">Ingen moms</option><option value="domestic_sales_25_base">Försäljning 25 %</option><option value="domestic_sales_25_vat">Utgående 25 %</option>
              <option value="domestic_purchase_25_base">Inköp 25 %</option><option value="domestic_purchase_25_vat">Ingående 25 %</option><option value="unsupported">Utanför stöd</option>
              {allowEuServiceVat && <>
                <option value="eu_service_25_base">EU-tjänst 25 % · underlag</option>
                <option value="eu_service_25_output_vat">EU-tjänst 25 % · utgående moms</option>
                <option value="eu_service_25_input_vat">EU-tjänst 25 % · avdragsgill ingående moms</option>
              </>}
            </select></label>}
            <button type="button" aria-label={`Ta bort rad ${i+1}`} disabled={rows.length <= 2 || (!!bank && row.id === 1)} onClick={() => remove(i)} className="self-start p-1 disabled:opacity-30">×</button>
          </div>
          {summary.errors[i] && <p className="text-red-800">Rad {i+1} · {summary.errors[i]}</p>}
        </div>)}
      </div>
      <button type="button" onClick={append} className="rounded border px-3 py-2">Lägg till rad</button>
      {documents && (
        documents.length ? (
          <label className="block">
            Underlag (valfritt)
            <select name="document_id" className={field} defaultValue="">
              <option value="">Välj en uppladdad fil</option>
              {documents.map((document) => (
                <option key={document.id} value={document.id}>{document.file_name} · {document.created_at.slice(0, 10)}</option>
              ))}
            </select>
          </label>
        ) : <p>Inga lediga underlag i företaget. <Link href="/hub/dokument" className="underline">Öppna underlag</Link></p>
      )}
      <div ref={summaryRef} tabIndex={-1} aria-live="polite" className="flex flex-wrap justify-end gap-4 border-y py-3 font-medium tabular-nums">
        <span>Debet {money(summary.debit)}</span><span>Kredit {money(summary.credit)}</span>
        <span className={hasAmountError ? "text-red-800" : balanced ? "text-emerald-800" : undefined}>{summaryMessage}</span>
      </div>
      {!hasAmountError && diff !== 0 && (
        balanceRows.length > 0 ? (
          <div className="flex flex-wrap items-end gap-3">
            <label>
              Rad för differensen
              <select className={field} value={selectedBalanceRow ? balanceRowId : ""}
                onChange={event => setBalanceRowId(event.target.value)}>
                <option value="">Välj rad</option>
                {balanceRows.map(row => (
                  <option key={row.id} value={String(row.id)}>
                    Rad {rows.indexOf(row) + 1} · {row.accountNumber}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="rounded border px-3 py-2 disabled:opacity-50"
              disabled={!selectedBalanceRow} onClick={applyBalance}>
              Fyll i {money(Math.abs(diff))} kr i {balanceLabel}
            </button>
          </div>
        ) : <p>Välj konto på en rad utan belopp för att fylla i differensen.</p>
      )}
      {error && <p role="alert" className="text-red-800">{error}</p>}
      <button className="rounded bg-stone-900 px-4 py-2 text-white">{busy ? "Sparar…" : "Spara utkast för granskning"}</button>
    </fieldset>
  </form>;
}
