"use client";

import { useId, useRef, useState } from "react";
import { switchActiveOrganizationAction } from "@/app/hub/company-actions";

type CompanyOption = {
  id: string;
  name: string;
  roleLabel: string;
};

export function CompanySwitcher({
  organizations,
  activeOrganizationId,
}: {
  organizations: CompanyOption[];
  activeOrganizationId: string;
}) {
  const [selectedId, setSelectedId] = useState(activeOrganizationId);
  const selectRef = useRef<HTMLSelectElement>(null);
  const confirmationId = useId();
  const pendingCompany = selectedId === activeOrganizationId
    ? undefined : organizations.find(organization => organization.id === selectedId);

  if (organizations.length < 2) {
    return null;
  }

  return (
    <form action={switchActiveOrganizationAction}>
      <label className="block">
        <span className="sr-only">Välj företag</span>
        <select
          name="organization_id"
          value={selectedId}
          ref={selectRef}
          aria-describedby={pendingCompany ? confirmationId : undefined}
          onChange={event => setSelectedId(event.target.value)}
          className="min-h-10 w-full rounded-xl border border-[color:var(--hub-panel-border)] bg-[var(--hub-panel-hover)] px-3 text-sm font-medium text-[var(--hub-panel-contrast)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--hub-panel-active)]"
        >
          {organizations.map((organization) => (
            <option key={organization.id} value={organization.id}>
              {organization.name} · {organization.roleLabel}
            </option>
          ))}
        </select>
      </label>
      {pendingCompany && (
        <div className="mt-2 space-y-2 text-sm text-[var(--hub-panel-contrast)]">
          <p id={confirmationId} role="status">
            Byt till {pendingCompany.name}? Osparade formulär lämnas i det nuvarande företaget.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="rounded-lg border border-current px-3 py-1.5">
              Byt företag
            </button>
            <button type="button" className="px-2 py-1.5 underline" onClick={() => {
              setSelectedId(activeOrganizationId);
              selectRef.current?.focus();
            }}>
              Avbryt
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
