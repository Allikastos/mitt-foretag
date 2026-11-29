import type { ReactNode } from "react";
import { SITE_CONFIG } from "@/config/site";
import { HubAppShell } from "@/components/hub/app-shell";
import { SectionContainer } from "@/components/section-container";
import { roleLabel } from "@/src/lib/hub";
import { requireHubContext } from "@/src/lib/hub-server";
import { getAccountingOverview } from "@/src/lib/hub-accounting-server";

export const dynamic = "force-dynamic";

export default async function HubProtectedLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const { organization, membership, user, organizations } = await requireHubContext();
  const accounting = await getAccountingOverview();
  const fiscalYear = accounting.fiscalYears.find((year) => year.status === "open");

  return (
    <section
      data-hub-theme={organization.hub_theme}
      className="hub-theme-surface min-h-screen py-4 text-[var(--hub-text)] md:py-6"
    >
      <SectionContainer className="max-w-[1440px]">
        <HubAppShell
          organizationName={organization.name}
          userEmail={user.email ?? "okänd användare"}
          membershipRoleLabel={roleLabel(membership.role)}
          organizations={organizations.map((candidate) => ({
            id: candidate.id,
            name: candidate.name,
            roleLabel: roleLabel(candidate.role),
          }))}
          activeOrganizationId={organization.id}
          fiscalYearLabel={
            fiscalYear
              ? `${fiscalYear.starts_on}–${fiscalYear.ends_on}`
              : "Räkenskapsår ej konfigurerat"
          }
          supportEmail={SITE_CONFIG.contact.email}
        >
          {children}
        </HubAppShell>
      </SectionContainer>
    </section>
  );
}
