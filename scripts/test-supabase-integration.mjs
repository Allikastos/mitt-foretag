import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import {
  assertStagingLink,
  runStagingSql,
} from "./staging-supabase.mjs";

const url = process.env.SUPABASE_URL;
const anonKey = process.env.SUPABASE_ANON_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const confirmation = process.env.ALTURA_INTEGRATION_TEST_CONFIRMATION;
const stagingProjectRef = process.env.ALTURA_INTEGRATION_TEST_PROJECT_REF;
const approvedStagingRef = "jtposcdefsmromnouald";

function isLocalUrl(value) {
  try {
    return ["localhost", "127.0.0.1", "::1"].includes(
      new URL(value).hostname,
    );
  } catch {
    return false;
  }
}

const isLocal = confirmation === "LOCAL_SUPABASE_ONLY" && isLocalUrl(url);
const isStaging =
  confirmation === "STAGING_SUPABASE_ONLY" &&
  stagingProjectRef === approvedStagingRef &&
  url === `https://${approvedStagingRef}.supabase.co`;

if ((!isLocal && !isStaging) || !url || !anonKey || !serviceRoleKey) {
  throw new Error(
    "Integrationstestet kräver uttryckligen bekräftad lokal Supabase eller godkänd staging-ref.",
  );
}

if (isLocal) {
  const status = spawnSync("supabase", ["status", "--output", "json"], { encoding: "utf8" });
  assert.equal(status.status, 0, "Den lokala Supabase-stacken svarar inte.");
  const local = JSON.parse(status.stdout);
  assert.equal(new URL(local.API_URL).origin, new URL(url).origin,
    "Integrationstestets API måste tillhöra den lokala stack som används för städning.");
}

const options = {
  auth: { persistSession: false, autoRefreshToken: false },
};
const service = createClient(url, serviceRoleKey, options);
const suffix = randomUUID().slice(0, 8);
const password = `Synthetic-test-${randomUUID()}!`;
const createdUserIds = [];
const createdOrganizationIds = [];
const storagePaths = [];

function assertApprovedTarget() {
  if (isStaging) assertStagingLink();
}

async function requireData(promise, label) {
  const { data, error } = await promise;
  assert.equal(error, null, `${label}: ${error?.message ?? "okänt fel"}`);
  return data;
}

async function createUser(label) {
  const email = `${label}.${suffix}@example.test`;
  assertApprovedTarget();
  const data = await requireData(
    service.auth.admin.createUser({ email, password, email_confirm: true }),
    `skapa ${label}`,
  );
  createdUserIds.push(data.user.id);
  return { id: data.user.id, email };
}

async function signedInClient(user) {
  const client = createClient(url, anonKey, options);
  await requireData(
    client.auth.signInWithPassword({ email: user.email, password }),
    `logga in ${user.email}`,
  );
  return client;
}

