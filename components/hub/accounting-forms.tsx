import {
  approveBookkeepingDraftAction,
  initializeAccountingMvpAction,
  postBookkeepingDraftAction,
  postManualBookkeepingDraftDirectAction,
  setDirectBookkeepingGrantAction,
} from "@/app/hub/accounting-actions";
import type { AccountingWorkflowStatus, Database } from "@/src/lib/supabase";
import { SubmitButton } from "./submit-button";
import { Field, inputClassName } from "./ui";

export function AccountingSetupForm({
  fiscalYear,
  organizationId,
  abAccrualApproved,
}: {
  fiscalYear: number;
  organizationId: string;
  abAccrualApproved: boolean;
}) {
  return (
    <form action={initializeAccountingMvpAction} className="mt-5 space-y-4">
      <input type="hidden" name="organization_id" value={organizationId} />
      {abAccrualApproved && <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Företagsform">
          <select name="company_form" defaultValue="sole_trader" className={inputClassName} required>
            <option value="sole_trader">Enskild firma</option>
            <option value="limited_company">Aktiebolag</option>
          </select>
        </Field>
        <Field label="Bokföringsmetod">
          <select name="accounting_method" defaultValue="cash_basis" className={inputClassName} required>
            <option value="cash_basis">Bokslutsmetoden</option>
            <option value="accrual">Faktureringsmetoden</option>
          </select>
        </Field>
      </div>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Räkenskapsåret börjar">
          <input type="date" name="fiscal_year_start" defaultValue={`${fiscalYear}-01-01`}
            className={inputClassName} required />
        </Field>
        <Field label="Räkenskapsåret slutar">
          <input type="date" name="fiscal_year_end" defaultValue={`${fiscalYear}-12-31`}
            className={inputClassName} required />
        </Field>
      </div>
      <Field label="Momsperiod">
        <select name="vat_period" defaultValue="" className={inputClassName} required>
          <option value="" disabled>Välj momsperiod</option>
          <option value="monthly">Månadsvis</option>
          <option value="quarterly">Kvartalsvis</option>
          <option value="yearly">Årsvis</option>
        </select>
      </Field>
      <Field label="Första momsdag">
        <input type="date" name="vat_first_day" className={inputClassName} />
      </Field>
      <p className="text-xs leading-5 text-[var(--hub-muted)]">
        Första räkenskapsåret kan börja mitt i året och slutar den 31 december.
        Välj företagets registrerade momsperiod. Första momsdag är valfri och styr momsunderlagets tidigaste datum.
      </p>
      <SubmitButton>Skapa bokföringsgrund</SubmitButton>
    </form>
  );
}

export function DraftWorkflowActions({
  draftId,
  organizationId,
  status,
  canApprove,
  canPost,
  canPostDirectly,
}: {
  draftId: string;
  organizationId: string;
  status: AccountingWorkflowStatus;
  canApprove: boolean;
  canPost: boolean;
  canPostDirectly: boolean;
}) {
  if (status === "needs_review" && canApprove) {
    return (
      <div className="flex flex-wrap gap-2">
        <form action={approveBookkeepingDraftAction}>
          <input type="hidden" name="organization_id" value={organizationId} />
          <input type="hidden" name="draft_id" value={draftId} />
          <SubmitButton>Godkänn utkast</SubmitButton>
        </form>
        {canPostDirectly ? (
          <form action={postManualBookkeepingDraftDirectAction}>
            <input type="hidden" name="organization_id" value={organizationId} />
            <input type="hidden" name="draft_id" value={draftId} />
            <SubmitButton pendingLabel="Bokför...">Bokför direkt i serie A</SubmitButton>
          </form>
        ) : null}
      </div>
    );
  }

  if (status === "ready_to_post" && canPost) {
    return (
      <form action={postBookkeepingDraftAction}>
        <input type="hidden" name="organization_id" value={organizationId} />
        <input type="hidden" name="draft_id" value={draftId} />
        <SubmitButton>Bokför i serie A</SubmitButton>
      </form>
    );
  }

  return null;
}

export function DirectBookkeepingGrantForms({
  organizationId,
  owners,
}: {
  organizationId: string;
  owners: Database["public"]["Functions"]["list_direct_bookkeeping_owners"]["Returns"];
}) {
  return (
    <details className="mt-4">
      <summary className="cursor-pointer font-medium">Hantera direktbokföringsrätt</summary>
      <ul className="mt-3 space-y-3">
        {owners.map((owner) => (
          <li key={owner.user_id}>
            <form action={setDirectBookkeepingGrantAction} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="organization_id" value={organizationId} />
              <input type="hidden" name="user_id" value={owner.user_id} />
              <input type="hidden" name="enabled" value={String(!owner.enabled)} />
              <span className="break-all">{owner.display_name}{owner.is_current_user ? " (du)" : ""}</span>
              <SubmitButton>{owner.enabled ? "Återkalla" : "Tilldela"}</SubmitButton>
            </form>
          </li>
        ))}
      </ul>
    </details>
  );
}
