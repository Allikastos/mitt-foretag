begin;
select plan(29);

insert into public.posts (title, slug, status, site_scope) values
  ('Public', 'p1-public', 'published', 'altura_nova'),
  ('Draft', 'p1-draft', 'draft', 'altura_nova'),
  ('Legacy', 'p1-legacy', 'published', 'legacy');

set local role anon;
select is((select count(*) from public.posts where slug like 'p1-%'), 1::bigint, 'anonymous public reading still works');
set local role authenticated;
select set_config('request.jwt.claims', '{"user_metadata":{"marketing_editor":true}}', true);
select is((select count(*) from public.posts where slug like 'p1-%'), 1::bigint, 'ordinary user cannot read drafts or legacy posts');
select throws_ok($$insert into public.posts(title,slug,site_scope) values ('Denied','p1-new','altura_nova')$$,
  '42501', null, 'self-editable metadata cannot grant editor access');
with changed as (update public.posts set title = 'Denied' where slug = 'p1-public' returning id)
select is((select count(*) from changed), 0::bigint, 'ordinary user cannot update a public post');

select set_config('request.jwt.claims', '{"app_metadata":{"marketing_editor":true}}', true);
select is((select count(*) from public.posts where slug like 'p1-%'), 2::bigint, 'editor can read Altura Nova drafts');
select lives_ok($$insert into public.posts(title,slug,site_scope) values ('New','p1-new','altura_nova')$$,
  'editor can create an Altura Nova post');
with changed as (update public.posts set title = 'Edited' where slug = 'p1-new' returning id)
select is((select count(*) from changed), 1::bigint, 'editor can edit a draft');
select throws_ok($$update public.posts set site_scope = 'legacy' where slug = 'p1-new'$$,
  '42501', null, 'editor cannot transfer a post into legacy');

reset role;
create function pg_temp.alpha() returns uuid language sql as $$select '10000000-0000-4000-8000-000000000001'::uuid$$;
create function pg_temp.january() returns date language sql as $$select date_trunc('year', current_date)::date$$;
create function pg_temp.eu_lines() returns jsonb language sql as $$
  select '[
    {"accountNumber":"4535","side":"debit","amountMinor":10000,"vatClassification":"eu_service_25_base"},
    {"accountNumber":"2614","side":"credit","amountMinor":2500,"vatClassification":"eu_service_25_output_vat"},
    {"accountNumber":"2645","side":"debit","amountMinor":2500,"vatClassification":"eu_service_25_input_vat"},
    {"accountNumber":"1930","side":"credit","amountMinor":10000,"vatClassification":"none"}
  ]'::jsonb
$$;
create function pg_temp.eu_draft(request_key text) returns uuid language sql as $$
  select public.save_manual_bookkeeping_draft(pg_temp.alpha(), request_key, pg_temp.january(), 'Synthetic EU test', pg_temp.eu_lines())
$$;
select ok(not period_lock_approved and not eu_service_vat_approved, 'features default off on existing settings')
from public.company_accounting_settings where organization_id = pg_temp.alpha();
set local role service_role;
update public.company_accounting_settings set accounting_enabled = true where organization_id = pg_temp.alpha();
-- Approval for Beta must never authorize Alpha.
update public.company_accounting_settings set period_lock_approved = true, eu_service_vat_approved = true
where organization_id = '20000000-0000-4000-8000-000000000002';
reset role;
insert into public.accounting_accounts (organization_id, account_number, name, kind) values
  (pg_temp.alpha(), '4535', 'EU base', 'expense'), (pg_temp.alpha(), '2614', 'EU output', 'liability'),
  (pg_temp.alpha(), '2645', 'EU input', 'asset') on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11000000-0000-4000-8000-000000000001', true);
select throws_ok($$update public.company_accounting_settings set period_lock_approved = true,
  eu_service_vat_approved = true where organization_id = pg_temp.alpha()$$,
  '42501', null, 'owner cannot self-approve either feature');
select public.initialize_accounting_mvp(pg_temp.alpha(), pg_temp.january(), (pg_temp.january() + interval '1 year - 1 day')::date);
select throws_ok($$select pg_temp.eu_draft('p1-denied')$$, '42501', 'Platform approval required for eu_service_vat',
  'EU draft rejected before approval');
select throws_ok($$select public.save_manual_eu_draft_with_document(pg_temp.alpha(), 'p1-denied-document',
  pg_temp.january(), 'Synthetic invoice', pg_temp.eu_lines(), '18000000-0000-4000-8000-000000000001')$$,
  '42501', 'Platform approval required for eu_service_vat', 'EU attachment path enforces approval');
select ok(not retention_locked, 'rejected EU attachment leaves the original untouched') from public.documents
where id = '18000000-0000-4000-8000-000000000001';
select is((select count(*) from public.business_events where organization_id = pg_temp.alpha() and client_request_key = 'p1-denied'),
  0::bigint, 'denied save rolls back the business event');
select throws_ok($$select public.lock_accounting_period(pg_temp.alpha(),'19100000-0000-4000-8000-000000000001')$$,
  '42501', 'Platform approval required for period_lock', 'period lock requires company-specific approval');

