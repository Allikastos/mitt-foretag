import "server-only";

import { hasAccountingCapability } from "./hub/accounting/access.ts";
import { hubFeatureFlags } from "./hub/feature-flags.ts";
import { requireHubContext } from "./hub-server.ts";
import { fetchAll, readActiveAccounts, readJournalLines, readReports } from "./hub/accounting/journal-queries.ts";
import { isReportDate, reportPeriod, vatReportPeriod, type ReportDateFilters } from "./hub/accounting/report-period.ts";
import type { ReportPeriod } from "./hub/accounting/reports.ts";
import { buildVatReport, type VatReportPeriod } from "./hub/accounting/vat.ts";
import type { Database } from "./supabase.ts";

type DirectBookkeepingOwners = Database["public"]["Functions"]["list_direct_bookkeeping_owners"]["Returns"];

type QueryError = {
  code?: string;
  message?: string;
} | null;

const missingAccountingSchemaCodes = new Set(["42P01", "42703", "PGRST204", "PGRST205"]);

function isMissingAccountingSchema(errors: QueryError[]) {
  return errors.some(
    (error) => error?.code && missingAccountingSchemaCodes.has(error.code),
  );
}

export async function getAccountingOverview() {
  const { supabase, organization, membership } = await requireHubContext();
  const runtimeEnabled =
    hubFeatureFlags.accounting && hubFeatureFlags.safeMutations;
  const permissions = {
    canView: hasAccountingCapability(membership.role, "view"),
    canCreateDraft: hasAccountingCapability(membership.role, "create_draft"),
    canApproveDraft: hasAccountingCapability(membership.role, "approve_draft"),
    canPostJournal: hasAccountingCapability(membership.role, "post_journal"),
    canConfigure: hasAccountingCapability(membership.role, "configure"),
  };
  const emptyOverview = {
    organization,
    role: membership.role,
    featureFlags: {
      accounting: hubFeatureFlags.accounting,
      smartAccountingInput: hubFeatureFlags.smartAccountingInput,
      safeMutations: hubFeatureFlags.safeMutations,
    },
    runtimeEnabled,
    databaseReady: false,
    permissions,
    directBookkeepingOwners: [] as DirectBookkeepingOwners,
    settings: null,
    pilotApproved: false,
    abAccrualApproved: false,
    accounts: [],
    fiscalYears: [],
    periods: [],
    events: [],
    drafts: [],
    journalEntries: [],
    stats: {
      needsReview: 0,
      readyToPost: 0,
      posted: 0,
      openPeriods: 0,
    },
  };

  if (!runtimeEnabled) {
    return emptyOverview;
  }

  const [
    settingsResult,
    accountsResult,
    fiscalYearsResult,
    periodsResult,
    eventsResult,
    draftsResult,
    journalEntriesResult,
    needsReviewResult,
    readyToPostResult,
    postedResult,
    openPeriodsResult,
    directBookkeepingOwnersResult,
  ] = await Promise.all([
    supabase
      .from("company_accounting_settings")
      .select(
        "organization_id, company_form, accounting_method, reporting_currency, vat_registered, vat_period, fiscal_year_start_month, accounting_enabled, period_lock_approved, eu_service_vat_approved, created_at, updated_at",
      )
      .eq("organization_id", organization.id)
      .maybeSingle(),
    supabase
      .from("accounting_accounts")
      .select("id, organization_id, account_number, name, kind, is_active, source, review_required, created_at, updated_at")
      .eq("organization_id", organization.id)
      .eq("is_active", true)
      .order("account_number", { ascending: true })
      .limit(30),
    supabase
      .from("fiscal_years")
      .select("id, organization_id, starts_on, ends_on, status, created_at, updated_at")
      .eq("organization_id", organization.id)
      .order("starts_on", { ascending: false })
      .limit(3),
    fetchAll((from, to) => supabase.from("accounting_periods")
      .select("id, organization_id, fiscal_year_id, starts_on, ends_on, status, created_at, updated_at")
      .eq("organization_id", organization.id)
      .order("starts_on", { ascending: false })
      .order("id")
      .range(from, to)).then(
        (data) => ({ data, error: null }),
        (error: QueryError) => ({ data: null, error }),
      ),
    supabase
      .from("business_events")
      .select("id, organization_id, event_type, status, happened_on, amount_minor, currency, facts, source_entity_type, source_entity_id, created_by, posted_journal_entry_id, client_request_key, request_hash, created_at, updated_at")
      .eq("organization_id", organization.id)
      .order("created_at", { ascending: false })
      .limit(25),
    supabase
      .from("bookkeeping_drafts")
      .select("id, organization_id, business_event_id, status, posting_rule_id, posting_rule_version, explanation, lines_json, warnings, created_by, approved_by, approved_at, created_at, updated_at")
      .eq("organization_id", organization.id)
      .order("created_at", { ascending: false })
      .limit(25),
    supabase
      .from("journal_entries")
      .select("id, organization_id, fiscal_year_id, accounting_period_id, business_event_id, source_document_id, idempotency_key_id, journal_series, journal_number, posted_on, description, posting_rule_id, posting_rule_version, created_by, approved_by, created_at")
      .eq("organization_id", organization.id)
      .order("posted_on", { ascending: false })
      .limit(25),
    supabase
      .from("bookkeeping_drafts")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organization.id)
      .eq("status", "needs_review"),
    supabase
      .from("bookkeeping_drafts")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organization.id)
      .eq("status", "ready_to_post"),
    supabase
      .from("journal_entries")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organization.id),
    supabase
      .from("accounting_periods")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organization.id)
      .eq("status", "open"),
    membership.role === "owner"
      ? supabase.rpc("list_direct_bookkeeping_owners", { target_organization_id: organization.id })
      : null,
  ]);

  const errors = [
    settingsResult.error,
    accountsResult.error,
    fiscalYearsResult.error,
    periodsResult.error,
    eventsResult.error,
    draftsResult.error,
    journalEntriesResult.error,
    needsReviewResult.error,
    readyToPostResult.error,
    postedResult.error,
    openPeriodsResult.error,
  ];
  const firstError = errors.find(Boolean);

  if (firstError) {
    if (isMissingAccountingSchema(errors)) {
      return emptyOverview;
    }

    throw firstError;
  }

  const approvalResult = settingsResult.data && settingsResult.data.company_form !== "limited_company"
    ? null
    : await supabase.from("accounting_pilot_approvals")
      .select("organization_id, ab_accrual_approved")
      .eq("organization_id", organization.id)
      .maybeSingle();

  if (approvalResult?.error) {
    if (isMissingAccountingSchema([approvalResult.error])) return emptyOverview;
    throw approvalResult.error;
  }

  return {
    ...emptyOverview,
    databaseReady: true,
    settings: settingsResult.data,
    pilotApproved: Boolean(approvalResult?.data),
    abAccrualApproved: approvalResult?.data?.ab_accrual_approved === true,
    directBookkeepingOwners: directBookkeepingOwnersResult?.data ?? [],
    accounts: accountsResult.data ?? [],
    fiscalYears: fiscalYearsResult.data ?? [],
    periods: periodsResult.data ?? [],
    events: eventsResult.data ?? [],
    drafts: draftsResult.data ?? [],
    journalEntries: journalEntriesResult.data ?? [],
    stats: {
      needsReview: needsReviewResult.count ?? 0,
      readyToPost: readyToPostResult.count ?? 0,
      posted: postedResult.count ?? 0,
      openPeriods: openPeriodsResult.count ?? 0,
    },
  };
}

