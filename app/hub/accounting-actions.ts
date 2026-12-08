"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  accountingEventTypes,
  buildAccountingEventInput,
  createBookkeepingDraft,
  parseSekToMinor,
  requireAccountingCapability,
  type SupportedBusinessEventType,
} from "@/src/lib/hub/accounting";
import {
  parseManualJournalLines,
  type ManualJournalInputLine,
} from "@/src/lib/hub/accounting/manual";
import { hubFeatureFlags } from "@/src/lib/hub/feature-flags";
import { normalizeIdempotencyKey } from "@/src/lib/hub/idempotency";
import { isReportDate } from "@/src/lib/hub/accounting/report-period";
import {
  assertFormOrganization,
  parseOrganizationId,
} from "@/src/lib/hub/active-organization";
import { logHubActivity, requireHubContext } from "@/src/lib/hub-server";
import { bankReconciliationEnabled } from "@/src/lib/hub-bank-reconciliation-server";
import { allowsManualEuServiceVat } from "@/src/lib/hub/runtime-environment";

const euEnvironmentError = "Momsklassning för EU-tjänster är spärrad i den här miljön.";

function requireAccountingRuntime() {
  if (!hubFeatureFlags.accounting || !hubFeatureFlags.safeMutations) {
    throw new Error("Bokföring är fortfarande i förhandsläge och kan inte sparas.");
  }
}

