-- Preserve historical special events and their reviewed posting path.
alter table public.business_events
  drop constraint if exists business_events_event_type_check;

alter table public.business_events
  add constraint business_events_event_type_check
  check (event_type in (
    'paid_domestic_service_sale_25_vat',
    'paid_domestic_service_sale_no_vat',
    'paid_domestic_purchase_25_vat',
    'purchase_without_deductible_vat',
    'owner_deposit',
    'owner_withdrawal',
    'transfer_between_own_accounts',
    'manual_journal_entry',
    'opening_balance',
    'correction_entry'
  ));

create or replace function public.save_manual_bookkeeping_draft(
  target_organization_id uuid,
  target_client_request_key text,
  target_happened_on date,
  target_description text,
  target_lines jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_event_id uuid := gen_random_uuid();
  target_draft_id uuid := gen_random_uuid();
  debit_total bigint;
  credit_total bigint;
begin
  if not public.can_manage_org_data(target_organization_id) then
    raise exception 'Not authorized for organization';
  end if;

  if not exists (
    select 1 from public.company_accounting_settings
    where organization_id = target_organization_id
      and accounting_enabled
      and company_form = 'sole_trader'
      and accounting_method = 'cash_basis'
      and reporting_currency = 'SEK'
  ) then
    raise exception 'Accounting configuration is not supported or enabled';
  end if;

  if target_client_request_key is null
     or target_happened_on is null
     or target_description is null
     or char_length(trim(target_client_request_key)) not between 8 and 200
     or char_length(trim(target_description)) not between 1 and 500 then
    raise exception 'Manual bookkeeping draft input is invalid';
  end if;

  if not exists (
    select 1
    from public.fiscal_years fiscal_year
    join public.accounting_periods period
      on period.organization_id = fiscal_year.organization_id
     and period.fiscal_year_id = fiscal_year.id
    where fiscal_year.organization_id = target_organization_id
      and target_happened_on between fiscal_year.starts_on and fiscal_year.ends_on
      and target_happened_on between period.starts_on and period.ends_on
      and fiscal_year.status = 'open'
      and period.status = 'open'
  ) then
    raise exception 'No open fiscal year and period covers the event date';
  end if;

  if jsonb_typeof(target_lines) <> 'array' or jsonb_array_length(target_lines) < 2 then
    raise exception 'A bookkeeping draft needs at least two lines';
  end if;

  if exists (
    select 1 from jsonb_array_elements(target_lines) line
    where coalesce(line->>'side', '') not in ('debit', 'credit')
      or coalesce(line->>'accountNumber', '') !~ '^[0-9]{4}$'
      or coalesce(line->>'amountMinor', '') !~ '^[0-9]+$'
      or (line->>'amountMinor')::bigint <= 0
  ) then
    raise exception 'Bookkeeping draft contains an invalid line';
  end if;

  if exists (
    select 1 from jsonb_array_elements(target_lines) line
    where not exists (
      select 1 from public.accounting_accounts account
      where account.organization_id = target_organization_id
        and account.account_number = line->>'accountNumber'
        and account.is_active
    )
  ) then
    raise exception 'Bookkeeping draft references an unavailable account';
  end if;

  select
    coalesce(sum(case when line->>'side' = 'debit' then (line->>'amountMinor')::bigint else 0 end), 0),
    coalesce(sum(case when line->>'side' = 'credit' then (line->>'amountMinor')::bigint else 0 end), 0)
  into debit_total, credit_total
  from jsonb_array_elements(target_lines) line;

  if debit_total = 0 or debit_total <> credit_total then
    raise exception 'Debit and credit do not balance';
  end if;

  insert into public.business_events (
    id, organization_id, event_type, status, happened_on, amount_minor,
    currency, facts, created_by, client_request_key, request_hash
  ) values (
    target_event_id, target_organization_id, 'manual_journal_entry', 'needs_review',
    target_happened_on, debit_total, 'SEK', jsonb_build_object('manual', true),
    auth.uid(), trim(target_client_request_key), md5(concat_ws('|',
      target_happened_on::text, trim(target_description), target_lines::text
    ))
  );

  insert into public.bookkeeping_drafts (
    id, organization_id, business_event_id, status, posting_rule_id,
    posting_rule_version, explanation, lines_json, warnings, created_by
  ) values (
    target_draft_id, target_organization_id, target_event_id, 'needs_review',
    'manual_journal_entry', 1, trim(target_description), target_lines,
    array['Manuell kontering kräver granskning innan bokföring.'], auth.uid()
  );

  insert into public.audit_events (
    organization_id, user_id, entity_type, entity_id, action, metadata
  ) values (
    target_organization_id, auth.uid(), 'bookkeeping_draft', target_draft_id,
    'manual_bookkeeping_draft_created', jsonb_build_object('businessEventId', target_event_id)
  );

  return target_draft_id;
end;
$$;

revoke all on function public.save_manual_bookkeeping_draft(uuid, text, date, text, jsonb) from public;
grant execute on function public.save_manual_bookkeeping_draft(uuid, text, date, text, jsonb) to authenticated;

-- Special entries already saved remain reviewable. New entries use the current pilot workflows.
revoke execute on function public.save_special_bookkeeping_draft(uuid, text, date, bigint, text, jsonb, text, text, uuid, text)
  from public, anon, authenticated;
revoke execute on function public.save_manual_bookkeeping_draft(uuid, text, date, bigint, text, jsonb, text)
  from public, anon, authenticated;
revoke execute on function public.activate_accounting_account(uuid, text, text, text)
  from public, anon, authenticated;