export async function getAbCustomerInvoiceBookkeeping(invoiceId: string) {
  const { supabase, organization, membership } = await requireHubContext();
  const { data: settings, error } = await supabase.from("company_accounting_settings")
    .select("company_form, accounting_method, accounting_enabled, vat_registered")
    .eq("organization_id", organization.id).maybeSingle();
  if (error && !isMissingAccountingSchema([error])) throw error;
  if (settings?.company_form !== "limited_company" || settings.accounting_method !== "accrual") return null;

  const [approval, events] = await Promise.all([
    supabase.from("accounting_pilot_approvals").select("ab_accrual_approved")
      .eq("organization_id", organization.id).maybeSingle(),
    supabase.from("business_events").select("id, event_type, posted_journal_entry_id")
      .eq("organization_id", organization.id).eq("source_entity_id", invoiceId)
      .in("event_type", ["ab_customer_invoice", "ab_customer_payment"]),
  ]);
  if (approval.error) throw approval.error;
  if (events.error) throw events.error;

  const invoiceEvents = events.data ?? [];
  const pending = invoiceEvents.filter(event => !event.posted_journal_entry_id);
  const drafts = pending.length
    ? await supabase.from("bookkeeping_drafts").select("id, business_event_id")
      .eq("organization_id", organization.id).in("business_event_id", pending.map(event => event.id))
    : null;
  if (drafts?.error) throw drafts.error;

  function voucher(type: string) {
    const event = invoiceEvents.find(event => event.event_type === type);
    return {
      entryId: event?.posted_journal_entry_id,
      draftId: drafts?.data?.find(draft => draft.business_event_id === event?.id)?.id,
    };
  }
  return {
    canCreate: settings.accounting_enabled && settings.vat_registered && approval.data?.ab_accrual_approved === true &&
      hubFeatureFlags.accounting && hubFeatureFlags.safeMutations && hasAccountingCapability(membership.role, "create_draft"),
    invoice: voucher("ab_customer_invoice"),
    payment: voucher("ab_customer_payment"),
  };
}

