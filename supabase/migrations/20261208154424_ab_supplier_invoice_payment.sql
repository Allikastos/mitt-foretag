alter table public.business_events drop constraint business_events_event_type_check;
alter table public.business_events add constraint business_events_event_type_check check (
  event_type in (
    'paid_domestic_service_sale_25_vat', 'paid_domestic_service_sale_no_vat',
    'paid_domestic_purchase_25_vat', 'purchase_without_deductible_vat',
    'owner_deposit', 'owner_withdrawal', 'transfer_between_own_accounts',
    'manual_journal_entry', 'opening_balance', 'correction_entry',
    'ab_supplier_invoice', 'ab_supplier_payment'
  )
);

-- The typed source ID points to the invoice business event for a full payment.
create unique index business_events_one_ab_supplier_payment
  on public.business_events (organization_id, source_entity_id)
  where event_type = 'ab_supplier_payment';

create function private.require_ab_supplier_accounting(target_org uuid)
returns void language plpgsql set search_path = '' as $$
begin
  perform 1 from public.company_accounting_settings
  where organization_id = target_org and accounting_enabled and vat_registered
    and company_form = 'limited_company' and accounting_method = 'accrual' and reporting_currency = 'SEK'
  for share;
  if not found then
    raise exception 'AB supplier accounting is not enabled' using errcode = '42501';
  end if;
  perform 1 from public.accounting_pilot_approvals
  where organization_id = target_org and ab_accrual_approved
  for share;
  if not found then
    raise exception 'AB accrual pilot approval is required' using errcode = '42501';
  end if;
end;
$$;

create function private.require_ab_supplier_accounts(target_org uuid, target_lines jsonb)
returns void language plpgsql set search_path = '' as $$
begin
  if exists (
    select 1 from jsonb_array_elements(target_lines) line
    where not exists (
      select 1 from public.accounting_accounts a
      where a.organization_id = target_org and a.account_number = line->>'accountNumber' and a.is_active
        and a.kind = case a.account_number
          when '1930' then 'asset' when '2641' then 'asset' when '2440' then 'liability'
          else 'expense'
        end
    )
  ) then
    raise exception 'An active supplier accounting account is required' using errcode = '22023';
  end if;
end;
$$;

-- Reuse the same source claim, retention lock and audit trail for manual
-- journals and supplier invoices. Call with the document locked.
create function private.attach_bookkeeping_document(
  target_org uuid, target_document uuid, target_draft uuid, target_event uuid
)
returns void language plpgsql set search_path = '' as $$
declare
  source_id uuid;
begin
  perform private.require_bookkeeping_document_access(target_org, target_document);
  insert into public.source_documents (organization_id, document_id, created_by)
  values (target_org, target_document, auth.uid())
  on conflict (organization_id, document_id) do nothing;

  select id into source_id from public.source_documents
  where organization_id = target_org and document_id = target_document
  for no key update;

  -- The existing claim trigger checks whether the document is already linked.
  update public.business_events set source_entity_type = 'source_document', source_entity_id = source_id
  where organization_id = target_org and id = target_event;

  update public.source_documents
  set business_event_id = target_event, processing_status = 'linked', updated_at = now()
  where organization_id = target_org and id = source_id;

  update public.document_facts
  set review_status = 'linked', updated_by = auth.uid(), updated_at = now()
  where organization_id = target_org and source_document_id = source_id;

  update public.documents set retention_locked = true, updated_at = now()
  where organization_id = target_org and id = target_document;

  insert into public.audit_events (organization_id, user_id, entity_type, entity_id, action, metadata)
  values (
    target_org, auth.uid(), 'source_document', source_id, 'source_document_linked',
    jsonb_build_object('documentId', target_document, 'bookkeepingDraftId', target_draft, 'businessEventId', target_event)
  );
end;
$$;

revoke all on function private.require_ab_supplier_accounting(uuid),
  private.require_ab_supplier_accounts(uuid, jsonb),
  private.attach_bookkeeping_document(uuid, uuid, uuid, uuid)
from public, anon, authenticated, service_role;

