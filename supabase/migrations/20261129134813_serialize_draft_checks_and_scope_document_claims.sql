-- Posting locks the event, then its period, then the accounting settings.
-- Period closing also locks period before settings. SHARE conflicts with the
-- status updates and keeps the checked row versions until the writer commits.
create function private.lock_open_draft_window(target_org uuid, event_date date)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  perform 1 from public.accounting_periods p
  join public.fiscal_years y on y.organization_id = p.organization_id and y.id = p.fiscal_year_id
  where p.organization_id = target_org and p.status = 'open' and y.status = 'open'
    and event_date between p.starts_on and p.ends_on
    and event_date between y.starts_on and y.ends_on
  for share of p;
  if not found then
    return false;
  end if;

  perform 1 from public.company_accounting_settings
  where organization_id = target_org and accounting_enabled
  for share;
  if not found then
    raise exception 'Accounting is disabled for this company';
  end if;
  return true;
end;
$$;
revoke all on function private.lock_open_draft_window(uuid, date) from public, anon, authenticated;

create or replace function public.save_bookkeeping_draft(
  target_organization_id uuid,
  target_client_request_key text,
  target_event_type text,
  target_happened_on date,
  target_amount_minor bigint,
  target_description text,
  target_facts jsonb,
  target_posting_rule_id text,
  target_posting_rule_version integer,
  target_lines jsonb,
  target_warnings text[] default '{}'
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_event_id uuid := gen_random_uuid();
  target_draft_id uuid := gen_random_uuid();
  calculated_request_hash text;
  existing_event public.business_events%rowtype;
  existing_draft_id uuid;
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

  if target_event_type not in (
    'paid_domestic_service_sale_25_vat',
    'paid_domestic_service_sale_no_vat',
    'paid_domestic_purchase_25_vat',
    'purchase_without_deductible_vat',
    'owner_deposit',
    'owner_withdrawal',
    'transfer_between_own_accounts'
  ) then
    raise exception 'Unsupported business event type';
  end if;

  if target_client_request_key is null
     or target_happened_on is null
     or target_amount_minor is null
     or target_description is null
     or target_posting_rule_id is null
     or target_posting_rule_version is null
     or target_lines is null
     or char_length(trim(target_client_request_key)) not between 8 and 200
     or target_amount_minor <= 0
     or char_length(trim(target_description)) not between 1 and 500
     or target_posting_rule_version <= 0
     or char_length(trim(target_posting_rule_id)) = 0 then
    raise exception 'Bookkeeping draft input is invalid';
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

  if debit_total <> credit_total then
    raise exception 'Debit and credit do not balance';
  end if;

  calculated_request_hash := md5(concat_ws('|',
    target_event_type,
    target_happened_on::text,
    target_amount_minor::text,
    trim(target_description),
    coalesce(target_facts, '{}'::jsonb)::text,
    target_posting_rule_id,
    target_posting_rule_version::text,
    target_lines::text
  ));

  perform pg_advisory_xact_lock(
    hashtextextended(target_organization_id::text || ':' || trim(target_client_request_key), 0)
  );

  select * into existing_event
  from public.business_events
  where organization_id = target_organization_id
    and client_request_key = trim(target_client_request_key);

  if found then
    if existing_event.request_hash <> calculated_request_hash then
      raise exception 'The request key has already been used for different bookkeeping data';
    end if;

    select id into existing_draft_id
    from public.bookkeeping_drafts
    where organization_id = target_organization_id
      and business_event_id = existing_event.id;

    if existing_draft_id is null then
      raise exception 'The existing bookkeeping request is incomplete';
    end if;

    if not private.lock_open_draft_window(target_organization_id, target_happened_on) then
      raise exception 'No open fiscal year and period covers the event date';
    end if;

    return existing_draft_id;
  end if;

  insert into public.business_events (
    id, organization_id, event_type, status, happened_on, amount_minor,
    currency, facts, source_entity_type, source_entity_id, created_by,
    client_request_key, request_hash
  ) values (
    target_event_id, target_organization_id, target_event_type, 'needs_review',
    target_happened_on, target_amount_minor, 'SEK',
    coalesce(target_facts, '{}'::jsonb),
    case when coalesce(target_facts->>'sourceDocumentId', '') ~* '^[0-9a-f-]{36}$'
      then 'source_document' else null end,
    case when coalesce(target_facts->>'sourceDocumentId', '') ~* '^[0-9a-f-]{36}$'
      then (target_facts->>'sourceDocumentId')::uuid else null end,
    auth.uid(),
    trim(target_client_request_key), calculated_request_hash
  );

  if not private.lock_open_draft_window(target_organization_id, target_happened_on) then
    raise exception 'No open fiscal year and period covers the event date';
  end if;

  insert into public.bookkeeping_drafts (
    id, organization_id, business_event_id, status, posting_rule_id,
    posting_rule_version, explanation, lines_json, warnings, created_by
  ) values (
    target_draft_id, target_organization_id, target_event_id, 'needs_review',
    trim(target_posting_rule_id), target_posting_rule_version,
    trim(target_description), target_lines, coalesce(target_warnings, '{}'), auth.uid()
  );

  insert into public.audit_events (
    organization_id, user_id, entity_type, entity_id, action, metadata
  ) values (
    target_organization_id, auth.uid(), 'bookkeeping_draft', target_draft_id,
    'bookkeeping_draft_created',
    jsonb_build_object('businessEventId', target_event_id, 'ruleId', target_posting_rule_id)
  );

  return target_draft_id;
end;
$$;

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

  if not private.lock_open_draft_window(target_organization_id, target_happened_on) then
    raise exception 'No open fiscal year and period covers the event date';
  end if;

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

create or replace function public.approve_bookkeeping_draft(
  target_organization_id uuid,
  target_draft_id uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_draft public.bookkeeping_drafts%rowtype;
  target_event public.business_events%rowtype;
begin
  if not public.can_manage_org_settings(target_organization_id) then
    raise exception 'Not authorized for organization';
  end if;

  select * into target_draft
  from public.bookkeeping_drafts
  where organization_id = target_organization_id and id = target_draft_id
  for update;

  if not found then
    raise exception 'Bookkeeping draft was not found';
  end if;

  if target_draft.status = 'ready_to_post' then
    return;
  end if;

  if target_draft.status <> 'needs_review' then
    raise exception 'Only drafts that need review can be approved';
  end if;

  select * into target_event
  from public.business_events
  where organization_id = target_organization_id
    and id = target_draft.business_event_id
  for update;

  if not found or target_event.happened_on is null then
    raise exception 'Business event is incomplete';
  end if;

  if not private.lock_open_draft_window(target_organization_id, target_event.happened_on) then
    raise exception 'The accounting period is no longer open';
  end if;

  update public.bookkeeping_drafts
  set status = 'ready_to_post', approved_by = auth.uid(),
      approved_at = timezone('utc', now()), updated_at = timezone('utc', now())
  where organization_id = target_organization_id and id = target_draft_id;

  update public.business_events
  set status = 'ready_to_post', updated_at = timezone('utc', now())
  where organization_id = target_organization_id and id = target_event.id;

  insert into public.audit_events (
    organization_id, user_id, entity_type, entity_id, action, metadata
  ) values (
    target_organization_id, auth.uid(), 'bookkeeping_draft', target_draft_id,
    'bookkeeping_draft_approved',
    jsonb_build_object('businessEventId', target_event.id)
  );
end;
$$;

-- Match the document workflows' advisory lock before taking document and
-- source row locks. Recheck document visibility on both legacy RPC calls.
create function private.require_bookkeeping_document_access(target_org uuid, target_document uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(target_org::text || ':' || target_document::text, 0));
  perform 1 from public.documents
  where organization_id = target_org and id = target_document
    and (customer_id is null or public.can_access_customer(target_org, customer_id))
  for share;
  if not found then
    raise exception 'Source document is unavailable' using errcode = '42501';
  end if;
end;
$$;
revoke all on function private.require_bookkeeping_document_access(uuid, uuid) from public, anon, authenticated;

create or replace function private.guard_bookkeeping_source_claim()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  linked_event uuid;
  document_id_to_claim uuid;
begin
  if new.source_entity_type is distinct from 'source_document' then
    return new;
  end if;

  select document_id into document_id_to_claim
  from public.source_documents
  where organization_id = new.organization_id and id = new.source_entity_id;
  perform private.require_bookkeeping_document_access(new.organization_id, document_id_to_claim);

  select business_event_id into linked_event
  from public.source_documents
  where organization_id = new.organization_id and id = new.source_entity_id
    and document_id = document_id_to_claim
  for no key update;

  if not found then
    raise exception 'Source document is unavailable' using errcode = '42501';
  end if;
  if (linked_event is not null and linked_event <> new.id) or exists (
    select 1 from public.business_events
    where organization_id = new.organization_id
      and source_entity_type = 'source_document'
      and source_entity_id = new.source_entity_id
      and id <> new.id
  ) then
    raise exception 'Source document is already linked' using errcode = '23505';
  end if;
  return new;
end;
$$;

create or replace function public.link_source_document_to_draft(
  target_organization_id uuid,
  target_document_id uuid,
  target_draft_id uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_source_document public.source_documents%rowtype;
  target_draft public.bookkeeping_drafts%rowtype;
begin
  if not public.can_manage_org_data(target_organization_id) then
    raise exception 'Not authorized for organization';
  end if;

  perform private.require_bookkeeping_document_access(target_organization_id, target_document_id);

  select * into target_source_document
  from public.source_documents
  where organization_id = target_organization_id
    and document_id = target_document_id
  for update;

  if not found then
    raise exception 'Source document was not found';
  end if;

  select * into target_draft
  from public.bookkeeping_drafts
  where organization_id = target_organization_id and id = target_draft_id
  for update;

  if not found or target_draft.status <> 'needs_review' then
    raise exception 'Bookkeeping draft cannot be linked';
  end if;

  if target_source_document.business_event_id is not null then
    if target_source_document.business_event_id = target_draft.business_event_id then
      return;
    end if;
    raise exception 'Source document is already linked';
  end if;

  if not exists (
    select 1 from public.document_facts
    where organization_id = target_organization_id
      and source_document_id = target_source_document.id
      and review_status = 'ready_for_review'
      and extraction_method = 'manual'
  ) then
    raise exception 'Document facts are not ready for review';
  end if;

  if not exists (
    select 1 from public.business_events
    where organization_id = target_organization_id
      and id = target_draft.business_event_id
      and source_entity_type = 'source_document'
      and source_entity_id = target_source_document.id
  ) then
    raise exception 'Draft does not reference this source document';
  end if;

  update public.source_documents
  set business_event_id = target_draft.business_event_id,
      processing_status = 'linked',
      updated_at = timezone('utc', now())
  where organization_id = target_organization_id and id = target_source_document.id;

  update public.document_facts
  set review_status = 'linked', updated_by = auth.uid(),
      updated_at = timezone('utc', now())
  where organization_id = target_organization_id
    and source_document_id = target_source_document.id;

  insert into public.audit_events (
    organization_id, user_id, entity_type, entity_id, action, metadata
  ) values (
    target_organization_id, auth.uid(), 'source_document', target_source_document.id,
    'source_document_linked',
    jsonb_build_object(
      'documentId', target_document_id,
      'bookkeepingDraftId', target_draft_id,
      'businessEventId', target_draft.business_event_id
    )
  );
end;
$$;
