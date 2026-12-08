-- Initial setup may create settings or extend an active company with another year.
-- An explicit disabled row is an administrative decision, including on retry.
create or replace function public.initialize_accounting_mvp(
  target_organization_id uuid,
  target_fiscal_year_start date,
  target_fiscal_year_end date
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_fiscal_year_id uuid;
  existing_fiscal_year public.fiscal_years%rowtype;
begin
  if not public.can_manage_org_settings(target_organization_id) then
    raise exception 'Not authorized for organization';
  end if;

  if target_fiscal_year_start <> make_date(extract(year from target_fiscal_year_start)::integer, 1, 1)
     or target_fiscal_year_end <> make_date(extract(year from target_fiscal_year_start)::integer, 12, 31) then
    raise exception 'The accounting MVP only supports calendar fiscal years';
  end if;

  insert into public.company_accounting_settings (
    organization_id, company_form, accounting_method, reporting_currency,
    vat_registered, vat_period, fiscal_year_start_month, accounting_enabled,
    updated_at
  ) values (
    target_organization_id, 'sole_trader', 'cash_basis', 'SEK',
    true, 'quarterly', 1, true, timezone('utc', now())
  )
  on conflict (organization_id) do update set
    company_form = excluded.company_form,
    accounting_method = excluded.accounting_method,
    reporting_currency = excluded.reporting_currency,
    fiscal_year_start_month = excluded.fiscal_year_start_month,
    updated_at = timezone('utc', now())
  where public.company_accounting_settings.accounting_enabled;

  if not found then
    raise exception 'Accounting is disabled for this company';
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
    month_start::date,
    (month_start + interval '1 month - 1 day')::date,
    'open'
  from generate_series(
    target_fiscal_year_start::timestamp,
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

-- Approval, posting and period locking must observe revocation even if the
-- session opened the queue before the company was disabled.
create function private.require_enabled_accounting_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform 1 from public.company_accounting_settings
  where organization_id = new.organization_id and accounting_enabled
  for share;

  if not found then
    raise exception 'Accounting is disabled for this company';
  end if;
  return new;
end;
$$;

revoke all on function private.require_enabled_accounting_transition() from public, anon, authenticated;

create trigger require_enabled_draft_transition
before update of status on public.bookkeeping_drafts
for each row when (old.status is distinct from new.status and new.status in ('ready_to_post', 'posted'))
execute function private.require_enabled_accounting_transition();

create trigger require_enabled_period_lock
before update of status on public.accounting_periods
for each row when (old.status is distinct from new.status and new.status = 'locked')
execute function private.require_enabled_accounting_transition();
