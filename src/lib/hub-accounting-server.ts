import "server-only";

import { hasAccountingCapability } from "./hub/accounting/access.ts";
import { hubFeatureFlags } from "./hub/feature-flags.ts";
import { requireHubContext } from "./hub-server.ts";
import { fetchAll, readJournalLines, readReports } from "./hub/accounting/journal-queries.ts";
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

  const approvalResult = settingsResult.data
    ? null
    : await supabase.from("accounting_pilot_approvals")
      .select("organization_id")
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
  const [lines, linksResult, reversalEvents, sourceResult, bankEvent] = await Promise.all([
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
    supabase.from("business_events").select("facts").eq("organization_id", organization.id)
      .eq("id", entry.business_event_id).maybeSingle(),
  ]);
  if (linksResult.error) throw linksResult.error;
  if (reversalEvents.error) throw reversalEvents.error;
  if (sourceResult.error) throw sourceResult.error;

  const links = linksResult.data ?? [];
  const relatedIds = links.map((link) => link.original_journal_entry_id === entry.id
    ? link.correction_journal_entry_id
    : link.original_journal_entry_id);
  const [relatedEntries, pendingDraft, sourceDocument] = await Promise.all([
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
      ? supabase.from("documents").select("id")
        .eq("organization_id", organization.id).eq("id", sourceResult.data.document_id).maybeSingle()
      : { data: null, error: null },
  ]);
  if (relatedEntries.error) throw relatedEntries.error;
  if (pendingDraft.error) throw pendingDraft.error;
  if (sourceDocument.error) throw sourceDocument.error;

  if (bankEvent.error) throw bankEvent.error;
  const facts = bankEvent.data?.facts;
  const bankSource = facts && typeof facts === "object" && !Array.isArray(facts) &&
    "bankTransactionId" in facts && "bankStatementId" in facts &&
    typeof facts.bankTransactionId === "string" && typeof facts.bankStatementId === "string"
    ? { id: facts.bankTransactionId, statementId: facts.bankStatementId }
    : null;

  return {
    organization,
    entry,
    bankSource,
    lines,
    documentId: sourceDocument.data?.id,
    corrections: links.map((link, index) => ({
      id: relatedIds[index],
      isOriginal: link.correction_journal_entry_id === entry.id,
      reason: link.reason,
      entry: relatedEntries.data?.find((related) => related.id === relatedIds[index]),
    })),
    pendingCorrectionId: pendingDraft.data?.id,
    canCreateCorrection: hubFeatureFlags.accounting && hubFeatureFlags.safeMutations
      && hasAccountingCapability(membership.role, "create_draft")
      && entry.posting_rule_id === "manual_journal_entry"
      && lines.length >= 2 && lines.every((line) => line.vat_classification === "none" && !line.vat_code_id)
      && !links.length && !reversalEvents.data,
  };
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