export async function getOpenPeriodDrafts(period: ReportPeriod) {
  const { supabase, organization } = await requireHubContext();
  return fetchAll((from, to) => supabase.from("bookkeeping_drafts")
    .select("*, business_events!inner(id, happened_on, event_type, facts, amount_minor)")
    .eq("organization_id", organization.id)
    .in("status", ["incomplete", "needs_review", "ready_to_post"])
    .gte("business_events.happened_on", period.from)
    .lte("business_events.happened_on", period.to)
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, to));
}

async function getCorrectionDate(supabase: Awaited<ReturnType<typeof requireHubContext>>["supabase"], organizationId: string, postedOn: string, accountNumbers: string[]) {
  const [settings, years, periods, accounts] = await Promise.all([
    supabase.from("company_accounting_settings")
      .select("accounting_enabled, company_form, accounting_method, reporting_currency")
      .eq("organization_id", organizationId).maybeSingle(),
    fetchAll((from, to) => supabase.from("fiscal_years")
      .select("id, starts_on, ends_on").eq("organization_id", organizationId)
      .eq("status", "open").gte("ends_on", postedOn).order("id").range(from, to)),
    fetchAll((from, to) => supabase.from("accounting_periods")
      .select("fiscal_year_id, starts_on, ends_on").eq("organization_id", organizationId)
      .eq("status", "open").gte("ends_on", postedOn).order("starts_on").order("id").range(from, to)),
    readActiveAccounts(supabase, organizationId),
  ]);
  if (settings.error) throw settings.error;
  if (!settings.data?.accounting_enabled) return { reason: "Bokföringen är avstängd för företaget." };
  if (settings.data.company_form !== "sole_trader" || settings.data.accounting_method !== "cash_basis" || settings.data.reporting_currency !== "SEK") {
    return { reason: "Företagets bokföringsinställningar stöds inte för manuella rättelser." };
  }
  const active = new Set(accounts.map((account) => account.account_number));
  const unavailable = [...new Set(accountNumbers.filter((account) => !active.has(account)))];
  if (unavailable.length) return { reason: `Följande konton saknas eller är inaktiva: ${unavailable.join(", ")}.` };

  const yearsById = new Map(years.map((year) => [year.id, year]));
  const dates = periods.flatMap((period) => {
    const year = yearsById.get(period.fiscal_year_id);
    if (!year) return [];
    const start = [postedOn, period.starts_on, year.starts_on].sort().at(-1)!;
    return start <= period.ends_on && start <= year.ends_on ? [start] : [];
  }).sort();
  return dates[0] ? { date: dates[0] } : { reason: "Det finns ingen öppen bokföringsperiod i ett öppet räkenskapsår från originaldatumet." };
}