function requireString(value: FormDataEntryValue | null, label: string) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${label} måste fyllas i.`);
  }

  return value.trim();
}

function requireCurrentOrganization(formData: FormData, organizationId: string) {
  const submittedOrganizationId = formData.get("organization_id");
  const formOrganizationId = parseOrganizationId(
    typeof submittedOrganizationId === "string" ? submittedOrganizationId : null,
  );

  assertFormOrganization(formOrganizationId, organizationId);
}

async function requireAllowedDraftPostingEnvironment(
  supabase: Awaited<ReturnType<typeof requireHubContext>>["supabase"],
  organizationId: string,
  draftId: string,
) {
  if (allowsManualEuServiceVat(process.env)) return;

  const { data, error } = await supabase.from("bookkeeping_drafts").select("lines_json")
    .eq("organization_id", organizationId).eq("id", draftId).single();
  if (error) throw new Error("Bokföringsutkastet kunde inte läsas.");
  if (Array.isArray(data.lines_json) && data.lines_json.some((line) =>
    line && typeof line === "object" && !Array.isArray(line) &&
    typeof line.vatClassification === "string" && line.vatClassification.startsWith("eu_service_25_")
  )) {
    throw new Error(euEnvironmentError);
  }
}

function parseEventType(value: FormDataEntryValue | null) {
  const eventType = requireString(value, "Händelse");

  if (!accountingEventTypes.includes(eventType as SupportedBusinessEventType)) {
    throw new Error("Händelsetypen stöds inte i den här bokföringsversionen.");
  }

  return eventType as SupportedBusinessEventType;
}

export async function lockAccountingPeriodAction(formData: FormData) {
  requireAccountingRuntime();
  if (process.env.NEXT_PUBLIC_HUB_DATA_ENVIRONMENT !== "local") {
    throw new Error("Periodlåsning är endast tillgänglig i den lokala piloten.");
  }

  const { supabase, organization, membership } = await requireHubContext();
  requireCurrentOrganization(formData, organization.id);
  if (membership.role !== "owner") {
    throw new Error("Endast en ägare kan låsa en bokföringsperiod.");
  }
  const periodId = parseOrganizationId(requireString(formData.get("period_id"), "Bokföringsperiod"));
  if (!periodId || formData.get("confirm_lock") !== "yes") {
    throw new Error("Välj en period och bekräfta låsningen.");
  }

  const { error } = await supabase.rpc("lock_accounting_period", {
    target_organization_id: organization.id,
    target_period_id: periodId,
  });
  if (error) {
    throw new Error("Perioden kunde inte låsas. Ladda om sidan och kontrollera att perioden är öppen.");
  }
  revalidatePath("/hub/bokforing");
}

function parseManualLines(value: FormDataEntryValue | null) {
  const raw = requireString(value, "Konteringsrader");
  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Konteringsraderna är ogiltiga.");
  }

  if (!Array.isArray(parsed)) {
    throw new Error("Konteringsraderna är ogiltiga.");
  }

  return parseManualJournalLines(
    parsed.map((line) => ({
      accountNumber: typeof line?.accountNumber === "string" ? line.accountNumber : "",
      description: typeof line?.description === "string" ? line.description : "",
      debitSek: typeof line?.debitSek === "string" ? line.debitSek : "",
      creditSek: typeof line?.creditSek === "string" ? line.creditSek : "",
      vatClassification: typeof line?.vatClassification === "string" ? line.vatClassification : "",
    })) satisfies ManualJournalInputLine[],
  );
}

export async function initializeAccountingMvpAction(formData: FormData) {
  requireAccountingRuntime();
  const { supabase, organization, membership, user } = await requireHubContext();
  requireCurrentOrganization(formData, organization.id);
  requireAccountingCapability(membership.role, "configure");

  const startsOn = formData.get("fiscal_year_start");
  const endsOn = formData.get("fiscal_year_end");
  const vatPeriod = formData.get("vat_period");
  const vatFirstDay = formData.get("vat_first_day");
  const companyForm = formData.get("company_form") ?? "sole_trader";
  const accountingMethod = formData.get("accounting_method") ?? "cash_basis";
  const isAb = companyForm === "limited_company" && accountingMethod === "accrual";
  if (!isAb && (companyForm !== "sole_trader" || accountingMethod !== "cash_basis")) {
    throw new Error("Välj bokslutsmetoden för enskild firma eller faktureringsmetoden för ett pilotgodkänt aktiebolag.");
  }
  if (!isReportDate(startsOn) || !isReportDate(endsOn) ||
      startsOn < "2000-01-01" || endsOn > "2100-12-31" ||
      endsOn !== `${startsOn.slice(0, 4)}-12-31`) {
    throw new Error("Räkenskapsåret är ogiltigt.");
  }

  if (vatPeriod !== "monthly" && vatPeriod !== "quarterly" && vatPeriod !== "yearly") {
    throw new Error("Välj en giltig momsperiod.");
  }
  if (vatFirstDay && !isReportDate(vatFirstDay)) {
    throw new Error("Första momsdag är ogiltig.");
  }

  const { data, error } = await supabase.rpc("initialize_accounting_mvp", {
    target_organization_id: organization.id,
    target_fiscal_year_start: startsOn,
    target_fiscal_year_end: endsOn,
    target_vat_period: vatPeriod,
    target_vat_first_day: vatFirstDay || null,
    ...(isAb ? { target_company_form: companyForm, target_accounting_method: accountingMethod } : {}),
  });

  if (error || !data) {
    throw new Error("Bokföringsgrunden kunde inte skapas.");
  }

  await logHubActivity({
    organizationId: organization.id,
    userId: user.id,
    action: "accounting_initialized",
    entityType: "fiscal_year",
    entityId: data,
    description: `Bokföringsgrunden för ${startsOn}–${endsOn} skapades.`,
  });
  revalidatePath("/hub/bokforing");
}

export async function saveBookkeepingDraftAction(formData: FormData) {
  requireAccountingRuntime();
  const { supabase, organization, membership, user } = await requireHubContext();
  requireCurrentOrganization(formData, organization.id);
  requireAccountingCapability(membership.role, "create_draft");

  const event = buildAccountingEventInput({
    id: randomUUID(),
    organizationId: organization.id,
    type: parseEventType(formData.get("event_type")),
    happenedAt: requireString(formData.get("happened_on"), "Datum"),
    amountSek: requireString(formData.get("amount_sek"), "Belopp"),
    description: requireString(formData.get("description"), "Beskrivning"),
    paymentAccount:
      typeof formData.get("payment_account") === "string"
        ? String(formData.get("payment_account"))
        : null,
    counterAccount:
      typeof formData.get("counter_account") === "string"
        ? String(formData.get("counter_account"))
        : null,
  });
  const draft = createBookkeepingDraft(event);

  if (draft.confidence === "red" || !draft.lines.length) {
    throw new Error("Händelsen kunde inte skapa ett säkert konteringsutkast.");
  }

  const clientRequestKey = normalizeIdempotencyKey(
    requireString(formData.get("client_request_key"), "Förfrågningsnyckel"),
  );
  const { data, error } = await supabase.rpc("save_bookkeeping_draft", {
    target_organization_id: organization.id,
    target_client_request_key: clientRequestKey,
    target_event_type: event.type,
    target_happened_on: event.happenedAt,
    target_amount_minor: event.totalAmountMinor,
    target_description: event.description,
    target_facts: {
      description: event.description,
      paymentAccount: event.paymentAccount ?? null,
      counterAccount: event.counterAccount ?? null,
      confidence: draft.confidence,
    },
    target_posting_rule_id: draft.ruleId,
    target_posting_rule_version: draft.ruleVersion,
    target_lines: draft.lines,
    target_warnings: draft.warnings,
  });

  if (error || !data) {
    throw new Error("Bokföringsutkastet kunde inte sparas.");
  }

  await logHubActivity({
    organizationId: organization.id,
    userId: user.id,
    action: "bookkeeping_draft_created",
    entityType: "bookkeeping_draft",
    entityId: data,
    description: "Ett konteringsutkast skapades för granskning.",
  });
  revalidatePath("/hub/bokforing");
}

export async function saveManualJournalDraftAction(formData: FormData) {
  requireAccountingRuntime();
  const { supabase, organization, membership } = await requireHubContext();
  requireCurrentOrganization(formData, organization.id);
  requireAccountingCapability(membership.role, "create_draft");

  const happenedOn = requireString(formData.get("happened_on"), "Datum");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(happenedOn)) {
    throw new Error("Datumet är ogiltigt.");
  }

  const description = requireString(formData.get("description"), "Beskrivning");
  const manual = parseManualLines(formData.get("lines_json"));
  const hasEuVat = manual.lines.some((line) => line.vatClassification.startsWith("eu_service_25_"));
  if (!allowsManualEuServiceVat(process.env) && hasEuVat) {
    return { error: euEnvironmentError };
  }
  const bankInput = formData.get("bank_transaction_id");
  const bankId = parseOrganizationId(typeof bankInput === "string" ? bankInput : null);
  if (bankInput !== null && (!bankId || !bankReconciliationEnabled())) {
    return { error: "Bankraden är inte tillgänglig för kontering." };
  }
  const selectedDocument = formData.get("document_id");
  const documentId = typeof selectedDocument === "string" ? parseOrganizationId(selectedDocument) : null;
  if (selectedDocument && (!documentId || !hubFeatureFlags.documentProcessing)) {
    return { error: "Välj ett giltigt uppladdat underlag." };
  }

  const args = {
    target_organization_id: organization.id,
    target_client_request_key: normalizeIdempotencyKey(requireString(formData.get("request_key"), "Begäransnyckel")),
    target_happened_on: happenedOn,
    target_description: description,
    target_lines: manual.lines,
  };
  const isOpeningBalance = formData.get("opening_balance") === "1";
  if (isOpeningBalance && (bankId || documentId || manual.lines.some(line => line.vatClassification !== "none"))) {
    return { error: "En öppningsbalans sparas med balanskonton och utan moms." };
  }
  const { data, error } = isOpeningBalance
    ? await supabase.rpc("save_ab_opening_balance_draft", {
      target_organization_id: organization.id, target_happened_on: happenedOn,
      target_description: description, target_lines: manual.lines,
    })
    : bankId
    ? await supabase.rpc("save_bank_transaction_draft", {
      target_organization_id: organization.id, target_bank_id: bankId,
      target_happened_on: happenedOn, target_description: description,
      target_lines: manual.lines, target_document_id: documentId,
    })
    : documentId
    ? await supabase.rpc(hasEuVat ? "save_manual_eu_draft_with_document" : "save_manual_journal_draft_with_document", {
      ...args, target_document_id: documentId,
    })
    : await supabase.rpc("save_manual_bookkeeping_draft", args);

  if (error || !data) {
    if (isOpeningBalance) {
      return { error: error?.code === "23505" ? "Det finns redan en öppningsbalans för räkenskapsåret."
        : "Öppningsbalansen kunde inte sparas. Kontrollera räkenskapsårets första dag, öppen period och aktiva balanskonton." };
    }
    if (documentId && (error?.code === "42501" || error?.code === "23505")) {
      return { error: "Underlaget är inte tillgängligt för det här utkastet. Kontrollera aktivt företag och välj en ledig fil." };
    }
    if (bankId) return { error: "Bankutkastet kunde inte sparas. Kontrollera bankraden, matchningskandidater och öppen period." };
    return { error: "Utkastet kunde inte sparas. Kontrollera räkenskapsår, öppen period och aktiva konton." };
  }

  revalidatePath("/hub/bokforing");
  if (documentId) revalidatePath(`/hub/dokument/${documentId}`);
  return { draftId: data };
}

const supplierInvoicesPath = "/hub/bokforing/leverantorsfakturor";

async function redirectToAccountingDraft(
  supabase: Awaited<ReturnType<typeof requireHubContext>>["supabase"],
  organizationId: string,
  date: string,
  draftId: string,
) {
  const { data: period } = await supabase.from("accounting_periods").select("id")
    .eq("organization_id", organizationId).lte("starts_on", date).gte("ends_on", date).maybeSingle();
  revalidatePath("/hub/bokforing");
  redirect(`/hub/bokforing${period ? "?period=" + period.id : ""}#${draftId}`);
}

