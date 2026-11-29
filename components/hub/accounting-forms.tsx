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
}: {
  fiscalYear: number;
  organizationId: string;
}) {
  return (
    <form action={initializeAccountingMvpAction} className="mt-5 space-y-4">
      <input type="hidden" name="organization_id" value={organizationId} />
      <Field label="Första räkenskapsår">
        <input
          type="number"
          name="fiscal_year"
          min="2000"
          max="2100"
          defaultValue={fiscalYear}
          className={inputClassName}
          required
        />
      </Field>
      <p className="text-xs leading-5 text-[var(--hub-muted)]">
        Skapar ett kalenderår med tolv öppna perioder och en begränsad
        startkontoplan. Kontona måste granskas innan skarp användning.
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
