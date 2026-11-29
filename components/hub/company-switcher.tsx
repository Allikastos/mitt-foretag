"use client";

import { useState } from "react";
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
          onChange={(event) => {
            const nextId = event.target.value;

            if (nextId === activeOrganizationId) {
              setSelectedId(nextId);
              return;
            }

            if (!window.confirm("Byta företag? Osparade formulär lämnas kvar i det nuvarande företaget och visas inte efter bytet.")) {
              event.target.value = activeOrganizationId;
              return;
            }

            setSelectedId(nextId);
            event.currentTarget.form?.requestSubmit();
          }}
          className="min-h-10 w-full rounded-xl border border-[color:var(--hub-panel-border)] bg-[var(--hub-panel-hover)] px-3 text-sm font-medium text-[var(--hub-panel-contrast)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--hub-panel-active)]"
        >
          {organizations.map((organization) => (
            <option key={organization.id} value={organization.id}>
              {organization.name} · {organization.roleLabel}
            </option>
          ))}
        </select>
      </label>
    </form>
  );
}