export async function getJournalEntryDetail(journalEntryId: string) {
  const { supabase, organization, membership } = await requireHubContext();
  const entryResult = await supabase
    .from("journal_entries")
    .select("id, organization_id, fiscal_year_id, accounting_period_id, business_event_id, source_document_id, idempotency_key_id, journal_series, journal_number, posted_on, description, posting_rule_id, posting_rule_version, created_by, approved_by, created_at")
    .eq("organization_id", organization.id)
    .eq("id", journalEntryId)
    .maybeSingle();

  if (entryResult.error) throw entryResult.error;
  if (!entryResult.data) return null;

  const entry = entryResult.data;
  const [lines, linksResult, reversalEvents, sourceResult, eventResult, periodResult] = await Promise.all([
    readJournalLines(supabase, organization.id, entry.id),
    supabase.from("correction_links")
      .select("original_journal_entry_id, correction_journal_entry_id, reason")
      .eq("organization_id", organization.id)
      .or(`original_journal_entry_id.eq.${entry.id},correction_journal_entry_id.eq.${entry.id}`),
    supabase.from("business_events")
      .select("id")
      .eq("organization_id", organization.id)
      .eq("event_type", "manual_journal_entry")
      .contains("facts", { reversesJournalEntryId: entry.id })
      .maybeSingle(),
    entry.source_document_id
      ? supabase.from("source_documents").select("document_id")
        .eq("organization_id", organization.id).eq("id", entry.source_document_id).maybeSingle()
      : { data: null, error: null },
    supabase.from("business_events").select("event_type, facts, source_entity_id").eq("organization_id", organization.id)
      .eq("id", entry.business_event_id).maybeSingle(),
    supabase.from("accounting_periods").select("starts_on, ends_on, status")
      .eq("organization_id", organization.id).eq("id", entry.accounting_period_id).maybeSingle(),
  ]);
  if (linksResult.error) throw linksResult.error;
  if (reversalEvents.error) throw reversalEvents.error;
  if (sourceResult.error) throw sourceResult.error;
  if (eventResult.error) throw eventResult.error;
  if (periodResult.error) throw periodResult.error;

  const links = linksResult.data ?? [];
  const facts = eventResult.data?.facts;
  const isReversal = links.some((link) => link.correction_journal_entry_id === entry.id)
    || Boolean(facts && typeof facts === "object" && "reversesJournalEntryId" in facts);
  let blockedReason: string | null = null;
  if (isReversal) blockedReason = "Det här är redan en rättelseverifikation.";
  else if (links.length) blockedReason = "Verifikationen har redan en bokförd rättelse.";
  else if (reversalEvents.data) blockedReason = "En återföring har redan påbörjats. Öppna det befintliga rättelseutkastet om det visas.";
  else if (entry.posting_rule_id !== "manual_journal_entry" || eventResult.data?.event_type !== "manual_journal_entry") {
    blockedReason = "Hel återföring stöds bara för manuella verifikationer.";
  } else if (lines.length < 2) blockedReason = "Verifikationen behöver minst två konteringsrader för att kunna återföras.";
  else if (lines.some((line) => line.vat_classification !== "none" || line.vat_code_id)) {
    blockedReason = "Alla rader måste vara klassade som Ingen moms och sakna momskod för att kunna återföras.";
  } else if (!hubFeatureFlags.accounting || !hubFeatureFlags.safeMutations) blockedReason = "Bokföringsskrivningar är avstängda här.";
  else if (!hasAccountingCapability(membership.role, "create_draft")) blockedReason = "Du saknar behörighet att skapa rättelseutkast.";

  const relatedIds = links.map((link) => link.original_journal_entry_id === entry.id
    ? link.correction_journal_entry_id
    : link.original_journal_entry_id);
  const [relatedEntries, pendingDraft, sourceDocument, correction] = await Promise.all([
    relatedIds.length
      ? supabase.from("journal_entries").select("id, journal_series, journal_number")
        .eq("organization_id", organization.id).in("id", relatedIds)
      : { data: [], error: null },
    reversalEvents.data && !links.length
      ? supabase.from("bookkeeping_drafts").select("id")
        .eq("organization_id", organization.id)
        .eq("business_event_id", reversalEvents.data.id).maybeSingle()
      : { data: null, error: null },
    sourceResult.data
      ? supabase.from("documents").select("id, file_name")
        .eq("organization_id", organization.id).eq("id", sourceResult.data.document_id).maybeSingle()
      : { data: null, error: null },
    blockedReason ? { reason: blockedReason }
      : getCorrectionDate(supabase, organization.id, entry.posted_on, lines.map((line) => line.account_number)),
  ]);
  if (relatedEntries.error) throw relatedEntries.error;
  if (pendingDraft.error) throw pendingDraft.error;
  if (sourceDocument.error) throw sourceDocument.error;

  const bankSource = facts && typeof facts === "object" && !Array.isArray(facts) &&
    "bankTransactionId" in facts && "bankStatementId" in facts &&
    typeof facts.bankTransactionId === "string" && typeof facts.bankStatementId === "string"
    ? { id: facts.bankTransactionId, statementId: facts.bankStatementId }
    : null;

  const isCustomerVoucher = eventResult.data?.event_type === "ab_customer_invoice" ||
    eventResult.data?.event_type === "ab_customer_payment";
  const [supplier, customerInvoice] = await Promise.all([
    readSupplierVoucherLink(supabase, organization.id, entry.business_event_id, eventResult.data),
    isCustomerVoucher && eventResult.data?.source_entity_id
      ? supabase.from("invoices").select("id, invoice_number").eq("organization_id", organization.id)
        .eq("id", eventResult.data.source_entity_id).maybeSingle()
      : null,
  ]);
  if (customerInvoice?.error) throw customerInvoice.error;
  return {
    organization,
    entry,
    bankSource,
    supplier,
    customerInvoice: customerInvoice?.data,
    canCreateDraft: hubFeatureFlags.accounting && hubFeatureFlags.safeMutations &&
      hasAccountingCapability(membership.role, "create_draft"),
    lines,
    document: sourceDocument.data,
    period: periodResult.data,
    correction,
    corrections: links.map((link, index) => ({
      id: relatedIds[index],
      isOriginal: link.correction_journal_entry_id === entry.id,
      reason: link.reason,
      entry: relatedEntries.data?.find((related) => related.id === relatedIds[index]),
    })),
    pendingCorrectionId: pendingDraft.data?.id,
  };
}