async function run() {
  const ownerA = await createUser("owner-a");
  const memberA = await createUser("member-a");
  const viewerA = await createUser("viewer-a");
  const ownerB = await createUser("owner-b");
  const organizationA = randomUUID();
  const organizationB = randomUUID();
  const organizationC = randomUUID();

  assertApprovedTarget();
  await requireData(
    service.from("profiles").upsert(
      [ownerA, memberA, viewerA, ownerB].map((user) => ({
        id: user.id,
        email: user.email,
        full_name: "Syntetisk integrationstest",
      })),
    ),
    "skapa profiler",
  );
  assertApprovedTarget();
  await requireData(
    service.from("organizations").insert([
      {
        id: organizationA,
        name: "Integrationstest Alpha",
        employee_customer_scope: "assigned_only",
      },
      {
        id: organizationB,
        name: "Integrationstest Beta (delat)",
        employee_customer_scope: "all_customers",
      },
      {
        id: organizationC,
        name: "Integrationstest Gamma (obehörigt)",
        employee_customer_scope: "all_customers",
      },
    ]),
    "skapa organisationer",
  );
  createdOrganizationIds.push(organizationA, organizationB, organizationC);
  assertApprovedTarget();
  await requireData(
    service.from("organization_members").insert([
      { organization_id: organizationA, user_id: ownerA.id, role: "owner" },
      { organization_id: organizationA, user_id: memberA.id, role: "member" },
      { organization_id: organizationA, user_id: viewerA.id, role: "viewer" },
      { organization_id: organizationB, user_id: ownerA.id, role: "owner" },
      { organization_id: organizationC, user_id: ownerB.id, role: "owner" },
    ]),
    "skapa medlemskap",
  );

  const ownCustomerId = randomUUID();
  const otherCustomerId = randomUUID();
  const privateCustomerId = randomUUID();
  const companyBCustomerId = randomUUID();
  assertApprovedTarget();
  await requireData(
    service.from("customers").insert([
      {
        id: ownCustomerId,
        organization_id: organizationA,
        company_name: "Tilldelad kund",
        created_by: memberA.id,
        owner_user_id: memberA.id,
        visibility: "organization",
      },
      {
        id: otherCustomerId,
        organization_id: organizationA,
        company_name: "Annan kund",
        created_by: ownerA.id,
        owner_user_id: ownerA.id,
        visibility: "organization",
      },
      {
        id: privateCustomerId,
        organization_id: organizationA,
        company_name: "Ägarprivat kund",
        created_by: ownerA.id,
        owner_user_id: ownerA.id,
        visibility: "owners_only",
      },
      {
        id: companyBCustomerId,
        organization_id: organizationB,
        company_name: "Endast Beta",
        created_by: ownerA.id,
        owner_user_id: ownerA.id,
        visibility: "organization",
      },
    ]),
    "skapa kunder",
  );

  const [ownerClient, memberClient, viewerClient, otherOwnerClient] =
    await Promise.all([
      signedInClient(ownerA),
      signedInClient(memberA),
      signedInClient(viewerA),
      signedInClient(ownerB),
    ]);

  assertApprovedTarget();
  const bootstrappedOrganizationId = await requireData(
    ownerClient.rpc("create_hub_organization", {
      target_name: "Atomisk onboarding",
      target_org_number: `TEST-${suffix}`,
      target_email: ownerA.email,
    }),
    "skapa organisation atomiskt",
  );
  createdOrganizationIds.push(bootstrappedOrganizationId);
  const bootstrapMembership = await requireData(
    service
      .from("organization_members")
      .select("role")
      .eq("organization_id", bootstrappedOrganizationId)
      .eq("user_id", ownerA.id)
      .single(),
    "kontrollera atomiskt ägarskap",
  );
  assert.equal(bootstrapMembership.role, "owner");
  const bootstrapActivity = await requireData(
    service
      .from("activity_log")
      .select("action")
      .eq("organization_id", bootstrappedOrganizationId)
      .single(),
    "kontrollera onboardingaktivitet",
  );
  assert.equal(bootstrapActivity.action, "organization_bootstrapped");
  assertApprovedTarget();
  assert.notEqual(
    (
      await memberClient.from("organizations").insert({
        name: "Otillåten direktorganisation",
      })
    ).error,
    null,
  );

  const memberCustomers = await requireData(
    memberClient.from("customers").select("id"),
    "medlems kundomfång",
  );
  assert.deepEqual(memberCustomers.map(({ id }) => id), [ownCustomerId]);
  const ownerCustomers = await requireData(
    ownerClient
      .from("customers")
      .select("id")
      .eq("organization_id", organizationA),
    "ägarens kundomfång i företag A",
  );
  assert.equal(ownerCustomers.length, 3);
  const companyBCustomers = await requireData(
    ownerClient
      .from("customers")
      .select("id")
      .eq("organization_id", organizationB),
    "ägaren läser det andra medlemsföretaget",
  );
  assert.deepEqual(companyBCustomers.map(({ id }) => id), [companyBCustomerId]);
  const foreignCustomers = await requireData(
    otherOwnerClient
      .from("customers")
      .select("id")
      .eq("organization_id", organizationA),
    "tenantisolering",
  );
  assert.equal(foreignCustomers.length, 0);
  assert.notEqual(
    (
      await otherOwnerClient.from("tasks").insert({
        organization_id: organizationA,
        title: "Otillåten gränsöverskridande uppgift",
      })
    ).error,
    null,
  );
  const unauthorizedCompany = await requireData(
    ownerClient
      .from("organizations")
      .select("id")
      .eq("id", organizationC),
    "obehörigt företag kan inte läsas",
  );
  assert.equal(unauthorizedCompany.length, 0);

  assertApprovedTarget();
  const forgedUpdate = await memberClient
    .from("customers")
    .update({ notes: "ska inte sparas" })
    .eq("id", otherCustomerId)
    .select("id");
  assert.equal(forgedUpdate.error, null);
  assert.equal(forgedUpdate.data?.length, 0);
  assertApprovedTarget();
  const viewerInsert = await viewerClient.from("tasks").insert({
    organization_id: organizationA,
    title: "ska stoppas",
  });
  assert.notEqual(viewerInsert.error, null);

  const unlockedPath = `${organizationA}/integration/${suffix}-unlocked.txt`;
  const retainedPath = `${organizationA}/integration/${suffix}-retained.txt`;
  storagePaths.push(unlockedPath, retainedPath);
  assertApprovedTarget();
  await requireData(
    memberClient.storage
      .from("hub-documents")
      .upload(unlockedPath, new Blob(["synthetic unlocked"]), { upsert: false }),
    "ladda upp olåst fil",
  );
  assertApprovedTarget();
  await requireData(
    memberClient.storage
      .from("hub-documents")
      .upload(retainedPath, new Blob(["synthetic retained"]), { upsert: false }),
    "ladda upp låst fil",
  );
  assertApprovedTarget();
  await requireData(
    service.from("documents").insert([
      {
        organization_id: organizationA,
        customer_id: ownCustomerId,
        file_name: "unlocked.txt",
        file_path: unlockedPath,
        uploaded_by: memberA.id,
        sha256: "1".repeat(64),
        original_storage_key: unlockedPath,
        retention_locked: false,
      },
      {
        organization_id: organizationA,
        customer_id: ownCustomerId,
        file_name: "retained.txt",
        file_path: retainedPath,
        uploaded_by: memberA.id,
        sha256: "2".repeat(64),
        original_storage_key: retainedPath,
        retention_locked: true,
      },
    ]),
    "registrera dokumentmetadata",
  );

  assertApprovedTarget();
  await requireData(
    memberClient.storage.from("hub-documents").download(unlockedPath),
    "läs egen fil",
  );
  assert.notEqual(
    (await otherOwnerClient.storage.from("hub-documents").download(unlockedPath))
      .error,
    null,
  );
  assert.notEqual(
    (await viewerClient.storage.from("hub-documents").download(unlockedPath))
      .error,
    null,
  );
  assertApprovedTarget();
  await requireData(
    memberClient.storage.from("hub-documents").remove([unlockedPath]),
    "radera olåst fil",
  );
  assertApprovedTarget();
  await requireData(
    memberClient.storage.from("hub-documents").remove([retainedPath]),
    "försök radera låst fil",
  );
  await requireData(
    memberClient.storage.from("hub-documents").download(retainedPath),
    "låst fil finns kvar efter raderingsförsök",
  );

  const year = new Date().getUTCFullYear();
  const initializeAccounting = (organizationId, client = ownerClient) =>
    client.rpc("initialize_accounting_mvp", {
      target_organization_id: organizationId,
      target_fiscal_year_start: `${year}-01-01`,
      target_fiscal_year_end: `${year}-12-31`,
    });

  assertApprovedTarget();
  await requireData(
    service.from("accounting_pilot_approvals").insert({ organization_id: organizationA }),
    "plattformen godkänner Alpha",
  );
  await requireData(initializeAccounting(organizationA), "initiera godkänt företag");
  const selfApproval = { organization_id: organizationB };
  assert.equal((await ownerClient.from("accounting_pilot_approvals").insert(selfApproval)).error?.code, "42501");
  await requireData(service.from("organization_members").insert({
    organization_id: organizationB, user_id: memberA.id, role: "admin",
  }), "ge Beta en företagsadministratör");
  assert.equal((await memberClient.from("accounting_pilot_approvals").insert(selfApproval)).error?.code, "42501");
  for (const client of [ownerClient, memberClient]) {
    const { error } = await initializeAccounting(organizationB, client);
    assert.equal(error?.code, "42501");
    assert.equal(error?.message, "Accounting pilot approval is required");
  }
  for (const table of ["company_accounting_settings", "fiscal_years", "accounting_periods", "accounting_accounts", "audit_events"]) {
    const partialRows = await requireData(service.from(table).select("organization_id")
      .eq("organization_id", organizationB), `kontrollera delposter i ${table}`);
    assert.deepEqual(partialRows, []);
  }
  const hiddenApproval = await requireData(otherOwnerClient.from("accounting_pilot_approvals")
    .select("organization_id").eq("organization_id", organizationA), "pilotgodkännande följer företagsgränsen");
  assert.deepEqual(hiddenApproval, []);
  await requireData(service.from("organization_members").delete()
    .eq("organization_id", organizationB).eq("user_id", memberA.id), "städa tillfällig adminroll");
  await requireData(service.from("accounting_pilot_approvals").insert(selfApproval), "plattformen godkänner Beta");
  await requireData(initializeAccounting(organizationB), "initiera andra godkända företaget");

  const accessibleFiscalYears = await requireData(
    ownerClient
      .from("fiscal_years")
      .select("organization_id, starts_on, ends_on")
      .in("organization_id", [organizationA, organizationB, organizationC])
      .order("organization_id"),
    "räkenskapsår följer medlemsföretagen",
  );
  assert.deepEqual(
    accessibleFiscalYears.map((fiscalYear) => fiscalYear.organization_id).sort(),
    [organizationA, organizationB].sort(),
  );
  const draftInput = {
    target_organization_id: organizationA,
    target_client_request_key: `draft-${suffix}`,
    target_event_type: "owner_deposit",
    target_happened_on: `${year}-08-13`,
    target_amount_minor: 100_00,
    target_description: "Syntetisk egen insättning",
    target_facts: { synthetic: true },
    target_posting_rule_id: "se-sole-trader-owner-deposit",
    target_posting_rule_version: 1,
    target_lines: [
      { accountNumber: "1930", side: "debit", amountMinor: 100_00 },
      { accountNumber: "2018", side: "credit", amountMinor: 100_00 },
    ],
    target_warnings: [],
  };
  const manualDraftInput = {
    target_organization_id: organizationA,
    target_client_request_key: `manual-${suffix}`,
    target_happened_on: `${year}-08-14`,
    target_description: "Syntetisk manuell kontering",
    target_lines: [
      { accountNumber: "1930", side: "debit", amountMinor: 125_00, vatClassification: "none" },
      { accountNumber: "3041", side: "credit", amountMinor: 100_00, vatClassification: "domestic_sales_25_base" },
      { accountNumber: "2611", side: "credit", amountMinor: 25_00, vatClassification: "domestic_sales_25_vat" },
    ],
  };
  const [manualDraftId, replayId] = await Promise.all([1, 2].map(() =>
    requireData(ownerClient.rpc("save_manual_bookkeeping_draft", manualDraftInput), "samtidigt sparande av samma utkast")));
  assert.ok(manualDraftId);
  assert.equal(manualDraftId, replayId);
  assert.ok((await ownerClient.rpc("save_manual_bookkeeping_draft", {
    ...manualDraftInput, target_description:"Ändrat innehåll",
  })).error);
  assert.notEqual(
    (await otherOwnerClient.rpc("save_manual_bookkeeping_draft", manualDraftInput)).error,
    null,
    "obehörigt företag kan inte skapa manuellt utkast i företag A",
  );
  assert.notEqual(
    (await ownerClient.rpc("save_manual_bookkeeping_draft", {
      ...manualDraftInput,
      target_client_request_key: `manual-invalid-account-${suffix}`,
      target_lines: [
        { accountNumber: "9999", side: "debit", amountMinor: 100_00, vatClassification: "none" },
        { accountNumber: "2018", side: "credit", amountMinor: 100_00, vatClassification: "none" },
      ],
    })).error,
    null,
    "manuellt utkast med otillgängligt konto avvisas",
  );
  assert.notEqual(
    (await ownerClient.rpc("save_manual_bookkeeping_draft", {
      ...manualDraftInput,
      target_client_request_key: `manual-missing-vat-${suffix}`,
      target_lines: [
        { accountNumber: "1930", side: "debit", amountMinor: 100_00 },
        { accountNumber: "2018", side: "credit", amountMinor: 100_00 },
      ],
    })).error,
    null,
    "manuellt utkast utan uttrycklig momsklassning avvisas",
  );
  assertApprovedTarget();
  const draftResults = await Promise.all([
    ownerClient.rpc("save_bookkeeping_draft", draftInput),
    ownerClient.rpc("save_bookkeeping_draft", draftInput),
  ]);
  for (const result of draftResults) assert.equal(result.error, null);
  assert.notEqual(draftResults[0].data, null);
  assert.equal(draftResults[0].data, draftResults[1].data);
  const draftId = draftResults[0].data;
  assertApprovedTarget();
  await requireData(
    ownerClient.rpc("approve_bookkeeping_draft", {
      target_organization_id: organizationA,
      target_draft_id: manualDraftId,
    }),
    "godkänn manuellt bokföringsutkast",
  );
  assert.notEqual(
    (await memberClient.rpc("approve_bookkeeping_draft", {
      target_organization_id: organizationA,
      target_draft_id: draftId,
    })).error,
    null,
    "medlem kan inte godkänna bokföringsutkast",
  );
  const postingInput = {
    target_organization_id: organizationA,
    target_draft_id: manualDraftId,
    target_idempotency_key: `posting-${suffix}`,
    target_journal_series: "A",
  };
  assertApprovedTarget();
  const postingResults = await Promise.all([
    ownerClient.rpc("post_bookkeeping_draft", postingInput),
    ownerClient.rpc("post_bookkeeping_draft", postingInput),
  ]);
  for (const result of postingResults) assert.equal(result.error, null);
  assert.equal(postingResults[0].data, postingResults[1].data);
  const journalRows = await requireData(
    service
      .from("journal_entries")
      .select("id, journal_number")
      .eq("organization_id", organizationA),
    "kontrollera verifikation",
  );
  assert.equal(journalRows.length, 1);
  const journalLines = await requireData(
    ownerClient
      .from("journal_lines")
      .select("account_number, debit_minor, credit_minor, vat_classification")
      .eq("organization_id", organizationA)
      .eq("journal_entry_id", journalRows[0].id)
      .order("account_number"),
    "läs bokförda manuella rader",
  );
  assert.deepEqual(journalLines, [
    { account_number: "1930", debit_minor: 125_00, credit_minor: 0, vat_classification: "none" },
    { account_number: "2611", debit_minor: 0, credit_minor: 25_00, vat_classification: "domestic_sales_25_vat" },
    { account_number: "3041", debit_minor: 0, credit_minor: 100_00, vat_classification: "domestic_sales_25_base" },
  ]);
  if (isLocal) {
    const { readActiveAccounts, readJournalLines, readReports, readAccountTransactions } = await import("../src/lib/hub/accounting/journal-queries.ts");
    const nextYear = year + 1;
    const date = nextYear + "-02-01";
    await requireData(ownerClient.rpc("initialize_accounting_mvp", {
      target_organization_id: organizationA, target_fiscal_year_start: nextYear + "-01-01",
      target_fiscal_year_end: nextYear + "-12-31",
    }), "andra räkenskapsåret");
    await requireData(service.from("accounting_accounts").insert(Array.from({length: 32}, (_, i) => ({
      organization_id: organizationA, account_number: String(9700+i), name: "Volymkonto " + i, kind: "expense",
    }))), "kontoplan med fler än trettio konton");
    assert.ok((await readActiveAccounts(ownerClient, organizationA)).findIndex(a => a.account_number === "9731") >= 30);
    const payload = { ...manualDraftInput, target_client_request_key: "volume-" + suffix, target_happened_on: date,
      target_lines: [...Array.from({length:1001}, (_, i) => ({
        accountNumber:"9731", side:"debit", amountMinor:1, description:"Volymrad " + i, vatClassification:"none",
      })), {accountNumber:"1930", side:"credit", amountMinor:1001, vatClassification:"none"}],
    };
    const secondDraft = await requireData(ownerClient.rpc("save_manual_bookkeeping_draft", payload), "volymutkast");
    await requireData(ownerClient.rpc("approve_bookkeeping_draft", {target_organization_id:organizationA, target_draft_id:secondDraft}), "godkänn volymutkast");
    const second = await requireData(ownerClient.rpc("post_bookkeeping_draft", {...postingInput,
      target_draft_id:secondDraft, target_idempotency_key:"volume-post-" + suffix}), "bokför andra årets A1");
    const entry = await requireData(ownerClient.from("journal_entries").select("journal_number,journal_series").eq("id",second).single(), "nya årets nummer");
    assert.equal(journalRows[0].journal_number, 1);
    assert.deepEqual(entry, {journal_number:1, journal_series:"A"});
    const period = {from:date,to:date};
    const detail = await readAccountTransactions(ownerClient, organizationA,"9731",period);
    const report = await readReports(ownerClient, organizationA, period);
    assert.equal(new Set(detail.map(line => line.id)).size, 1001);
    assert.equal(detail.reduce((sum,l) => sum+l.debit_minor,0), 1001);
    assert.equal(report.ledger.find(l => l.account.accountNumber === "9731").debitMinor,1001);
    assert.equal((await readAccountTransactions(ownerClient,organizationB,"9731",period)).length,0);
    const priorMonth = { from: nextYear + "-01-01", to: nextYear + "-01-31" };
    assert.equal((await readAccountTransactions(ownerClient, organizationA, "9731", priorMonth)).length, 0);
    const postedLines = await readJournalLines(ownerClient, organizationA, second);
    assert.equal(postedLines.length, 1002);
    assert.equal(postedLines.reduce((sum, line) => sum + line.debit_minor - line.credit_minor, 0), 0);

    const approved = await Promise.all(["one", "two"].map(async key => {
      const id = await requireData(ownerClient.rpc("save_manual_bookkeeping_draft", {
        ...manualDraftInput, target_client_request_key: key + suffix, target_happened_on: date,
      }), "skapa parallellt utkast");
      await requireData(ownerClient.rpc("approve_bookkeeping_draft", {
        target_organization_id: organizationA, target_draft_id: id,
      }), "godkänn parallellt utkast");
      return id;
    }));
    const posted = await Promise.all(approved.map(id => requireData(ownerClient.rpc("post_bookkeeping_draft", {
      ...postingInput, target_draft_id: id, target_idempotency_key: "parallel-" + id,
    }), "bokför separata utkast samtidigt")));
    const numbers = await requireData(ownerClient.from("journal_entries").select("journal_number")
      .eq("organization_id", organizationA).in("id", posted).order("journal_number"), "läs samtidiga nummer");
    assert.deepEqual(numbers.map(row => row.journal_number), [2, 3]);
  }
  const foreignJournalRows = await requireData(
    otherOwnerClient
      .from("journal_entries")
      .select("id")
      .eq("organization_id", organizationA),
    "obehörig läsning av verifikation",
  );
  assert.equal(foreignJournalRows.length, 0);
  assertApprovedTarget();
  assert.notEqual(
    (
      await ownerClient
        .from("journal_entries")
        .update({ description: "ska stoppas" })
        .eq("id", journalRows[0].id)
    ).error,
    null,
  );
  assert.notEqual(
    (
      await ownerClient
        .from("journal_lines")
        .delete()
        .eq("journal_entry_id", journalRows[0].id)
    ).error,
    null,
  );

  await requireData(
    ownerClient.rpc("approve_bookkeeping_draft", {
      target_organization_id: organizationA,
      target_draft_id: draftId,
    }),
    "godkänn utkast före kontospärr",
  );
  assertApprovedTarget();
  await requireData(
    service
      .from("accounting_accounts")
      .update({ is_active: false })
      .eq("organization_id", organizationA)
      .eq("account_number", "2018"),
    "inaktivera konto efter godkännande",
  );
  assert.notEqual(
    (await ownerClient.rpc("post_bookkeeping_draft", {
      target_organization_id: organizationA,
      target_draft_id: draftId,
      target_idempotency_key: `posting-inactive-account-${suffix}`,
      target_journal_series: "A",
    })).error,
    null,
    "bokföring avvisas när konto inaktiverats efter godkännande",
  );

  if (isLocal) {
    const company = { target_organization_id: organizationB };
    const grant = { ...company, target_user_id: ownerB.id, target_enabled: true };
    await requireData(service.from("organization_members").insert([
      { organization_id: organizationB, user_id: ownerB.id, role: "owner" },
      { organization_id: organizationB, user_id: memberA.id, role: "admin" },
    ]), "skapa lokal pilot med två namngivna ägare och en admin");

    const savePilotDraft = (client, label) => requireData(
      client.rpc("save_manual_bookkeeping_draft", {
        ...manualDraftInput,
        ...company,
        target_client_request_key: `pilot-${label}-${suffix}`,
      }),
      `spara pilotutkast ${label}`,
    );
    const postDirectly = (target_draft_id) => otherOwnerClient.rpc(
      "post_manual_bookkeeping_draft_direct", { ...company, target_draft_id },
    );

    const pilotDraft = await savePilotDraft(otherOwnerClient, "direkt");
    const otherDraft = await savePilotDraft(ownerClient, "annan-agare");
    const reviewDraft = await savePilotDraft(otherOwnerClient, "granskning");
    const list = (client) => requireData(
      client.rpc("list_direct_bookkeeping_owners", company), "läs piloträttigheter",
    );
    const initialOwners = await list(ownerClient);
    assert.deepEqual(initialOwners.map((owner) => owner.user_id).sort(), [ownerA.id, ownerB.id].sort());
    assert.ok(initialOwners.every((owner) => !owner.enabled), "direktbokföring är av som standard");
    assert.deepEqual(await list(memberClient), [], "admin ser inga pilottilldelningar");
    assert.equal((await postDirectly(pilotDraft)).error?.code, "42501");
    assert.equal((await memberClient.rpc("set_direct_bookkeeping_grant", grant)).error?.code, "42501");
    assert.equal((await otherOwnerClient.rpc("set_direct_bookkeeping_grant", {
      ...grant, target_organization_id: organizationA,
    })).error?.code, "42501");
    assert.equal((await ownerClient.rpc("set_direct_bookkeeping_grant", {
      ...grant, target_user_id: memberA.id,
    })).error?.code, "42501");
    assert.equal((await ownerClient.rpc("set_direct_bookkeeping_grant", {
      ...grant, target_organization_id: organizationA,
    })).error?.code, "42501");
    assert.equal((await memberClient.from("organization_members").update({ role: "owner" })
      .eq("organization_id", organizationB).eq("user_id", memberA.id)).error?.code, "42501");

    await requireData(ownerClient.rpc("set_direct_bookkeeping_grant", grant), "tilldela ägare B");
    await requireData(ownerClient.rpc("set_direct_bookkeeping_grant", grant), "upprepa tilldelning");
    const currentOwner = (await list(otherOwnerClient)).find((owner) => owner.is_current_user);
    assert.equal(currentOwner.user_id, ownerB.id);
    assert.equal(currentOwner.enabled, true);
    assert.equal((await postDirectly(otherDraft)).error?.code, "42501", "annans utkast avvisas");
    assert.ok((await postDirectly(manualDraftId)).error, "utkast från annat företag avvisas");
    const generatedDraft = await requireData(otherOwnerClient.rpc("save_bookkeeping_draft", {
      ...draftInput, ...company, target_client_request_key: `pilot-generated-${suffix}`,
    }), "skapa eget regelgenererat utkast");
    assert.equal((await postDirectly(generatedDraft)).error?.code, "42501");

    const [directEntry, repeatedEntry] = await Promise.all([
      requireData(postDirectly(pilotDraft), "bokför eget utkast direkt"),
      requireData(postDirectly(pilotDraft), "upprepa direktbokföring samtidigt"),
    ]);
    assert.equal(directEntry, repeatedEntry);
    const getEntry = (id) => requireData(otherOwnerClient.from("journal_entries")
      .select("id, created_by, approved_by, journal_series").eq("id", id).single(), "läs verifikation");
    assert.deepEqual(await getEntry(directEntry), {
      id: directEntry, created_by: ownerB.id, approved_by: null, journal_series: "A",
    });
    const postedDraft = await requireData(otherOwnerClient.from("bookkeeping_drafts")
      .select("status, approved_by, approved_at").eq("id", pilotDraft).single(), "läs direktbokfört utkast");
    assert.deepEqual(postedDraft, { status: "posted", approved_by: null, approved_at: null });

    await requireData(ownerClient.rpc("approve_bookkeeping_draft", {
      ...company, target_draft_id: reviewDraft,
    }), "godkänn som ägare A");
    assert.ok((await postDirectly(reviewDraft)).error, "godkänt utkast ska bokföras via granskningsflödet");
    const reviewedEntry = await requireData(otherOwnerClient.rpc("post_bookkeeping_draft", {
      ...company, target_draft_id: reviewDraft, target_idempotency_key: `pilot-review-${suffix}`,
    }), "bokför granskad verifikation som ägare B");
    assert.deepEqual(await getEntry(reviewedEntry), {
      id: reviewedEntry, created_by: ownerB.id, approved_by: ownerA.id, journal_series: "A",
    });
    assert.ok((await postDirectly(reviewDraft)).error, "granskad bokföring återspelas inte som direktbokföring");

    const blockedDraft = await savePilotDraft(otherOwnerClient, "spärrar");
    const setAccountActive = (is_active) => requireData(service.from("accounting_accounts")
      .update({ is_active }).eq("organization_id", organizationB).eq("account_number", "1930"),
    "ändra pilotkontots status");
    await setAccountActive(false);
    assert.match((await postDirectly(blockedDraft)).error?.message, /unavailable account/);
    await setAccountActive(true);

    const setPeriodStatus = (status) => requireData(service.from("accounting_periods")
      .update({ status }).eq("organization_id", organizationB), "ändra pilotperiodens status");
    await setPeriodStatus("locked");
    assert.match((await postDirectly(blockedDraft)).error?.message, /period is locked/);
    await setPeriodStatus("open");

    await requireData(ownerClient.rpc("set_direct_bookkeeping_grant", {
      ...grant, target_enabled: false,
    }), "återkalla rätten medan mottagaren är inloggad");
    assert.equal((await postDirectly(blockedDraft)).error?.code, "42501");
    assert.equal((await postDirectly(pilotDraft)).error?.code, "42501");

    const auditRows = await requireData(service.from("audit_events")
      .select("user_id, entity_id, action, metadata").eq("organization_id", organizationB)
      .in("action", ["direct_bookkeeping_granted", "direct_bookkeeping_revoked", "journal_entry_posted_directly"]),
    "läs pilotens revisionsspår");
    const directAudit = auditRows.filter((row) => row.action === "journal_entry_posted_directly");
    assert.deepEqual(directAudit, [{
      user_id: ownerB.id, entity_id: directEntry, action: "journal_entry_posted_directly",
      metadata: { draftId: pilotDraft },
    }]);
    const grantAudit = auditRows.filter((row) => row.action !== "journal_entry_posted_directly");
    assert.deepEqual(grantAudit.map((row) => row.action).sort(),
      ["direct_bookkeeping_granted", "direct_bookkeeping_revoked"]);
    assert.ok(grantAudit.every((row) => row.user_id === ownerA.id && row.metadata.targetUserId === ownerB.id));

    await requireData(ownerClient.rpc("set_direct_bookkeeping_grant", grant), "tilldela inför rollbyte");
    const setPilotRole = (role) => requireData(ownerClient.from("organization_members").update({ role })
      .eq("organization_id", organizationB).eq("user_id", ownerB.id).select().single(), "ändra pilotägarens roll");
    await setPilotRole("admin");
    assert.equal((await postDirectly(blockedDraft)).error?.code, "42501");
    assert.equal((await otherOwnerClient.rpc("set_direct_bookkeeping_grant", grant)).error?.code, "42501");
    await setPilotRole("owner");
    assert.equal((await postDirectly(blockedDraft)).error?.code, "42501", "återställd ägarroll återger ingen rätt");
    const entries = await requireData(otherOwnerClient.from("journal_entries").select("id")
      .eq("organization_id", organizationB), "kontrollera att pilotens avslag inte skapade verifikationer");
    assert.deepEqual(entries.map((entry) => entry.id).sort(), [directEntry, reviewedEntry].sort());
  }

  assertApprovedTarget();
  await requireData(
    service
      .from("accounting_periods")
      .update({ status: "locked" })
      .eq("organization_id", organizationB),
    "lås syntetisk period i medlemsföretag B",
  );
  assert.notEqual(
    (await ownerClient.rpc("save_manual_bookkeeping_draft", {
      ...manualDraftInput,
      target_organization_id: organizationB,
      target_client_request_key: `manual-locked-period-${suffix}`,
    })).error,
    null,
    "manuellt utkast i låst period avvisas",
  );

  assertApprovedTarget();
  const numberResults = await Promise.all(
    Array.from({ length: 6 }, () =>
      ownerClient.rpc("claim_next_invoice_number", {
        target_organization_id: organizationA,
      }),
    ),
  );
  for (const result of numberResults) assert.equal(result.error, null);
  assert.equal(new Set(numberResults.map(({ data }) => data)).size, 6);

  const jobInput = {
    target_organization_id: organizationA,
    target_created_by: ownerA.id,
    target_type: "report_generation",
    target_entity_type: "organization",
    target_entity_id: organizationA,
    target_payload: { synthetic: true },
    target_deduplication_key: `job-${suffix}`,
    target_request_hash: "3".repeat(64),
    target_priority: 0,
    target_max_attempts: 3,
  };
  assertApprovedTarget();
  const jobResults = await Promise.all([
    service.rpc("enqueue_processing_job", jobInput),
    service.rpc("enqueue_processing_job", jobInput),
  ]);
  for (const result of jobResults) assert.equal(result.error, null);
  assert.equal(jobResults[0].data, jobResults[1].data);
}

