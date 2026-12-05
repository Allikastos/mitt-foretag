import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const navSource = readFileSync(
  new URL("../../../components/hub/nav.tsx", import.meta.url),
  "utf8",
);
const appShellSource = readFileSync(
  new URL("../../../components/hub/app-shell.tsx", import.meta.url),
  "utf8",
);
const accountingSource = readFileSync(
  new URL("../../../components/hub/accounting-smart-input.tsx", import.meta.url),
  "utf8",
);
const accountingFallbackSource = readFileSync(
  new URL("../../../components/hub/accounting-preview.tsx", import.meta.url),
  "utf8",
);
const customerComboboxSource = readFileSync(
  new URL("../../../components/hub/customer-combobox.tsx", import.meta.url),
  "utf8",
);
const hubFormsSource = readFileSync(
  new URL("../../../components/hub/forms.tsx", import.meta.url),
  "utf8",
);
const customerSearchRouteSource = readFileSync(
  new URL("../../../app/api/hub/customers/search/route.ts", import.meta.url),
  "utf8",
);
const dashboardSource = readFileSync(
  new URL("../../../app/hub/(protected)/page.tsx", import.meta.url),
  "utf8",
);
const companyActionSource = readFileSync(
  new URL("../../../app/hub/company-actions.ts", import.meta.url),
  "utf8",
);
const customerRegistrySource = readFileSync(
  new URL("../../../app/hub/(protected)/kunder/page.tsx", import.meta.url),
  "utf8",
);
const prospectBatchFormSource = readFileSync(
  new URL("../../../components/hub/prospect-batch-form.tsx", import.meta.url),
  "utf8",
);
const hubServerSource = readFileSync(
  new URL("../hub-server.ts", import.meta.url),
  "utf8",
);
const customerRegistryQuerySource = hubServerSource.slice(
  hubServerSource.indexOf("export async function getCustomers"),
  hubServerSource.indexOf("export async function getCustomerDetail"),
);
const hubActionsSource = readFileSync(
  new URL("../../../app/hub/actions.ts", import.meta.url),
  "utf8",
);
const salesValidationActionSource = hubActionsSource.slice(
  hubActionsSource.indexOf(
    "export async function registerSalesValidationActivityAction",
  ),
  hubActionsSource.indexOf("async function requireMemberInOrganization"),
);
const prospectBatchActionSource = hubActionsSource.slice(
  hubActionsSource.indexOf("export async function importProspectBatchAction"),
  hubActionsSource.indexOf("export async function createOrganizationOnboardingAction"),
);

test("expandable navigation exposes state and controlled regions", () => {
  assert.match(navSource, /aria-expanded=\{isExpanded\}/);
  assert.match(navSource, /aria-controls=\{regionId\}/);
  assert.match(navSource, /aria-current=\{active \? "page"/);
  assert.match(navSource, /aria-label="Hubbnavigering"/);
});

test("mobile navigation closes after a route is selected", () => {
  assert.match(
    appShellSource,
    /<HubNav onNavigate=\{\(\) => setIsMobileMenuOpen\(false\)\} \/>/,
  );
});

test("smart accounting is visibly local, preview-only and has no persistence action", () => {
  assert.match(accountingSource, /Detta är inte AI/);
  assert.match(accountingSource, /kan inte spara, godkänna eller bokföra/);
  assert.doesNotMatch(accountingSource, /saveBookkeepingDraftAction/);
  assert.match(accountingFallbackSource, /Välj händelse manuellt/);
});

test("customer selection is searchable and keyboard accessible everywhere", () => {
  assert.equal(hubFormsSource.match(/<CustomerCombobox/g)?.length, 3);
  assert.doesNotMatch(
    hubFormsSource,
    /<select[\s\S]{0,200}name="customer_id"/,
  );
  assert.match(customerComboboxSource, /role="combobox"/);
  assert.match(customerComboboxSource, /aria-autocomplete="list"/);
  assert.match(customerComboboxSource, /role="listbox"/);
  assert.match(customerComboboxSource, /event\.key === "ArrowDown"/);
  assert.match(customerComboboxSource, /event\.key === "Enter"/);
});

test("remote customer search stays tenant and role scoped", () => {
  assert.match(customerSearchRouteSource, /requireHubContext\(\)/);
  assert.match(
    customerSearchRouteSource,
    /\.eq\("organization_id", organization\.id\)/,
  );
  assert.match(customerSearchRouteSource, /\.eq\("visibility", "organization"\)/);
  assert.match(customerSearchRouteSource, /employee_customer_scope === "assigned_only"/);
});

test("customer registry exposes server search and prospect quality filters", () => {
  assert.match(customerRegistrySource, /type="search"/);
  assert.match(customerRegistrySource, /name="q"/);
  assert.match(customerRegistrySource, /Saknade prospektuppgifter/);
  assert.match(customerRegistrySource, /parseCustomerReadinessFilter/);
  assert.match(
    customerRegistryQuerySource,
    /\.ilike\("company_name", `%\$\{search\}%`\)/,
  );
  assert.match(
    customerRegistryQuerySource,
    /\.eq\("organization_id", organization\.id\)/,
  );
  assert.match(customerRegistryQuerySource, /if \(!isOwnerLevel\)/);
  assert.match(customerRegistryQuerySource, /employee_customer_scope === "assigned_only"/);
});

test("prospect batches are previewed and stay tenant and role scoped", () => {
  assert.match(prospectBatchFormSource, /Förhandsgranskning/);
  assert.match(prospectBatchFormSource, /Inget meddelande skickas automatiskt/);
  assert.match(prospectBatchFormSource, /aria-live="polite"/);
  assert.match(prospectBatchActionSource, /membership\.role === "viewer"/);
  assert.match(
    prospectBatchActionSource,
    /\.eq\("organization_id", organization\.id\)/,
  );
  assert.match(prospectBatchActionSource, /organization_id: organization\.id/);
  assert.match(prospectBatchActionSource, /owner_user_id: user\.id/);
});

test("dashboard prioritizes honest accounting status while sales mutations stay protected", () => {
  assert.match(dashboardSource, /getAccountingOverview/);
  assert.match(dashboardSource, /Inga bokförda uppgifter att visa ännu/);
  assert.match(dashboardSource, /Förhandsläget skapar inga siffror/);
  assert.doesNotMatch(dashboardSource, /getHubDashboardData/);
  assert.match(salesValidationActionSource, /membership\.role === "viewer"/);
  assert.match(
    salesValidationActionSource,
    /\.eq\("organization_id", organization\.id\)/,
  );
  assert.match(salesValidationActionSource, /parseSalesValidationActivity/);
});

test("company switching validates membership on the server before setting state", () => {
  assert.match(companyActionSource, /requireHubContext\(\)/);
  assert.match(companyActionSource, /\.eq\("organization_id", organizationId\)/);
  assert.match(companyActionSource, /\.eq\("user_id", user\.id\)/);
  assert.match(companyActionSource, /httpOnly: true/);
});
