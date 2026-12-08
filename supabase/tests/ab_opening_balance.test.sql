begin;
select plan(18);

insert into auth.users (id, email) values
  ('ab202600-0000-4000-8000-000000000001', 'ab-test@example.test'),
  ('ab202600-0000-4000-8000-000000000002', 'ab-other@example.test');
insert into public.organizations (id, name) values
  ('ab202600-0000-4000-8000-000000000011', 'Syntetiskt AB'),
  ('ab202600-0000-4000-8000-000000000012', 'Syntetisk enskild firma');
insert into public.organization_members (organization_id, user_id, role) values
  ('ab202600-0000-4000-8000-000000000011', 'ab202600-0000-4000-8000-000000000001', 'owner'),
  ('ab202600-0000-4000-8000-000000000012', 'ab202600-0000-4000-8000-000000000002', 'owner');
insert into public.accounting_pilot_approvals (organization_id) values
  ('ab202600-0000-4000-8000-000000000011'), ('ab202600-0000-4000-8000-000000000012');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'ab202600-0000-4000-8000-000000000001', true);
select set_config('test.org', 'ab202600-0000-4000-8000-000000000011', true);
select set_config('test.lines', '[{"side":"debit","accountNumber":"1930","amountMinor":2500000,"vatClassification":"none"},{"side":"credit","accountNumber":"2081","amountMinor":2500000,"vatClassification":"none"}]', true);

select throws_ok(
  $$select public.initialize_accounting_mvp(current_setting('test.org')::uuid, '2026-04-05','2026-12-31','yearly',null,'limited_company','accrual')$$,
  '42501', 'AB accrual pilot approval is required', 'general pilot approval does not grant AB setup'
);
select is_empty(
  $$select 1 from public.company_accounting_settings where organization_id = current_setting('test.org')::uuid$$,
  'denied setup leaves no settings'
);
select is_empty(
  $$select 1 from public.fiscal_years where organization_id = current_setting('test.org')::uuid$$,
  'denied setup leaves no year'
);
select throws_ok(
  $$update public.accounting_pilot_approvals set ab_accrual_approved = true where organization_id = current_setting('test.org')::uuid$$,
  '42501', null, 'the company owner cannot grant their own AB approval'
);

reset role;
update public.accounting_pilot_approvals set ab_accrual_approved = true where organization_id = current_setting('test.org')::uuid;
set local role authenticated;
select throws_ok(
  $$select public.initialize_accounting_mvp(current_setting('test.org')::uuid,'2026-04-05','2026-12-31','yearly',null,'limited_company','cash_basis')$$,
  '22023', 'Unsupported company form and accounting method', 'unsupported method is rejected'
);
select lives_ok(
  $$select public.initialize_accounting_mvp(current_setting('test.org')::uuid,'2026-04-05','2026-12-31','yearly','2026-04-06','limited_company','accrual')$$,
  'platform-approved AB can initialize'
);
select results_eq(
  $$select company_form, accounting_method, vat_first_day from public.company_accounting_settings where organization_id = current_setting('test.org')::uuid$$,
  $$values ('limited_company'::text, 'accrual'::text, date '2026-04-06')$$,
  'the two settings and VAT date are kept separately'
);
select throws_ok(
  $$select public.initialize_accounting_mvp(current_setting('test.org')::uuid,'2026-04-05','2026-12-31')$$,
  '22023', 'Existing company form and accounting method cannot be changed here', 'the old setup cannot convert AB'
);
select throws_ok(
  $$select public.save_ab_opening_balance_draft(current_setting('test.org')::uuid,'2026-04-06','Opening',current_setting('test.lines')::jsonb)$$,
  '22023', 'An opening balance must be dated on the first day of the first fiscal year', 'opening balance uses the first day'
);
select throws_ok(
  $$select public.save_ab_opening_balance_draft(current_setting('test.org')::uuid,'2026-04-05','Opening',replace(current_setting('test.lines'),'1930','5460')::jsonb)$$,
  '22023', 'An opening balance requires active balance sheet accounts and no VAT', 'expense accounts are rejected'
);
select throws_ok(
  $$select public.save_ab_opening_balance_draft(current_setting('test.org')::uuid,'2026-04-05','Opening',replace(current_setting('test.lines'),'"none"','"unsupported"')::jsonb)$$,
  '22023', 'An opening balance requires active balance sheet accounts and no VAT', 'VAT classifications are rejected'
);
select set_config('test.draft', public.save_ab_opening_balance_draft(current_setting('test.org')::uuid,'2026-04-05','Opening',current_setting('test.lines')::jsonb)::text, true);
select throws_ok(
  $$select public.post_bookkeeping_draft(current_setting('test.org')::uuid,current_setting('test.draft')::uuid,'opening-ab-test-before-review')$$,
  'P0001', 'Bookkeeping draft is not ready to post', 'posting must go through review'
);
select public.approve_bookkeeping_draft(current_setting('test.org')::uuid,current_setting('test.draft')::uuid);
select set_config('test.entry', public.post_bookkeeping_draft(current_setting('test.org')::uuid,current_setting('test.draft')::uuid,'opening-ab-test-post')::text, true);
select is(
  public.save_ab_opening_balance_draft(current_setting('test.org')::uuid,'2026-04-05','Opening',current_setting('test.lines')::jsonb),
  current_setting('test.draft')::uuid, 'the same save after posting returns the same draft'
);
select throws_ok(
  $$select public.save_ab_opening_balance_draft(current_setting('test.org')::uuid,'2026-04-05','Different',current_setting('test.lines')::jsonb)$$,
  '23505', 'An opening balance already exists for the fiscal year', 'a second opening balance is rejected'
);
select is(
  public.post_bookkeeping_draft(current_setting('test.org')::uuid,current_setting('test.draft')::uuid,'opening-ab-test-post'),
  current_setting('test.entry')::uuid, 'repeating posting returns the same voucher'
);

select set_config('request.jwt.claim.sub', 'ab202600-0000-4000-8000-000000000002', true);
select is_empty(
  $$select 1 from public.journal_entries where id = current_setting('test.entry')::uuid$$,
  'another company owner cannot read the voucher'
);
select throws_ok(
  $$select public.save_ab_opening_balance_draft(current_setting('test.org')::uuid,'2026-04-05','Opening',current_setting('test.lines')::jsonb)$$,
  '42501', 'Not authorized for organization', 'another company owner cannot replay opening balance save'
);
select lives_ok(
  $$select public.initialize_accounting_mvp('ab202600-0000-4000-8000-000000000012','2026-01-01','2026-12-31')$$,
  'legacy sole trader setup still works'
);
select * from finish();
rollback;
