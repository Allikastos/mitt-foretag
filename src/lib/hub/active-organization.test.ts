import assert from "node:assert/strict";
import test from "node:test";
import {
  assertFormOrganization,
  parseOrganizationId,
  selectActiveMembership,
} from "./active-organization.ts";

const organizationA = "11111111-1111-4111-8111-111111111111";
const organizationB = "22222222-2222-4222-8222-222222222222";

test("active company selection accepts only UUID-shaped cookie values", () => {
  assert.equal(parseOrganizationId(organizationA), organizationA);
  assert.equal(parseOrganizationId("not-an-organization"), null);
  assert.equal(parseOrganizationId(null), null);
});

test("a requested company outside the user's memberships cannot become active", () => {
  const memberships = [
    { organization_id: organizationA, role: "owner" },
    { organization_id: organizationB, role: "member" },
  ];

  assert.equal(
    selectActiveMembership(memberships, organizationB)?.organization_id,
    organizationB,
  );
  assert.equal(
    selectActiveMembership(
      memberships,
      "33333333-3333-4333-8333-333333333333",
    )?.organization_id,
    organizationA,
  );
});

test("a form bound to company A is rejected after the active company becomes B", () => {
  assert.doesNotThrow(() => assertFormOrganization(organizationA, organizationA));
  assert.throws(
    () => assertFormOrganization(organizationA, organizationB),
    /Företaget har ändrats/,
  );
});