function cleanLocalOrganizations(organizationIds) {
  const ids = organizationIds.map((id) => {
    assert.match(id, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i);
    return `'${id}'::uuid`;
  }).join(", ");
  const sql = `
    do $cleanup$
    begin
      -- Posted records cannot be removed through the normal API.
      set local session_replication_role = replica;
      delete from public.journal_lines where organization_id in (${ids});
      delete from public.journal_entries where organization_id in (${ids});
      set local session_replication_role = origin;
      delete from public.organizations where id in (${ids});
      if exists (select 1 from public.organizations where id in (${ids})) then
        raise exception 'Integrationstestets företag blev kvar';
      end if;
    end;
    $cleanup$;
  `;
  const result = spawnSync("supabase", ["db", "query", "--local", sql], { encoding: "utf8" });
  assert.equal(result.status, 0, `Lokal städning av integrationstestets egna företag misslyckades: ${result.stderr}`);
}

try {
  await run();
} finally {
  if (storagePaths.length) {
    assertApprovedTarget();
    const removal = service.storage.from("hub-documents").remove(storagePaths);
    if (isStaging) await requireData(removal, "stada stagingfiler");
    else await removal;
  }
  if (createdOrganizationIds.length) {
    if (isStaging) {
      const ids = createdOrganizationIds
        .map((id) => `'${id}'::uuid`)
        .join(", ");
      runStagingSql(`
        set session_replication_role = replica;
        delete from public.journal_lines where organization_id in (${ids});
        delete from public.journal_entries where organization_id in (${ids});
        set session_replication_role = origin;
        delete from public.organizations where id in (${ids});
      `);
    } else {
      cleanLocalOrganizations(createdOrganizationIds);
    }
  }
  for (const userId of createdUserIds) {
    assertApprovedTarget();
    const removal = service.auth.admin.deleteUser(userId);
    await requireData(removal, "städa integrationstestets användare");
  }
}

console.log(
  `${isStaging ? "Staging" : "Lokala"} Supabase-integrationstester passerade.`,
);
