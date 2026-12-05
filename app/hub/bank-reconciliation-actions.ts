"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { assertFormOrganization, parseOrganizationId } from "@/src/lib/hub/active-organization";
import { requireAccountingCapability } from "@/src/lib/hub/accounting/access";
import { parseSekToMinor } from "@/src/lib/hub/accounting/presentation";
import { isReportDate } from "@/src/lib/hub/accounting/report-period";
import { bankReconciliationEnabled, bankReconciliationPath } from "@/src/lib/hub-bank-reconciliation-server";
import { requireHubContext } from "@/src/lib/hub-server";

function field(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function signedMinor(value: string) {
  if (/^[+-]?0([.,]0{1,2})?$/.test(value)) return 0;
  const amount = parseSekToMinor(value.replace(/^[+-]/, ""));
  if (amount > 999999999999) throw new Error("Beloppet är för stort.");
  return value.startsWith("-") ? -amount : amount;
}

export async function saveBankReconciliationAction(form: FormData) {
  if (!bankReconciliationEnabled()) notFound();
  const { supabase, organization, membership } = await requireHubContext();
  assertFormOrganization(parseOrganizationId(field(form, "organizationId")), organization.id);
  requireAccountingCapability(membership.role, "create_draft");

  const statementId = parseOrganizationId(field(form, "statementId"));
  const fallbackUrl = statementId ? `${bankReconciliationPath}?statement=${statementId}&error=1` : `${bankReconciliationPath}?error=1`;
  const operation = field(form, "operation");
  if (operation === "confirm_pair" || operation === "undo_pair") {
    if (!statementId) notFound();
    const args = operation === "undo_pair"
      ? { target_undo_pair_id: field(form, "pairId") }
      : { target_original_line_id: field(form, "originalLineId"), target_reversal_line_id: field(form, "reversalLineId") };
    const { data, error } = await supabase.rpc("save_bank_reconciliation_reversal_pair", {
      target_organization_id: organization.id,
      target_statement_id: statementId,
      ...args,
    });
    if (error || !data) redirect(`${bankReconciliationPath}?statement=${statementId}&error=pair`);
    revalidatePath(bankReconciliationPath);
    redirect(`${bankReconciliationPath}?statement=${data}`);
  }
  const input: Record<string, string | number> = {};
  try {
    if (operation === "create" || operation === "details") {
      input.opening = signedMinor(field(form, "opening"));
      input.closing = signedMinor(field(form, "closing"));
      input.comment = field(form, "comment");
    }
    if (operation === "create") {
      const from = field(form, "from");
      const to = field(form, "to");
      if (!isReportDate(from) || !isReportDate(to) || from > to) throw new Error("Ogiltig period.");
      Object.assign(input, { from, to });
    }
    if (operation === "bank_row") {
      const date = field(form, "date");
      if (!isReportDate(date)) throw new Error("Ogiltigt datum.");
      Object.assign(input, { date, amount: signedMinor(field(form, "amount")), description: field(form, "description"), requestId: field(form, "requestId") });
    }
    if (operation === "match") Object.assign(input, { bankId: field(form, "bankId"), lineId: field(form, "lineId") });
    if (operation === "undo") input.matchId = field(form, "matchId");
  } catch {
    redirect(fallbackUrl);
  }
  const { data, error } = await supabase.rpc("save_manual_bank_reconciliation", {
    target_organization_id: organization.id,
    target_statement_id: statementId,
    operation,
    input,
  });
  if (error || !data) redirect(fallbackUrl);
  revalidatePath(bankReconciliationPath);
  redirect(`${bankReconciliationPath}?statement=${data}`);
}
