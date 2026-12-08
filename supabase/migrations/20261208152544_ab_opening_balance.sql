alter table public.accounting_pilot_approvals
  add column ab_accrual_approved boolean not null default false;

alter table public.company_accounting_settings
  drop constraint company_accounting_settings_check,
  add constraint company_accounting_settings_check check (
    not accounting_enabled or (
      reporting_currency = 'SEK' and (
        (company_form = 'sole_trader' and accounting_method = 'cash_basis')
        or (company_form = 'limited_company' and accounting_method = 'accrual')
      )
    )
  );

create function private.initialize_accounting_company(
  target_organization_id uuid,
  target_fiscal_year_start date,
  target_fiscal_year_end date,
  target_vat_period text,
  target_company_form text,
  target_accounting_method text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_fiscal_year_id uuid;
  settings public.company_accounting_settings%rowtype;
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

  if (
    (target_company_form = 'sole_trader' and target_accounting_method = 'cash_basis')
    or (target_company_form = 'limited_company' and target_accounting_method = 'accrual')
  ) is distinct from true then
    raise exception 'Unsupported company form and accounting method' using errcode = '22023';
  end if;

  -- Existing companies keep their current status. For first setup, lock
  -- the approval until the transaction finishes.
  if not exists (
    select 1 from public.company_accounting_settings
    where organization_id = target_organization_id
  ) then
    perform 1 from public.accounting_pilot_approvals
    where organization_id = target_organization_id
      and (target_company_form <> 'limited_company' or ab_accrual_approved)
    for share;

    if not found then
      if target_company_form = 'limited_company' then
        raise exception 'AB accrual pilot approval is required' using errcode = '42501';
      end if;
      raise exception 'Accounting pilot approval is required' using errcode = '42501';
    end if;
  end if;

  insert into public.company_accounting_settings (
    organization_id, company_form, accounting_method, reporting_currency,
    vat_registered, vat_period, vat_reporting_configured_at,
    fiscal_year_start_month, accounting_enabled
  ) values (
    target_organization_id, target_company_form, target_accounting_method, 'SEK',
    true, coalesce(target_vat_period, 'quarterly'),
    case when target_vat_period is not null then now() end,
    1, true
  )
  on conflict (organization_id) do nothing;

  -- Serialize new years and overlap checks per company without rewriting its settings.
  select * into settings
  from public.company_accounting_settings
  where organization_id = target_organization_id
  for update;

  if settings.accounting_enabled is distinct from true then
    raise exception 'Accounting is disabled for this company';
  end if;

  if settings.company_form <> target_company_form or settings.accounting_method <> target_accounting_method then
    raise exception 'Existing company form and accounting method cannot be changed here' using errcode = '22023';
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
  )
  select target_organization_id, account_number, name, kind, 'altura_mvp_2026', true
  from (values
    ('1930', 'Företagskonto', 'asset'),
    ('1940', 'Övriga bankkonton', 'asset'),
    ('2013', 'Övriga egna uttag', 'equity'),
    ('2018', 'Övriga egna insättningar', 'equity'),
    ('2611', 'Utgående moms 25%', 'liability'),
    ('2641', 'Ingående moms', 'asset'),
    ('3041', 'Försäljning tjänster, 25% moms', 'income'),
    ('3044', 'Försäljning tjänster, momsfri', 'income'),
    ('5460', 'Förbrukningsmaterial', 'expense'),
    ('6992', 'Övriga externa kostnader, ej avdragsgilla', 'expense'),
    ('1510', 'Kundfordringar', 'asset'),
    ('2081', 'Aktiekapital', 'equity'),
    ('2440', 'Leverantörsskulder', 'liability')
  ) as chart(account_number, name, kind)
  where case when target_company_form = 'limited_company'
    then account_number not in ('2013', '2018')
    else account_number not in ('1510', '2081', '2440')
  end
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
      'scope', target_company_form || '_' || target_accounting_method || '_sek'
    )
  );

  return target_fiscal_year_id;
end;
$$;

revoke all on function private.initialize_accounting_company(uuid, date, date, text, text, text)
from public, anon, authenticated, service_role;

create or replace function public.initialize_accounting_mvp(
  target_organization_id uuid,
  target_fiscal_year_start date,
  target_fiscal_year_end date,
  target_vat_period text
)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select private.initialize_accounting_company(
    target_organization_id, target_fiscal_year_start, target_fiscal_year_end,
    target_vat_period, 'sole_trader', 'cash_basis'
  );
$$;