async function readSupplierVoucherLink(
  supabase: Awaited<ReturnType<typeof requireHubContext>>["supabase"],
  organizationId: string,
  eventId: string,
  event: { event_type: string; source_entity_id: string | null } | null,
) {
  if (event?.event_type === "ab_supplier_invoice") {
    const { data: payment, error } = await supabase.from("business_events")
      .select("id, posted_journal_entry_id").eq("organization_id", organizationId)
      .eq("event_type", "ab_supplier_payment").eq("source_entity_id", eventId).maybeSingle();
    if (error) throw error;
    if (payment?.posted_journal_entry_id) return { type: "invoice" as const, paymentEntryId: payment.posted_journal_entry_id };
    if (payment) {
      const draft = await supabase.from("bookkeeping_drafts").select("id")
        .eq("organization_id", organizationId).eq("business_event_id", payment.id).maybeSingle();
      if (draft.error) throw draft.error;
      return { type: "invoice" as const, paymentDraftId: draft.data?.id };
    }
    const [settings, approval] = await Promise.all([
      supabase.from("company_accounting_settings").select("accounting_enabled, vat_registered")
        .eq("organization_id", organizationId).maybeSingle(),
      supabase.from("accounting_pilot_approvals").select("ab_accrual_approved")
        .eq("organization_id", organizationId).maybeSingle(),
    ]);
    if (settings.error) throw settings.error;
    if (approval.error) throw approval.error;
    return {
      type: "invoice" as const,
      canSavePayment: Boolean(settings.data?.accounting_enabled && settings.data.vat_registered &&
        approval.data?.ab_accrual_approved),
    };
  }
  if (event?.event_type === "ab_supplier_payment" && event.source_entity_id) {
    const { data: invoice, error } = await supabase.from("business_events")
      .select("posted_journal_entry_id").eq("organization_id", organizationId)
      .eq("event_type", "ab_supplier_invoice").eq("id", event.source_entity_id).maybeSingle();
    if (error) throw error;
    return { type: "payment" as const, invoiceEntryId: invoice?.posted_journal_entry_id };
  }
  return null;
}