create or replace function private.save_manual_draft_with_document(
  target_organization_id uuid,
  target_client_request_key text,
  target_happened_on date,
  target_description text,
  target_lines jsonb,
  target_document_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  source_row public.source_documents%rowtype;
  draft_id uuid;
  event_id uuid;
  existing_event_id uuid;
begin
  if not public.can_manage_org_data(target_organization_id) then
    raise exception 'Not authorized for organization' using errcode = '42501';
  end if;

  -- Use the same locks as manual draft saving and document facts.
  perform pg_advisory_xact_lock(hashtextextended(
    target_organization_id::text || ':' || trim(target_client_request_key), 0
  ));
  perform pg_advisory_xact_lock(hashtextextended(
    target_organization_id::text || ':' || target_document_id::text, 0
  ));

  perform 1 from public.documents
  where organization_id = target_organization_id and id = target_document_id
    and (customer_id is null or public.can_access_customer(target_organization_id, customer_id))
  for update;
  if not found then
    raise exception 'Source document is unavailable' using errcode = '42501';
  end if;

  select id into existing_event_id from public.business_events
  where organization_id = target_organization_id
    and client_request_key = trim(target_client_request_key);

  select * into source_row from public.source_documents
  where organization_id = target_organization_id and document_id = target_document_id
  for no key update;

  if existing_event_id is not null and source_row.business_event_id is distinct from existing_event_id then
    raise exception 'Manual draft request conflicts with a previous save' using errcode = '23505';
  end if;
  if source_row.business_event_id is not null and existing_event_id is null then
    raise exception 'Source document is already linked' using errcode = '23505';
  end if;

  draft_id := public.save_manual_bookkeeping_draft(
    target_organization_id, target_client_request_key, target_happened_on, target_description, target_lines
  );
  if existing_event_id is not null then
    return draft_id;
  end if;

  select business_event_id into event_id from public.bookkeeping_drafts
  where organization_id = target_organization_id and id = draft_id;

  perform private.attach_bookkeeping_document(target_organization_id, target_document_id, draft_id, event_id);
  return draft_id;
end;
$$;


create function private.save_ab_supplier_draft(
  target_org uuid, target_date date, target_type text, target_key text, target_hash text,
  target_description text, target_gross bigint, target_facts jsonb, target_lines jsonb,
  target_document uuid default null, target_invoice uuid default null
)
returns uuid language plpgsql set search_path = '' as $$
declare
  prior record;
  event_id uuid := gen_random_uuid();
  draft_id uuid := gen_random_uuid();
begin
  perform pg_advisory_xact_lock(hashtextextended(target_org::text || ':' || target_key, 0));

  if target_document is not null then
    perform private.require_bookkeeping_document_access(target_org, target_document);
  end if;

  select e.event_type, e.request_hash, d.id into prior
  from public.business_events e
  join public.bookkeeping_drafts d on d.organization_id = e.organization_id and d.business_event_id = e.id
  where e.organization_id = target_org and e.client_request_key = target_key;
  if found then
    if prior.event_type = target_type and prior.request_hash = target_hash then
      return prior.id;
    end if;
    raise exception 'Supplier invoice or payment already exists with different details' using errcode = '23505';
  end if;

  if not private.lock_open_draft_window(target_org, target_date) then
    raise exception 'No open fiscal year and period covers the event date' using errcode = '22023';
  end if;
  perform private.require_ab_supplier_accounting(target_org);
  perform private.require_ab_supplier_accounts(target_org, target_lines);

  insert into public.business_events (
    id, organization_id, event_type, status, happened_on, amount_minor, currency, facts,
    source_entity_type, source_entity_id, created_by, client_request_key, request_hash
  ) values (
    event_id, target_org, target_type, 'needs_review', target_date, target_gross, 'SEK', target_facts,
    case when target_invoice is not null then 'supplier_invoice_event' end, target_invoice,
    auth.uid(), target_key, target_hash
  );

  insert into public.bookkeeping_drafts (
    id, organization_id, business_event_id, status, posting_rule_id,
    posting_rule_version, explanation, lines_json, created_by
  ) values (
    draft_id, target_org, event_id, 'needs_review', target_type,
    1, target_description, target_lines, auth.uid()
  );

  if target_document is not null then
    perform private.attach_bookkeeping_document(target_org, target_document, draft_id, event_id);
  end if;

  insert into public.audit_events (organization_id, user_id, entity_type, entity_id, action, metadata)
  values (
    target_org, auth.uid(), 'bookkeeping_draft', draft_id, target_type || '_draft_created',
    jsonb_strip_nulls(jsonb_build_object('businessEventId', event_id, 'invoiceEventId', target_invoice))
  );
  return draft_id;
end;
$$;

revoke all on function private.save_ab_supplier_draft(uuid, date, text, text, text, text, bigint, jsonb, jsonb, uuid, uuid)
from public, anon, authenticated, service_role;

create function public.save_ab_supplier_invoice_draft(
  target_organization_id uuid, target_happened_on date, target_document_id uuid,
  target_supplier text, target_invoice_number text, target_gross_minor bigint,
  target_vat_minor bigint, target_expense_account text
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  supplier text := trim(target_supplier);
  invoice_number text := trim(target_invoice_number);
  description text;
  entry_lines jsonb;
begin
  if not public.can_manage_org_data(target_organization_id) then
    raise exception 'Not authorized for organization' using errcode = '42501';
  end if;
  if target_happened_on is null or not isfinite(target_happened_on)
      or target_document_id is null or coalesce(char_length(supplier), 0) not between 1 and 160
      or coalesce(char_length(invoice_number), 0) not between 1 and 100
      or coalesce(target_gross_minor, 0) not between 1 and 999999999999999
      or coalesce(target_vat_minor, 0) <= 0 or target_vat_minor >= target_gross_minor
      or target_vat_minor <> round((target_gross_minor - target_vat_minor)::numeric / 4)
      or coalesce(target_expense_account, '') !~ '^[4-8][0-9]{3}$' then
    raise exception 'Invalid domestic SEK supplier invoice with 25 percent VAT' using errcode = '22023';
  end if;

  description := 'Leverantörsfaktura · ' || supplier || ' · ' || invoice_number;
  entry_lines := jsonb_build_array(
    jsonb_build_object('accountNumber', target_expense_account, 'side', 'debit',
      'amountMinor', target_gross_minor - target_vat_minor, 'vatClassification', 'domestic_purchase_25_base'),
    jsonb_build_object('accountNumber', '2641', 'side', 'debit',
      'amountMinor', target_vat_minor, 'vatClassification', 'domestic_purchase_25_vat'),
    jsonb_build_object('accountNumber', '2440', 'side', 'credit',
      'amountMinor', target_gross_minor, 'vatClassification', 'none')
  );
  return private.save_ab_supplier_draft(
    target_organization_id, target_happened_on, 'ab_supplier_invoice',
    'ab-supplier-invoice:' || md5(jsonb_build_array(lower(supplier), lower(invoice_number))::text),
    md5(jsonb_build_array(target_happened_on, target_document_id, entry_lines)::text),
    description, target_gross_minor,
    jsonb_build_object('description', description, 'supplier', supplier, 'invoiceNumber', invoice_number),
    entry_lines, target_document_id
  );
end;
$$;

create function public.save_ab_supplier_payment_draft(
  target_organization_id uuid, target_invoice_event_id uuid, target_happened_on date
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  invoice public.business_events%rowtype;
  description text;
begin
  if not public.can_manage_org_data(target_organization_id) then
    raise exception 'Not authorized for organization' using errcode = '42501';
  end if;

  select * into invoice from public.business_events
  where organization_id = target_organization_id and id = target_invoice_event_id
    and event_type = 'ab_supplier_invoice' and status = 'posted' and posted_journal_entry_id is not null;
  if not found then
    raise exception 'Posted supplier invoice is unavailable' using errcode = '42501';
  end if;

  if target_happened_on is null or not isfinite(target_happened_on) or target_happened_on <= invoice.happened_on then
    raise exception 'Payment must be dated after the invoice date' using errcode = '22023';
  end if;

  description := 'Betalning · ' || (invoice.facts->>'supplier') || ' · ' || (invoice.facts->>'invoiceNumber');
  return private.save_ab_supplier_draft(
    target_organization_id, target_happened_on, 'ab_supplier_payment',
    'ab-supplier-payment:' || invoice.id::text, md5(target_happened_on::text),
    description, invoice.amount_minor, jsonb_build_object('description', description),
    jsonb_build_array(
      jsonb_build_object('accountNumber', '2440', 'side', 'debit', 'amountMinor', invoice.amount_minor, 'vatClassification', 'none'),
      jsonb_build_object('accountNumber', '1930', 'side', 'credit', 'amountMinor', invoice.amount_minor, 'vatClassification', 'none')
    ), null, invoice.id
  );
end;
$$;

revoke all on function public.save_ab_supplier_invoice_draft(uuid, date, uuid, text, text, bigint, bigint, text),
  public.save_ab_supplier_payment_draft(uuid, uuid, date) from public, anon, authenticated, service_role;
grant execute on function public.save_ab_supplier_invoice_draft(uuid, date, uuid, text, text, bigint, bigint, text),
  public.save_ab_supplier_payment_draft(uuid, uuid, date) to authenticated;

-- Extend the existing reviewed posting path to the two supplier events.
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
              and (
                (e.event_type = 'opening_balance' and d.posting_rule_id = 'ab_opening_balance')
                or (e.event_type in ('ab_supplier_invoice', 'ab_supplier_payment')
                  and d.posting_rule_id = e.event_type)
              )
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

  if target_event.event_type in ('ab_supplier_invoice', 'ab_supplier_payment') then
    perform private.require_ab_supplier_accounting(target_organization_id);
    perform private.require_ab_supplier_accounts(target_organization_id, target_draft.lines_json);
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

  if target_event.event_type in ('ab_supplier_invoice', 'ab_supplier_payment') then
    insert into public.audit_events (organization_id, user_id, entity_type, entity_id, action, metadata)
    values (
      target_organization_id, auth.uid(), 'journal_entry', journal_entry_id, target_event.event_type || '_posted',
      jsonb_strip_nulls(jsonb_build_object(
        'draftId', target_draft.id, 'businessEventId', target_event.id,
        'invoiceEventId', case when target_event.event_type = 'ab_supplier_payment' then target_event.source_entity_id end
      ))
    );
  end if;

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

notify pgrst, 'reload schema';