export async function saveAbSupplierInvoiceAction(formData: FormData) {
  requireAccountingRuntime();
  const { supabase, organization, membership } = await requireHubContext();
  requireCurrentOrganization(formData, organization.id);
  requireAccountingCapability(membership.role, "create_draft");

  const date = formData.get("happened_on");
  const documentId = parseOrganizationId(String(formData.get("document_id") ?? ""));
  const supplier = String(formData.get("supplier") ?? "").trim();
  const invoiceNumber = String(formData.get("invoice_number") ?? "").trim();
  const expenseAccount = String(formData.get("expense_account") ?? "");
  if (!hubFeatureFlags.documentProcessing || !documentId || !isReportDate(date) || !supplier ||
      !invoiceNumber || !/^[4-8][0-9]{3}$/.test(expenseAccount)) {
    redirect(supplierInvoicesPath + "?error=input");
  }

  let gross: number;
  let vat: number;
  try {
    gross = parseSekToMinor(String(formData.get("gross_sek") ?? ""));
    vat = parseSekToMinor(String(formData.get("vat_sek") ?? ""));
  } catch {
    redirect(supplierInvoicesPath + "?error=input");
  }

  const { data: draftId, error } = await supabase.rpc("save_ab_supplier_invoice_draft", {
    target_organization_id: organization.id, target_happened_on: date, target_document_id: documentId,
    target_supplier: supplier, target_invoice_number: invoiceNumber, target_gross_minor: gross,
    target_vat_minor: vat, target_expense_account: expenseAccount,
  });
  if (!draftId || error) {
    redirect(supplierInvoicesPath + (error?.code === "23505" ? "?error=duplicate" : "?error=unavailable"));
  }

  revalidatePath(supplierInvoicesPath);
  revalidatePath(`/hub/dokument/${documentId}`);
  await redirectToAccountingDraft(supabase, organization.id, date, draftId);
}

