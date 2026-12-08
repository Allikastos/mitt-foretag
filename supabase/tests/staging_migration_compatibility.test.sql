begin;
select plan(8);

select ok(not has_function_privilege('authenticated',
  'public.save_special_bookkeeping_draft(uuid,text,date,bigint,text,jsonb,text,text,uuid,text)', 'EXECUTE'),
  'historical special draft creation is retired');
select ok(not has_function_privilege('authenticated',
  'public.save_manual_bookkeeping_draft(uuid,text,date,bigint,text,jsonb,text)', 'EXECUTE'),
  'historical manual overload cannot bypass current draft checks');
select ok(not has_function_privilege('authenticated',
  'public.link_posted_correction()', 'EXECUTE'), 'historical correction trigger is private to trigger execution');

update public.company_accounting_settings set accounting_enabled = true
where organization_id = '10000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','11000000-0000-4000-8000-000000000001',true);
select throws_ok(
  $$select public.lock_accounting_period('10000000-0000-4000-8000-000000000001','19100000-0000-4000-8000-000000000001')$$,
  '42501', 'Platform approval required for period_lock', 'period lock still requires platform approval'
);
reset role;
update public.company_accounting_settings set period_lock_approved = true
where organization_id = '10000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','11000000-0000-4000-8000-000000000002',true);
select throws_ok(
  $$select public.lock_accounting_period('10000000-0000-4000-8000-000000000001','19100000-0000-4000-8000-000000000001')$$,
  '42501', 'Only the company owner can lock an accounting period', 'company admin cannot lock the period'
);
select set_config('request.jwt.claim.sub','11000000-0000-4000-8000-000000000001',true);
select lives_ok(
  $$select public.lock_accounting_period('10000000-0000-4000-8000-000000000001','19100000-0000-4000-8000-000000000001')$$,
  'owner can lock the approved open period'
);
select ok(status = 'locked' and locked_by = auth.uid() and locked_at is not null, 'period retains actor and time')
from public.accounting_periods where id = '19100000-0000-4000-8000-000000000001';
reset role;
select is((select count(*) from public.audit_events where entity_id = '19100000-0000-4000-8000-000000000001'
  and user_id = auth.uid() and action = 'accounting_period_locked'), 1::bigint, 'lock has a dedicated audit event');

select * from finish();
rollback;
