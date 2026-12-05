-- Only the uniqueness scope changes. Existing entries and counters keep their numbers.
do $$
declare old_name name;
begin
  select conname into strict old_name from pg_constraint
    where conrelid = 'public.journal_entries'::regclass and contype = 'u'
      and pg_get_constraintdef(oid) = 'UNIQUE (organization_id, journal_series, journal_number)';
  execute format('alter table public.journal_entries drop constraint %I', old_name);
end;
$$;
alter table public.journal_entries
  add unique (organization_id, fiscal_year_id, journal_series, journal_number);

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
  replay record;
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

  perform pg_advisory_xact_lock(hashtextextended(target_organization_id::text || ':' || trim(target_client_request_key), 0));
  select e.created_by, e.happened_on, d.id, d.explanation, d.lines_json into replay
    from public.business_events e join public.bookkeeping_drafts d
      on d.organization_id = e.organization_id and d.business_event_id = e.id
    where e.organization_id = target_organization_id and e.client_request_key = trim(target_client_request_key)
      and e.event_type = 'manual_journal_entry';
  if found then
    if replay.created_by is distinct from auth.uid() or replay.happened_on is distinct from target_happened_on
       or replay.explanation is distinct from trim(target_description) or replay.lines_json is distinct from target_lines then
      raise exception 'Manual draft request conflicts with a previous save';
    end if;
    return replay.id;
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

  if jsonb_typeof(target_lines) is distinct from 'array' or jsonb_array_length(target_lines) < 2 then
    raise exception 'A bookkeeping draft needs at least two lines';
  end if;

  if exists (
    select 1 from jsonb_array_elements(target_lines) line
    where coalesce(line->>'side', '') not in ('debit', 'credit')
      or coalesce(line->>'accountNumber', '') !~ '^[0-9]{4}$'
      or coalesce(line->>'amountMinor', '') !~ '^[0-9]+$'
      or (line->>'amountMinor')::bigint <= 0
      or coalesce(line->>'vatClassification', '') not in (
        'none',
        'domestic_sales_25_base',
        'domestic_sales_25_vat',
        'domestic_purchase_25_base',
        'domestic_purchase_25_vat',
        'unsupported'
      )
  ) then
    raise exception 'Manual bookkeeping draft contains an invalid line or VAT classification';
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
    target_happened_on, debit_total, 'SEK',
    jsonb_build_object('manual', true, 'vatClassificationVersion', 1),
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