set local role service_role;
update public.company_accounting_settings set eu_service_vat_approved = true where organization_id = pg_temp.alpha();
set local role authenticated;
select public.set_direct_bookkeeping_grant(pg_temp.alpha(), auth.uid(), true);
select pg_temp.eu_draft('p1-reviewed') as reviewed, pg_temp.eu_draft('p1-direct') as direct_draft \gset
select public.approve_bookkeeping_draft(pg_temp.alpha(), :'reviewed');
select throws_ok($$select public.lock_accounting_period(pg_temp.alpha(),'19100000-0000-4000-8000-000000000001')$$,
  '42501', 'Platform approval required for period_lock', 'EU approval does not grant period locking');

set local role service_role;
update public.company_accounting_settings set eu_service_vat_approved = false where organization_id = pg_temp.alpha();
set local role authenticated;
select throws_ok(format('select public.post_bookkeeping_draft(pg_temp.alpha(), %L, %L, %L)', :'reviewed', 'p1-reviewed-post', 'A'),
  '42501', 'Platform approval required for eu_service_vat', 'reviewed posting rechecks revoked EU approval');
select throws_ok(format('select public.post_manual_bookkeeping_draft_direct(pg_temp.alpha(), %L)', :'direct_draft'),
  '42501', 'Platform approval required for eu_service_vat', 'direct posting rechecks revoked EU approval');
select is((select count(*) from public.journal_entries j join public.bookkeeping_drafts d
  on d.organization_id = j.organization_id and d.business_event_id = j.business_event_id
  where d.id in (:'reviewed', :'direct_draft')), 0::bigint, 'both denied postings leave no entry');

set local role service_role;
update public.company_accounting_settings set eu_service_vat_approved = true where organization_id = pg_temp.alpha();
set local role authenticated;
select lives_ok(format('select public.post_bookkeeping_draft(pg_temp.alpha(), %L, %L, %L)', :'reviewed', 'p1-reviewed-post', 'A'),
  'approved company can post the reviewed EU draft');
select lives_ok(format('select public.post_manual_bookkeeping_draft_direct(pg_temp.alpha(), %L)', :'direct_draft'),
  'approved company can post the direct EU draft');

-- Build a real reconciliation pair through the ordinary correction workflow.
select public.save_manual_bookkeeping_draft(pg_temp.alpha(), 'p1-transfer', pg_temp.january(), 'Synthetic transfer', '[
  {"accountNumber":"1930","side":"debit","amountMinor":100,"vatClassification":"none"},
  {"accountNumber":"1940","side":"credit","amountMinor":100,"vatClassification":"none"}]') as transfer \gset
select public.post_manual_bookkeeping_draft_direct(pg_temp.alpha(), :'transfer') as original \gset
select public.save_manual_journal_reversal(pg_temp.alpha(), :'original', pg_temp.january(), 'Synthetic correction') as reversal \gset
select public.approve_bookkeeping_draft(pg_temp.alpha(), :'reversal');
select public.post_bookkeeping_draft(pg_temp.alpha(), :'reversal', 'p1-reversal-post', 'A') as correction \gset
select public.save_manual_bank_reconciliation(pg_temp.alpha(), null, 'create', jsonb_build_object(
  'from', pg_temp.january(), 'to', pg_temp.january(), 'opening', 0, 'closing', 0)) as statement \gset
select id as original_line from public.journal_lines where journal_entry_id = :'original' and account_number = '1930' \gset
select id as correction_line from public.journal_lines where journal_entry_id = :'correction' and account_number = '1930' \gset
select format('select public.save_bank_reconciliation_reversal_pair(pg_temp.alpha(), %L, %L, %L)',
  :'statement', :'original_line', :'correction_line') as confirm_pair \gset
select lives_ok(:'confirm_pair', 'enabled company can confirm a valid pair');
select format('select public.save_bank_reconciliation_reversal_pair(pg_temp.alpha(), %L, target_undo_pair_id => %L)',
  :'statement', id) as undo_pair from public.bank_reconciliation_reversal_pairs where original_line_id = :'original_line' \gset

set local role service_role;
update public.company_accounting_settings set accounting_enabled = false where organization_id = pg_temp.alpha();
set local role authenticated;
select throws_ok(:'undo_pair', '42501', 'Accounting is disabled for this company', 'disabled company cannot undo a pair');
select throws_ok(:'confirm_pair', '42501', 'Accounting is disabled for this company', 'disabled company cannot confirm a pair');
select ok(undone_at is null, 'denial preserves the active pair') from public.bank_reconciliation_reversal_pairs
where original_line_id = :'original_line';

set local role service_role;
update public.company_accounting_settings set accounting_enabled = true, period_lock_approved = true,
  eu_service_vat_approved = false where organization_id = pg_temp.alpha();
set local role authenticated;
select lives_ok(:'undo_pair', 'enabled company can undo its own pair');
select throws_ok($$select pg_temp.eu_draft('p1-lock-only')$$, '42501', 'Platform approval required for eu_service_vat',
  'period lock approval does not grant EU access');
select lives_ok($$select public.lock_accounting_period(pg_temp.alpha(),'19100000-0000-4000-8000-000000000001')$$,
  'approved owner can lock the period');
select is((select status from public.accounting_periods where id = '19100000-0000-4000-8000-000000000001'),
  'locked', 'approved lock persists within the transaction');

reset role;
select * from finish();
rollback;