create function public.initialize_accounting_mvp(
  target_organization_id uuid,
  target_fiscal_year_start date,
  target_fiscal_year_end date,
  target_vat_period text,
  target_vat_first_day date,
  target_company_form text,
  target_accounting_method text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  fiscal_year_id uuid;
begin
  if target_company_form = 'sole_trader' and target_accounting_method = 'cash_basis' then
    return public.initialize_accounting_mvp(
      target_organization_id, target_fiscal_year_start, target_fiscal_year_end,
      target_vat_period, target_vat_first_day
    );
  end if;

  fiscal_year_id := private.initialize_accounting_company(
    target_organization_id, target_fiscal_year_start, target_fiscal_year_end,
    target_vat_period, target_company_form, target_accounting_method
  );

  if target_vat_first_day is not null then
    update public.company_accounting_settings
    set vat_first_day = target_vat_first_day, updated_at = now()
    where organization_id = target_organization_id and vat_first_day is null;
  end if;

  return fiscal_year_id;
end;
$$;

revoke all on function public.initialize_accounting_mvp(uuid, date, date, text, date, text, text)
from public, anon, authenticated, service_role;
grant execute on function public.initialize_accounting_mvp(uuid, date, date, text, date, text, text)
to authenticated;

create function private.validate_ab_opening_lines(target_organization_id uuid, target_lines jsonb)
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  debit_total bigint;
  credit_total bigint;
begin
  if jsonb_typeof(target_lines) is distinct from 'array' or jsonb_array_length(target_lines) < 2 then
    raise exception 'An opening balance needs at least two lines' using errcode = '22023';
  end if;

  if exists (
    select 1 from jsonb_array_elements(target_lines) line
    where coalesce(line->>'side', '') not in ('debit', 'credit')
      or coalesce(line->>'amountMinor', '') !~ '^[1-9][0-9]{0,14}$'
      or line->>'vatClassification' is distinct from 'none'
      or not exists (
        select 1 from public.accounting_accounts a
        where a.organization_id = target_organization_id and a.account_number = line->>'accountNumber'
          and a.is_active and a.kind in ('asset', 'liability', 'equity')
      )
  ) then
    raise exception 'An opening balance requires active balance sheet accounts and no VAT' using errcode = '22023';
  end if;

  select sum((line->>'amountMinor')::bigint) filter (where line->>'side' = 'debit'),
         sum((line->>'amountMinor')::bigint) filter (where line->>'side' = 'credit')
  into debit_total, credit_total
  from jsonb_array_elements(target_lines) line;

  if debit_total is null or debit_total is distinct from credit_total then
    raise exception 'Debit and credit do not balance' using errcode = '22023';
  end if;
  return debit_total;
end;
$$;

revoke all on function private.validate_ab_opening_lines(uuid, jsonb) from public, anon, authenticated, service_role;

create function public.save_ab_opening_balance_draft(
  target_organization_id uuid,
  target_happened_on date,
  target_description text,
  target_lines jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_year_id uuid;
  target_event_id uuid := gen_random_uuid();
  target_draft_id uuid := gen_random_uuid();
  replay record;
  debit_total bigint;
begin
  if not public.can_manage_org_data(target_organization_id) then
    raise exception 'Not authorized for organization' using errcode = '42501';
  end if;

  if target_happened_on is null or target_description is null
     or char_length(trim(target_description)) not between 1 and 500 then
    raise exception 'Opening balance draft input is invalid' using errcode = '22023';
  end if;

  -- Serialize saves for the year, including requests with a different payload.
  perform pg_advisory_xact_lock(hashtextextended(
    'ab-opening-balance:' || target_organization_id::text || ':' || target_happened_on::text, 0
  ));

  select y.id into target_year_id from public.fiscal_years y
  where y.organization_id = target_organization_id and y.starts_on = target_happened_on
    and not exists (
      select 1 from public.fiscal_years earlier
      where earlier.organization_id = y.organization_id and earlier.starts_on < y.starts_on
    );

  if not found then
    raise exception 'An opening balance must be dated on the first day of the first fiscal year' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.company_accounting_settings
    where organization_id = target_organization_id and accounting_enabled
      and company_form = 'limited_company' and accounting_method = 'accrual' and reporting_currency = 'SEK'
  ) then
    raise exception 'AB accrual accounting is not enabled' using errcode = '42501';
  end if;

  select d.id, d.explanation, d.lines_json into replay
  from public.business_events e
  left join public.bookkeeping_drafts d on d.organization_id = e.organization_id and d.business_event_id = e.id
  where e.organization_id = target_organization_id and e.event_type = 'opening_balance'
    and e.happened_on = target_happened_on
  order by e.id
  limit 1;

  if found then
    if replay.id is not null and replay.explanation = trim(target_description) and replay.lines_json = target_lines then
      return replay.id;
    end if;
    raise exception 'An opening balance already exists for the fiscal year' using errcode = '23505';
  end if;

  if not private.lock_open_draft_window(target_organization_id, target_happened_on) then
    raise exception 'No open fiscal year and period covers the opening balance';
  end if;

  debit_total := private.validate_ab_opening_lines(target_organization_id, target_lines);

  insert into public.business_events (
    id, organization_id, event_type, status, happened_on, amount_minor, currency, facts, created_by
  ) values (
    target_event_id, target_organization_id, 'opening_balance', 'needs_review', target_happened_on,
    debit_total, 'SEK', jsonb_build_object('description', trim(target_description), 'fiscalYearId', target_year_id), auth.uid()
  );

  insert into public.bookkeeping_drafts (
    id, organization_id, business_event_id, status, posting_rule_id,
    posting_rule_version, explanation, lines_json, warnings, created_by
  ) values (
    target_draft_id, target_organization_id, target_event_id, 'needs_review', 'ab_opening_balance',
    1, trim(target_description), target_lines, array['Stäm av ingående saldon mot underlaget före bokföring.'], auth.uid()
  );

  insert into public.audit_events (organization_id, user_id, entity_type, entity_id, action, metadata)
  values (
    target_organization_id, auth.uid(), 'bookkeeping_draft', target_draft_id, 'ab_opening_balance_draft_created',
    jsonb_build_object('businessEventId', target_event_id, 'fiscalYearId', target_year_id)
  );

  return target_draft_id;
end;
$$;

revoke all on function public.save_ab_opening_balance_draft(uuid, date, text, jsonb)
from public, anon, authenticated, service_role;
grant execute on function public.save_ab_opening_balance_draft(uuid, date, text, jsonb)
to authenticated;

-- Extend reviewed posting to the opening-balance rule; keep other AB posting paths closed.
create or replace function private.post_bookkeeping_draft(
  target_organization_id uuid,
  target_draft_id uuid,
  target_idempotency_key text,
  target_journal_series text,
  direct_posting boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_draft public.bookkeeping_drafts%rowtype;
  target_event public.business_events%rowtype;
  target_fiscal_year public.fiscal_years%rowtype;
  target_period public.accounting_periods%rowtype;
  actor_membership_id uuid;
  idempotency_result jsonb;
  idempotency_id uuid;
  journal_entry_id uuid := gen_random_uuid();
  next_journal_number integer;
  debit_total bigint;
  credit_total bigint;
  eu_base_minor numeric;
  eu_output_vat_minor numeric;
  eu_input_vat_minor numeric;
  eu_payment_minor numeric;
begin
  if not public.can_manage_org_settings(target_organization_id) then
    raise exception 'Not authorized for organization';
  end if;

  if direct_posting then
    -- Grant changes lock this same membership before updating the grant.
    select id into actor_membership_id
    from public.organization_members
    where organization_id = target_organization_id and user_id = auth.uid() and role = 'owner'
    for share;

    if not exists (
      select 1 from private.direct_bookkeeping_grants where membership_id = actor_membership_id
    ) then
      raise exception 'Direct bookkeeping right is required' using errcode = '42501';
    end if;
  end if;

  if not exists (
    select 1 from public.company_accounting_settings
    where organization_id = target_organization_id
      and accounting_enabled
      and reporting_currency = 'SEK'
      and (
        (company_form = 'sole_trader' and accounting_method = 'cash_basis')
        or (
          company_form = 'limited_company' and accounting_method = 'accrual' and not direct_posting
          and exists (
            select 1 from public.bookkeeping_drafts d
            join public.business_events e on e.organization_id = d.organization_id and e.id = d.business_event_id
            where d.organization_id = target_organization_id and d.id = target_draft_id
              and e.event_type = 'opening_balance' and d.posting_rule_id = 'ab_opening_balance'
          )
        )
      )
  ) then
    raise exception 'Accounting configuration is not supported or enabled';
  end if;

  select * into target_draft
  from public.bookkeeping_drafts
  where organization_id = target_organization_id and id = target_draft_id
  for update;

  if not found then
    raise exception 'Bookkeeping draft does not exist';
  end if;

  if direct_posting then
    select * into target_event
    from public.business_events
    where organization_id = target_organization_id
      and id = target_draft.business_event_id and event_type = 'manual_journal_entry'
    for update;

    if not found or target_draft.created_by is distinct from auth.uid() then
      raise exception 'Only your own manual draft can be posted directly' using errcode = '42501';
    end if;

    -- The locked draft identifies the request across retries. Use the stored outcome
    -- only when this draft was directly posted by the same actor.
    if target_draft.status = 'posted' and exists (
      select 1 from public.audit_events
      where organization_id = target_organization_id and entity_type = 'journal_entry'
        and entity_id = target_event.posted_journal_entry_id and action = 'journal_entry_posted_directly'
        and user_id = auth.uid() and metadata->>'draftId' = target_draft_id::text
    ) then
      return target_event.posted_journal_entry_id;
    end if;
  end if;

  idempotency_result := public.begin_hub_idempotent_operation(
    target_organization_id,
    'post_journal_entry',
    target_idempotency_key,
    target_draft_id::text
  );

  if idempotency_result->>'outcome' = 'replay' then
    return (idempotency_result->>'resultEntityId')::uuid;
  end if;

  if idempotency_result->>'outcome' = 'in_progress' then
    raise exception 'An identical journal posting is already in progress';
  end if;

  if target_draft.status <> (case when direct_posting then 'needs_review' else 'ready_to_post' end) then
    raise exception 'Bookkeeping draft is not ready to post';
  end if;

  if not direct_posting then
    select * into target_event
    from public.business_events
    where organization_id = target_organization_id and id = target_draft.business_event_id
    for update;
  end if;

  if target_event.happened_on is null then
    raise exception 'Business event is incomplete';
  end if;

  if target_event.status = 'posted' or target_event.posted_journal_entry_id is not null then
    raise exception 'Business event is already posted';
  end if;

  select * into target_fiscal_year
  from public.fiscal_years
  where organization_id = target_organization_id
    and target_event.happened_on between starts_on and ends_on
    and status = 'open'
  for update;

  if not found then
    raise exception 'No open fiscal year covers the event date';
  end if;

  select * into target_period
  from public.accounting_periods
  where organization_id = target_organization_id
    and fiscal_year_id = target_fiscal_year.id
    and target_event.happened_on between starts_on and ends_on
    and status = 'open'
  for update;

  if not found then
    raise exception 'Accounting period is locked or missing';
  end if;

  if target_draft.posting_rule_id = 'ab_opening_balance' then
    if target_event.event_type <> 'opening_balance' or target_event.happened_on <> target_fiscal_year.starts_on then
      raise exception 'An opening balance must be dated on the first day of the first fiscal year' using errcode = '22023';
    end if;
    perform private.validate_ab_opening_lines(target_organization_id, target_draft.lines_json);
  end if;

  if jsonb_typeof(target_draft.lines_json) <> 'array'
     or jsonb_array_length(target_draft.lines_json) < 2 then
    raise exception 'A journal entry needs at least two lines';
  end if;

  if exists (
    select 1 from jsonb_array_elements(target_draft.lines_json) line
    where coalesce(line->>'side', '') not in ('debit', 'credit')
      or coalesce(line->>'accountNumber', '') !~ '^[0-9]{4}$'
      or coalesce(line->>'amountMinor', '') !~ '^[0-9]+$'
      or (line->>'amountMinor')::bigint <= 0
      or (
        line ? 'vatClassification'
        and coalesce(line->>'vatClassification', '') not in (
          'none',
          'domestic_sales_25_base',
          'domestic_sales_25_vat',
          'domestic_purchase_25_base',
          'domestic_purchase_25_vat',
          'eu_service_25_base',
          'eu_service_25_output_vat',
          'eu_service_25_input_vat',
          'unsupported'
        )
      )
  ) then
    raise exception 'Journal draft contains an invalid line or VAT classification';
  end if;

  select
    coalesce(sum(case when line->>'side' = 'debit' then (line->>'amountMinor')::bigint else 0 end), 0),
    coalesce(sum(case when line->>'side' = 'credit' then (line->>'amountMinor')::bigint else 0 end), 0)
  into debit_total, credit_total
  from jsonb_array_elements(target_draft.lines_json) line;

  if debit_total <> credit_total then
    raise exception 'Debit and credit do not balance';
  end if;

  if exists (
    select 1 from jsonb_array_elements(target_draft.lines_json) line
    where line->>'vatClassification' in (
      'eu_service_25_base', 'eu_service_25_output_vat', 'eu_service_25_input_vat'
    )
  ) then
    -- The pilot accepts one fully paid purchase with a separate row for each amount.
    select
      max((line->>'amountMinor')::numeric) filter (
        where line->>'vatClassification' = 'eu_service_25_base' and line->>'side' = 'debit'
      ),
      max((line->>'amountMinor')::numeric) filter (
        where line->>'vatClassification' = 'eu_service_25_output_vat' and line->>'side' = 'credit'
      ),
      max((line->>'amountMinor')::numeric) filter (
        where line->>'vatClassification' = 'eu_service_25_input_vat' and line->>'side' = 'debit'
      ),
      max((line->>'amountMinor')::numeric) filter (
        where line->>'vatClassification' = 'none' and line->>'side' = 'credit'
          and line->>'accountNumber' in ('1930', '1940')
      )
    into eu_base_minor, eu_output_vat_minor, eu_input_vat_minor, eu_payment_minor
    from jsonb_array_elements(target_draft.lines_json) line;

    if target_event.event_type <> 'manual_journal_entry' or target_event.currency <> 'SEK'
       or jsonb_array_length(target_draft.lines_json) <> 4
       or eu_base_minor is null
       or eu_payment_minor is distinct from eu_base_minor
       or eu_output_vat_minor is distinct from round(eu_base_minor / 4)
       or eu_input_vat_minor is distinct from round(eu_base_minor / 4) then
      raise exception 'Invalid VAT for fully paid EU service purchase' using errcode = '22023';
    end if;
  end if;

  if target_draft.posting_rule_id is null or target_draft.posting_rule_version is null then
    raise exception 'Posting rule identity is required';
  end if;

  select id into idempotency_id
  from public.idempotency_keys
  where organization_id = target_organization_id
    and operation = 'post_journal_entry'
    and key = target_idempotency_key;

  insert into public.journal_series_counters (
    organization_id, fiscal_year_id, journal_series, next_number
  ) values (
    target_organization_id, target_fiscal_year.id, target_journal_series, 2
  )
  on conflict (organization_id, fiscal_year_id, journal_series)
  do update set next_number = public.journal_series_counters.next_number + 1
  returning next_number - 1 into next_journal_number;

  insert into public.journal_entries (
    id, organization_id, fiscal_year_id, accounting_period_id,
    business_event_id, source_document_id, idempotency_key_id, journal_series,
    journal_number, posted_on, description, posting_rule_id,
    posting_rule_version, created_by, approved_by
  ) values (
    journal_entry_id, target_organization_id, target_fiscal_year.id,
    target_period.id, target_event.id,
    case when target_event.source_entity_type = 'source_document'
      then target_event.source_entity_id else null end,
    idempotency_id, target_journal_series, next_journal_number,
    target_event.happened_on,
    coalesce(target_draft.explanation, target_event.event_type),
    target_draft.posting_rule_id, target_draft.posting_rule_version,
    auth.uid(), case when direct_posting then null else target_draft.approved_by end
  );

  insert into public.journal_lines (
    organization_id, journal_entry_id, account_id, account_number,
    debit_minor, credit_minor, vat_classification, description
  )
  select
    target_organization_id,
    journal_entry_id,
    account.id,
    line->>'accountNumber',
    case when line->>'side' = 'debit' then (line->>'amountMinor')::bigint else 0 end,
    case when line->>'side' = 'credit' then (line->>'amountMinor')::bigint else 0 end,
    case when line->>'vatClassification' in (
      'none',
      'domestic_sales_25_base',
      'domestic_sales_25_vat',
      'domestic_purchase_25_base',
      'domestic_purchase_25_vat',
      'eu_service_25_base',
      'eu_service_25_output_vat',
      'eu_service_25_input_vat',
      'unsupported'
    ) then line->>'vatClassification' else null end,
    nullif(line->>'description', '')
  from jsonb_array_elements(target_draft.lines_json) line
  left join public.accounting_accounts account
    on account.organization_id = target_organization_id
   and account.account_number = line->>'accountNumber';

  update public.business_events
  set status = 'posted', posted_journal_entry_id = journal_entry_id,
      updated_at = timezone('utc', now())
  where organization_id = target_organization_id and id = target_event.id;

  update public.bookkeeping_drafts
  set status = 'posted', updated_at = timezone('utc', now())
  where organization_id = target_organization_id and id = target_draft.id;

  if direct_posting then
    insert into public.audit_events (organization_id, user_id, entity_type, entity_id, action, metadata)
    values (
      target_organization_id, auth.uid(), 'journal_entry', journal_entry_id,
      'journal_entry_posted_directly', jsonb_build_object('draftId', target_draft_id)
    );
  end if;

  perform public.complete_hub_idempotent_operation(
    target_organization_id,
    'post_journal_entry',
    target_idempotency_key,
    'journal_entry',
    journal_entry_id
  );

  return journal_entry_id;
end;
$$;