export async function saveAbSupplierPaymentAction(formData: FormData) {
  requireAccountingRuntime();
  const { supabase, organization, membership } = await requireHubContext();
  requireCurrentOrganization(formData, organization.id);
  requireAccountingCapability(membership.role, "create_draft");

  const invoiceEntryId = parseOrganizationId(String(formData.get("invoice_entry_id") ?? ""));
  if (!invoiceEntryId) redirect(supplierInvoicesPath + "?error=unavailable");
  const journalPath = `/hub/bokforing/verifikation/${invoiceEntryId}`;
  const date = formData.get("happened_on");
  if (!isReportDate(date)) redirect(journalPath + "?paymentError=1");

  const { data: invoice, error: invoiceError } = await supabase.from("business_events").select("id")
    .eq("organization_id", organization.id).eq("event_type", "ab_supplier_invoice")
    .eq("posted_journal_entry_id", invoiceEntryId).maybeSingle();
  if (invoiceError || !invoice) redirect(journalPath + "?paymentError=1");

  const { data: draftId, error } = await supabase.rpc("save_ab_supplier_payment_draft", {
    target_organization_id: organization.id, target_invoice_event_id: invoice.id, target_happened_on: date,
  });
  if (!draftId || error) redirect(journalPath + "?paymentError=1");

  revalidatePath(journalPath);
  await redirectToAccountingDraft(supabase, organization.id, date, draftId);
}

