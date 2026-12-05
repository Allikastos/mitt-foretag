begin;

select plan(10);

insert into auth.users (id, email)
values ('f2026000-0000-4000-8000-000000000001', 'fiscal-year-test@example.test');

insert into public.organizations (id, name)
values ('f2026000-0000-4000-8000-000000000002', 'Syntetisk räkenskapsstart');

insert into public.organization_members (organization_id, user_id, role)
values ('f2026000-0000-4000-8000-000000000002', 'f2026000-0000-4000-8000-000000000001', 'owner');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'f2026000-0000-4000-8000-000000000001', true);

select throws_ok(
  $$select public.initialize_accounting_mvp('f2026000-0000-4000-8000-000000000002', '2026-04-05', '2026-12-31', 'yearly', '2026-04-06')$$,
  '42501', 'Accounting pilot approval is required', 'a shortened first year requires pilot approval'
);
select is_empty(
  $$select 1 from public.company_accounting_settings where organization_id = 'f2026000-0000-4000-8000-000000000002'$$,
  'a denied setup leaves no settings'
);

reset role;
insert into public.accounting_pilot_approvals (organization_id)
values ('f2026000-0000-4000-8000-000000000002');
set local role authenticated;

select lives_ok(
  $$select public.initialize_accounting_mvp('f2026000-0000-4000-8000-000000000002', '2026-04-05', '2026-12-31', 'yearly', '2026-04-06')$$,
  'an approved first setup accepts a shortened year and annual VAT'
);
select results_eq(
  $$select starts_on, ends_on from public.fiscal_years where organization_id = 'f2026000-0000-4000-8000-000000000002'$$,
  $$values (date '2026-04-05', date '2026-12-31')$$,
  'the fiscal year uses the selected dates'
);
select results_eq(
  $$select starts_on, ends_on from public.accounting_periods
    where organization_id = 'f2026000-0000-4000-8000-000000000002' order by starts_on$$,
  $$values (date '2026-04-05', date '2026-04-30'), (date '2026-05-01', date '2026-05-31'),
    (date '2026-06-01', date '2026-06-30'), (date '2026-07-01', date '2026-07-31'),
    (date '2026-08-01', date '2026-08-31'), (date '2026-09-01', date '2026-09-30'),
    (date '2026-10-01', date '2026-10-31'), (date '2026-11-01', date '2026-11-30'),
    (date '2026-12-01', date '2026-12-31')$$,
  'periods cover the fiscal year, with only the first month shortened'
);
select throws_ok(
  $$select public.initialize_accounting_mvp('f2026000-0000-4000-8000-000000000002', '2026-01-01', '2026-12-31')$$,
  'P0001', 'An incompatible fiscal year already exists', 'the legacy RPC cannot overlap the shortened year'
);
select lives_ok(
  $$select public.initialize_accounting_mvp('f2026000-0000-4000-8000-000000000002', '2026-04-05', '2026-12-31', 'monthly', '2026-05-01')$$,
  'the same shortened year can be retried'
);
select is(
  (select vat_first_day from public.company_accounting_settings where organization_id = 'f2026000-0000-4000-8000-000000000002'),
  date '2026-04-06', 'the separately stored first VAT day survives a retry'
);
select results_eq(
  $$select company_form, accounting_method, reporting_currency, vat_period, vat_reporting_configured_at is not null
    from public.company_accounting_settings where organization_id = 'f2026000-0000-4000-8000-000000000002'$$,
  $$values ('sole_trader'::text, 'cash_basis'::text, 'SEK'::text, 'yearly'::text, true)$$,
  'a retry preserves the registered VAT period and accounting settings'
);
select is(
  (select count(*) from public.accounting_periods where organization_id = 'f2026000-0000-4000-8000-000000000002'),
  9::bigint, 'a retry does not duplicate periods'
);

reset role;
select * from finish();
rollback;
