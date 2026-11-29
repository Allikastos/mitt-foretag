export const ACTIVE_ORGANIZATION_COOKIE = "altura-hub-active-organization";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function parseOrganizationId(value: string | null | undefined) {
  return value && uuidPattern.test(value) ? value : null;
}

export function selectActiveMembership<
  TMembership extends { organization_id: string },
>(memberships: readonly TMembership[], requestedOrganizationId: string | null) {
  return (
    memberships.find(
      (membership) => membership.organization_id === requestedOrganizationId,
    ) ?? memberships[0] ?? null
  );
}

export function assertFormOrganization(
  submittedOrganizationId: string | null,
  activeOrganizationId: string,
) {
  if (submittedOrganizationId !== activeOrganizationId) {
    throw new Error("Företaget har ändrats. Ladda om sidan innan du sparar formuläret.");
  }
}