export async function saveAbCustomerInvoiceAction(formData: FormData) {
  requireAccountingRuntime();
  const { supabase, organization, membership } = await requireHubContext();
  requireCurrentOrganization(formData, organization.id);
  requireAccountingCapability(membership.role, "create_draft");

  const invoiceId = parseOrganizationId(String(formData.get("invoice_id") ?? ""));
  if (!invoiceId) redirect("/hub/fakturor");
  const invoicePath = `/hub/fakturor/${invoiceId}`;
  const invoice = await supabase.from("invoices").select("issue_date")
    .eq("organization_id", organization.id).eq("id", invoiceId).maybeSingle();
  if (invoice.error || !invoice.data) redirect(invoicePath + "?accountingError=invoice");

  const { data: draftId, error } = await supabase.rpc("save_ab_customer_invoice_draft", {
    target_organization_id: organization.id, target_invoice_id: invoiceId,
  });
  if (error || !draftId) redirect(invoicePath + "?accountingError=invoice");
  revalidatePath(invoicePath);
  await redirectToAccountingDraft(supabase, organization.id, invoice.data.issue_date, draftId);
}

export async function saveAbCustomerPaymentAction(formData: FormData) {
  requireAccountingRuntime();
  const { supabase, organization, membership } = await requireHubContext();
  requireCurrentOrganization(formData, organization.id);
  requireAccountingCapability(membership.role, "create_draft");

  const invoiceId = parseOrganizationId(String(formData.get("invoice_id") ?? ""));
  if (!invoiceId) redirect("/hub/fakturor");
  const invoicePath = `/hub/fakturor/${invoiceId}`;
  const date = formData.get("happened_on");
  if (!isReportDate(date)) redirect(invoicePath + "?accountingError=payment");

  const { data: draftId, error } = await supabase.rpc("save_ab_customer_payment_draft", {
    target_organization_id: organization.id, target_invoice_id: invoiceId, target_happened_on: date,
  });
  if (error || !draftId) redirect(invoicePath + "?accountingError=payment");
  revalidatePath(invoicePath);
  await redirectToAccountingDraft(supabase, organization.id, date, draftId);
}

export async function createJournalReversalAction(formData: FormData) {
  requireAccountingRuntime();
  const { supabase, organization, membership } = await requireHubContext();
  requireCurrentOrganization(formData, organization.id);
  requireAccountingCapability(membership.role, "create_draft");

  const originalId = parseOrganizationId(requireString(formData.get("original_id"), "Original"));
  if (!originalId) throw new Error("Originalverifikationen är ogiltig.");
  const { data, error } = await supabase.rpc("save_manual_journal_reversal", {
    target_organization_id: organization.id,
    target_original_id: originalId,
    target_happened_on: requireString(formData.get("happened_on"), "Datum"),
    target_reason: requireString(formData.get("reason"), "Rättelseorsak"),
  });

  if (error || !data) redirect(`/hub/bokforing/verifikation/${originalId}?correctionError=1`);

  revalidatePath("/hub/bokforing");
  redirect(`/hub/bokforing#${data}`);
}

