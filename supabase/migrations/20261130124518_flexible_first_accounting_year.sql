create function public.initialize_accounting_mvp(
  target_organization_id uuid,
  target_fiscal_year_start date,
  target_fiscal_year_end date,
  target_vat_period text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_fiscal_year_id uuid;
  accounting_is_enabled boolean;
  existing_fiscal_year public.fiscal_years%rowtype;
begin
  if not public.can_manage_org_settings(target_organization_id) then
    raise exception 'Not authorized for organization';
  end if;

  if target_fiscal_year_start is null or target_fiscal_year_end is null
     or target_fiscal_year_end <> make_date(extract(year from target_fiscal_year_start)::integer, 12, 31) then
    raise exception 'The accounting MVP requires a fiscal year ending on December 31 of the same year'
      using errcode = '22023';
  end if;

  if target_vat_period is not null and target_vat_period not in ('monthly', 'quarterly', 'yearly') then
    raise exception 'Invalid VAT reporting period' using errcode = '22023';
  end if;

  -- Existing companies keep their current status. For first setup, lock
  -- the approval until the transaction finishes.
  if not exists (
    select 1 from public.company_accounting_settings
    where organization_id = target_organization_id
  ) then
    perform 1 from public.accounting_pilot_approvals
    where organization_id = target_organization_id
    for share;

    if not found then
      raise exception 'Accounting pilot approval is required' using errcode = '42501';
    end if;
  end if;

  insert into public.company_accounting_settings (
    organization_id, company_form, accounting_method, reporting_currency,
    vat_registered, vat_period, vat_reporting_configured_at,
    fiscal_year_start_month, accounting_enabled
  ) values (
    target_organization_id, 'sole_trader', 'cash_basis', 'SEK',
    true, coalesce(target_vat_period, 'quarterly'),
    case when target_vat_period is not null then now() end,
    1, true
  )
  on conflict (organization_id) do nothing;

  -- Serialize new years and overlap checks per company without rewriting its settings.
  select accounting_enabled into accounting_is_enabled
  from public.company_accounting_settings
  where organization_id = target_organization_id
  for update;

  if accounting_is_enabled is distinct from true then
    raise exception 'Accounting is disabled for this company';
  end if;

  if exists (
    select 1
    from public.fiscal_years
    where organization_id = target_organization_id
      and starts_on <> target_fiscal_year_start
      and starts_on <= target_fiscal_year_end
      and ends_on >= target_fiscal_year_start
  ) then
    raise exception 'An incompatible fiscal year already exists';
  end if;

  if target_fiscal_year_start <> date_trunc('year', target_fiscal_year_start::timestamp)::date
     and exists (select 1 from public.fiscal_years where organization_id = target_organization_id)
     and not exists (
       select 1 from public.fiscal_years
       where organization_id = target_organization_id and starts_on = target_fiscal_year_start
     ) then
    raise exception 'Only the first fiscal year may start after January 1' using errcode = '22023';
  end if;

  insert into public.accounting_accounts (
    organization_id, account_number, name, kind, source, review_required
  ) values
    (target_organization_id, '1930', 'Företagskonto', 'asset', 'altura_mvp_2026', true),
    (target_organization_id, '1940', 'Övriga bankkonton', 'asset', 'altura_mvp_2026', true),
    (target_organization_id, '2013', 'Övriga egna uttag', 'equity', 'altura_mvp_2026', true),
    (target_organization_id, '2018', 'Övriga egna insättningar', 'equity', 'altura_mvp_2026', true),
    (target_organization_id, '2611', 'Utgående moms 25%', 'liability', 'altura_mvp_2026', true),
    (target_organization_id, '2641', 'Ingående moms', 'asset', 'altura_mvp_2026', true),
    (target_organization_id, '3041', 'Försäljning tjänster, 25% moms', 'income', 'altura_mvp_2026', true),
    (target_organization_id, '3044', 'Försäljning tjänster, momsfri', 'income', 'altura_mvp_2026', true),
    (target_organization_id, '5460', 'Förbrukningsmaterial', 'expense', 'altura_mvp_2026', true),
    (target_organization_id, '6992', 'Övriga externa kostnader, ej avdragsgilla', 'expense', 'altura_mvp_2026', true)
  on conflict (organization_id, account_number) do nothing;

  insert into public.fiscal_years (
    organization_id, starts_on, ends_on, status
  ) values (
    target_organization_id, target_fiscal_year_start, target_fiscal_year_end, 'open'
  )
  on conflict (organization_id, starts_on) do nothing;

  select * into existing_fiscal_year
  from public.fiscal_years
  where organization_id = target_organization_id
    and starts_on = target_fiscal_year_start
  for update;

  if not found or existing_fiscal_year.ends_on <> target_fiscal_year_end then
    raise exception 'An incompatible fiscal year already exists';
  end if;

  target_fiscal_year_id := existing_fiscal_year.id;

  insert into public.accounting_periods (
    organization_id, fiscal_year_id, starts_on, ends_on, status
  )
  select
    target_organization_id,
    target_fiscal_year_id,
    greatest(month_start::date, target_fiscal_year_start),
    least((month_start + interval '1 month - 1 day')::date, target_fiscal_year_end),
    'open'
  from generate_series(
    date_trunc('month', target_fiscal_year_start::timestamp),
    target_fiscal_year_end::timestamp,
    interval '1 month'
  ) as month_start
  on conflict (organization_id, fiscal_year_id, starts_on) do nothing;

  insert into public.audit_events (
    organization_id, user_id, entity_type, entity_id, action, metadata
  ) values (
    target_organization_id,
    auth.uid(),
    'fiscal_year',
    target_fiscal_year_id,
    'accounting_initialized',
    jsonb_build_object(
      'startsOn', target_fiscal_year_start,
      'endsOn', target_fiscal_year_end,
      'scope', 'sole_trader_cash_basis_sek'
    )
  );

  return target_fiscal_year_id;
end;
$$;


revoke all on function public.initialize_accounting_mvp(uuid, date, date, text)
from public, anon, authenticated, service_role;
grant execute on function public.initialize_accounting_mvp(uuid, date, date, text)
to authenticated;

-- Keep existing RPC callers working with their original default.
create or replace function public.initialize_accounting_mvp(
  target_organization_id uuid,
  target_fiscal_year_start date,
  target_fiscal_year_end date
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select public.initialize_accounting_mvp(
    target_organization_id, target_fiscal_year_start, target_fiscal_year_end, null::text
  );
$$;
