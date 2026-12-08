alter table public.company_accounting_settings
  add column vat_first_day date check (isfinite(vat_first_day));

create function public.initialize_accounting_mvp(
  target_organization_id uuid,
  target_fiscal_year_start date,
  target_fiscal_year_end date,
  target_vat_period text,
  target_vat_first_day date
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  fiscal_year_id uuid;
begin
  -- Reuse the authorized setup and its company settings lock.
  fiscal_year_id := public.initialize_accounting_mvp(
    target_organization_id, target_fiscal_year_start, target_fiscal_year_end, target_vat_period
  );

  if target_vat_first_day is not null then
    update public.company_accounting_settings
    set vat_first_day = target_vat_first_day, updated_at = now()
    where organization_id = target_organization_id and vat_first_day is null;
  end if;

  return fiscal_year_id;
end;
$$;

revoke all on function public.initialize_accounting_mvp(uuid, date, date, text, date)
from public, anon, authenticated, service_role;
grant execute on function public.initialize_accounting_mvp(uuid, date, date, text, date)
to authenticated;
