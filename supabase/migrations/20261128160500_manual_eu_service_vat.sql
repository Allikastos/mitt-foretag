alter table public.journal_lines
  drop constraint journal_lines_vat_classification_check,
  add constraint journal_lines_vat_classification_check
  check (vat_classification is null or vat_classification in (
    'none',
    'domestic_sales_25_base',
    'domestic_sales_25_vat',
    'domestic_purchase_25_base',
    'domestic_purchase_25_vat',
    'eu_service_25_base',
    'eu_service_25_output_vat',
    'eu_service_25_input_vat',
    'unsupported'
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
        'eu_service_25_base',
        'eu_service_25_output_vat',
        'eu_service_25_input_vat',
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
      and company_form = 'sole_trader'
      and accounting_method = 'cash_basis'
      and reporting_currency = 'SEK'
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