export async function getReportPeriod(filters: ReportDateFilters): Promise<ReportPeriod> {
  if (isReportDate(filters.from) && isReportDate(filters.to)) {
    return { from: filters.from, to: filters.to };
  }

  const { supabase, organization } = await requireHubContext();
  const { data, error } = await supabase.from("fiscal_years")
    .select("starts_on, ends_on, status")
    .eq("organization_id", organization.id)
    .order("starts_on", { ascending: false });

  if (error && !isMissingAccountingSchema([error])) throw error;

  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const fiscalYear = data?.find((year) => year.starts_on <= today && today <= year.ends_on)
    ?? data?.find((year) => year.status === "open");
  return reportPeriod(filters, now, fiscalYear);
}

export async function getAccountingReports(period: ReportPeriod) {
  const { supabase, organization } = await requireHubContext();
  return readReports(supabase, organization.id, period);
}

export async function getVatReport(requestedPeriod: VatReportPeriod) {
  const { supabase, organization, membership } = await requireHubContext();
  if (!hasAccountingCapability(membership.role, "view")) {
    throw new Error("Du saknar behörighet att läsa momsunderlaget.");
  }

  const settingsResult = await supabase.from("company_accounting_settings")
    .select("vat_registered, vat_period, vat_reporting_configured_at, vat_first_day")
    .eq("organization_id", organization.id)
    .maybeSingle();

  if (settingsResult.error) {
    if (isMissingAccountingSchema([settingsResult.error])) {
      return { organization, databaseReady: false as const };
    }
    throw settingsResult.error;
  }

  const settings = settingsResult.data;
  const period = vatReportPeriod(requestedPeriod, settings?.vat_first_day);
  const [entries, lines] = await Promise.all([
    fetchAll((from, to) => supabase
      .from("journal_entries")
      .select("id, posted_on, journal_series, journal_number, description")
      .eq("organization_id", organization.id)
      .gte("posted_on", period.from)
      .lte("posted_on", period.to)
      .order("posted_on")
      .order("journal_number")
      .order("id")
      .range(from, to)),
    fetchAll((from, to) => supabase
      .from("journal_lines")
      .select("journal_entry_id, account_number, debit_minor, credit_minor, vat_classification, journal_entries!inner()")
      .eq("organization_id", organization.id)
      .gte("journal_entries.posted_on", period.from)
      .lte("journal_entries.posted_on", period.to)
      .order("created_at")
      .order("id")
      .range(from, to)),
  ]);

  const report = buildVatReport({
    entries: entries.map((row) => ({
      id: row.id,
      postedOn: row.posted_on,
      series: row.journal_series,
      number: row.journal_number,
      description: row.description,
    })),
    lines: lines.map((row) => ({
      entryId: row.journal_entry_id,
      accountNumber: row.account_number,
      debitMinor: row.debit_minor,
      creditMinor: row.credit_minor,
      vatClassification: row.vat_classification,
    })),
    period,
  });

  const configurationIssues = [
    !settings ? "Bokföringsinställningar saknas." : false,
    settings && !settings.vat_reporting_configured_at
      ? "Momsregistrering och redovisningsperiod är inte uttryckligen bekräftade."
      : false,
    settings?.vat_registered === false
      ? "Företaget är markerat som inte momsregistrerat."
      : false,
    !settings?.vat_period ? "Momsperiod saknas." : false,
  ].filter((issue): issue is string => Boolean(issue));

  return { organization, databaseReady: true as const, settings, period, report, configurationIssues };
}