export async function approveBookkeepingDraftAction(formData: FormData) {
  requireAccountingRuntime();
  const { supabase, organization, membership, user } = await requireHubContext();
  requireCurrentOrganization(formData, organization.id);
  requireAccountingCapability(membership.role, "approve_draft");
  const draftId = requireString(formData.get("draft_id"), "Utkast");
  const { error } = await supabase.rpc("approve_bookkeeping_draft", {
    target_organization_id: organization.id,
    target_draft_id: draftId,
  });

  if (error) throw new Error("Bokföringsutkastet kunde inte godkännas.");

  await logHubActivity({
    organizationId: organization.id,
    userId: user.id,
    action: "bookkeeping_draft_approved",
    entityType: "bookkeeping_draft",
    entityId: draftId,
    description: "Ett konteringsutkast godkändes för bokföring.",
  });
  revalidatePath("/hub/bokforing");
}

export async function postBookkeepingDraftAction(formData: FormData) {
  requireAccountingRuntime();
  const { supabase, organization, membership, user } = await requireHubContext();
  requireCurrentOrganization(formData, organization.id);
  requireAccountingCapability(membership.role, "post_journal");
  const draftId = requireString(formData.get("draft_id"), "Utkast");
  await requireAllowedDraftPostingEnvironment(supabase, organization.id, draftId);
  const { data, error } = await supabase.rpc("post_bookkeeping_draft", {
    target_organization_id: organization.id,
    target_draft_id: draftId,
    target_idempotency_key: normalizeIdempotencyKey(`post-draft-${draftId}`),
    target_journal_series: "A",
  });

  if (error || !data) {
    throw new Error("Utkastet kunde inte bokföras.");
  }

  await logHubActivity({
    organizationId: organization.id,
    userId: user.id,
    action: "journal_entry_posted",
    entityType: "journal_entry",
    entityId: data,
    description: "En verifierad verifikation bokfördes i serie A.",
  });
  revalidatePath("/hub/bokforing");
  revalidatePath("/hub/rapporter", "layout");
  revalidatePath(supplierInvoicesPath);
  revalidatePath("/hub/fakturor");
  revalidatePath("/hub/fakturor/[id]", "page");
  revalidatePath("/hub/bokforing/verifikation/[id]", "page");
  redirect(`/hub/bokforing/verifikation/${data}`);
}

export async function postManualBookkeepingDraftDirectAction(formData: FormData) {
  requireAccountingRuntime();
  const { supabase, organization, membership } = await requireHubContext();
  requireCurrentOrganization(formData, organization.id);
  if (membership.role !== "owner") throw new Error("Direktbokföring kräver ägarroll.");

  const draftId = requireString(formData.get("draft_id"), "Utkast");
  await requireAllowedDraftPostingEnvironment(supabase, organization.id, draftId);
  const { data, error } = await supabase.rpc("post_manual_bookkeeping_draft_direct", {
    target_organization_id: organization.id,
    target_draft_id: draftId,
  });

  if (error || !data) {
    throw new Error(error?.code === "42501"
      ? "Direktbokföring kräver aktuell behörighet och ett eget manuellt utkast."
      : "Utkastet kunde inte direktbokföras. Kontrollera utkastets status, perioden och kontona.");
  }

  revalidatePath("/hub/bokforing");
  redirect(`/hub/bokforing/verifikation/${data}`);
}

export async function setDirectBookkeepingGrantAction(formData: FormData) {
  requireAccountingRuntime();
  const { supabase, organization, membership } = await requireHubContext();
  requireCurrentOrganization(formData, organization.id);
  if (membership.role !== "owner") throw new Error("Ägarroll krävs för att hantera direktbokföring.");

  const enabled = formData.get("enabled");
  if (enabled !== "true" && enabled !== "false") throw new Error("Ogiltigt behörighetsval.");

  const { error } = await supabase.rpc("set_direct_bookkeeping_grant", {
    target_organization_id: organization.id,
    target_user_id: requireString(formData.get("user_id"), "Ägare"),
    target_enabled: enabled === "true",
  });
  if (error) throw new Error("Direktbokföringsrätten kunde inte ändras.");
  revalidatePath("/hub/bokforing");
}
