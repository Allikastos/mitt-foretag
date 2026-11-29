begin;

select plan(27);

select ok(to_regclass('public.business_events') is not null, 'business events table exists');
select ok(to_regclass('public.bookkeeping_drafts') is not null, 'bookkeeping drafts table exists');
select ok(to_regclass('public.journal_entries') is not null, 'journal entries table exists');
select ok(to_regclass('public.journal_lines') is not null, 'journal lines table exists');
select has_column('public', 'business_events', 'client_request_key', 'business events have request keys');
select has_column('public', 'business_events', 'request_hash', 'business events have request hashes');
select has_column('public', 'bookkeeping_drafts', 'approved_by', 'drafts track approvers');
select has_column('public', 'bookkeeping_drafts', 'approved_at', 'drafts track approval time');
select ok(to_regprocedure('public.initialize_accounting_mvp(uuid,date,date)') is not null, 'initialization RPC exists');
select ok(to_regprocedure('public.save_bookkeeping_draft(uuid,text,text,date,bigint,text,jsonb,text,integer,jsonb,text[])') is not null, 'draft RPC exists');
select ok(to_regprocedure('public.save_manual_bookkeeping_draft(uuid,text,date,text,jsonb)') is not null, 'manual draft RPC exists');
select ok(to_regprocedure('public.approve_bookkeeping_draft(uuid,uuid)') is not null, 'approval RPC exists');
select ok(not has_table_privilege('authenticated', 'public.journal_entries', 'INSERT'), 'journal entries reject direct inserts');
select ok(to_regprocedure('public.require_active_journal_line_account()') is not null, 'posted journal lines recheck active accounts');
select ok(exists (select 1 from pg_trigger where tgname = 'journal_lines_require_active_account' and not tgisinternal), 'journal line account trigger exists');
select ok(
  not has_schema_privilege('authenticated', 'private', 'USAGE')
    and not has_table_privilege('authenticated', 'private.direct_bookkeeping_grants', 'SELECT,INSERT,UPDATE,DELETE'),
  'authenticated clients cannot access the private grant table'
);
select ok(not has_function_privilege('authenticated', 'private.post_bookkeeping_draft(uuid,uuid,text,text,boolean)', 'EXECUTE'), 'the shared posting function is internal');
select ok(not has_function_privilege('anon', 'public.set_direct_bookkeeping_grant(uuid,uuid,boolean)', 'EXECUTE'), 'anonymous users cannot change direct grants');
select ok(not has_function_privilege('anon', 'public.post_manual_bookkeeping_draft_direct(uuid,uuid)', 'EXECUTE'), 'anonymous users cannot post directly');
select ok(not has_function_privilege('anon', 'public.list_direct_bookkeeping_owners(uuid)', 'EXECUTE'), 'anonymous users cannot list pilot owners');

-- The synthetic Alpha settings are explicitly disabled. Its seeded period
-- covers January, so use that month regardless of the day the suite runs.
update public.business_events set happened_on = date_trunc('year', current_date)::date
where id = '19200000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub', '11000000-0000-4000-8000-000000000001', true);

select throws_ok(
  $$select public.initialize_accounting_mvp('10000000-0000-4000-8000-000000000001', '2026-01-01', '2026-12-31')$$,
  'P0001', 'Accounting is disabled for this company', 'setup cannot reactivate a disabled company'
);
select throws_ok(
  $$select public.approve_bookkeeping_draft('10000000-0000-4000-8000-000000000001', '19300000-0000-4000-8000-000000000001')$$,
  'P0001', 'Accounting is disabled for this company', 'disabled company cannot approve a pending draft'
);
select throws_ok(
  $$select public.lock_accounting_period('10000000-0000-4000-8000-000000000001', '19100000-0000-4000-8000-000000000001')$$,
  'P0001', 'Accounting is disabled for this company', 'disabled company cannot lock a period'
);
select is(
  (select status from public.bookkeeping_drafts where id = '19300000-0000-4000-8000-000000000001'),
  'needs_review', 'the rejected approval leaves the draft readable and pending'
);

reset role;
insert into public.accounting_pilot_approvals (organization_id)
values ('10000000-0000-4000-8000-000000000001');

set local role authenticated;
select throws_ok(
  $$select public.initialize_accounting_mvp('10000000-0000-4000-8000-000000000001', '2026-01-01', '2026-12-31')$$,
  'P0001', 'Accounting is disabled for this company', 'pilot approval does not reactivate a disabled company'
);

reset role;
delete from public.accounting_pilot_approvals
where organization_id = '10000000-0000-4000-8000-000000000001';
update public.company_accounting_settings set accounting_enabled = true
where organization_id = '10000000-0000-4000-8000-000000000001';

set local role authenticated;
select lives_ok(
  $$select public.initialize_accounting_mvp('10000000-0000-4000-8000-000000000001', '2026-01-01', '2026-12-31')$$,
  'previously initialized active company can set up a year without pilot approval'
);
select ok(
  (select accounting_enabled from public.company_accounting_settings
    where organization_id = '10000000-0000-4000-8000-000000000001'),
  'previously initialized active company remains active'
);

reset role;
select * from finish();
rollback;
