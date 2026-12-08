alter table public.business_events drop constraint business_events_event_type_check;
alter table public.business_events add constraint business_events_event_type_check check (
  event_type in (
    'paid_domestic_service_sale_25_vat', 'paid_domestic_service_sale_no_vat',
    'paid_domestic_purchase_25_vat', 'purchase_without_deductible_vat',
    'owner_deposit', 'owner_withdrawal', 'transfer_between_own_accounts',
    'manual_journal_entry', 'opening_balance', 'correction_entry',
    'ab_supplier_invoice', 'ab_supplier_payment', 'ab_customer_invoice', 'ab_customer_payment'
  )
);

create unique index business_events_one_ab_customer_voucher_per_type
  on public.business_events (organization_id, source_entity_id, event_type)
  where event_type in ('ab_customer_invoice', 'ab_customer_payment');

create function private.is_ab_accrual_company(target_org uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.company_accounting_settings
    where organization_id = target_org and company_form = 'limited_company' and accounting_method = 'accrual'
  );
$$;

-- Ordinary invoice updates cannot set, clear or rewrite booked payment status.
-- The posting function updates the invoice in the same transaction, after
-- recording the payment event and its immutable journal entry.
create function private.guard_ab_customer_invoice()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op <> 'INSERT' and private.is_ab_accrual_company(old.organization_id) and old.locked_at is not null then
    if tg_op = 'DELETE' then
      raise exception 'Finalized AB invoice cannot be deleted' using errcode = '42501';
    end if;
    if row(new.id, new.organization_id, new.customer_id, new.invoice_number, new.issue_date, new.currency,
      new.subtotal, new.vat_total, new.total, new.finalized_at, new.locked_at, new.pdf_document_id, new.pdf_status)
      is distinct from row(old.id, old.organization_id, old.customer_id, old.invoice_number, old.issue_date, old.currency,
      old.subtotal, old.vat_total, old.total, old.finalized_at, old.locked_at, old.pdf_document_id, old.pdf_status) then
      raise exception 'Finalized AB invoice accounting fields cannot change' using errcode = '42501';
    end if;
    if new.status = 'draft' or (new.status is distinct from old.status and new.status = 'cancelled' and exists (
      select 1 from public.business_events
      where organization_id = old.organization_id and source_entity_id = old.id and event_type = 'ab_customer_invoice'
    )) then
      raise exception 'This AB invoice cannot return to draft or be cancelled' using errcode = '42501';
    end if;
  end if;

  if tg_op = 'DELETE' then return old; end if;
  if not private.is_ab_accrual_company(new.organization_id) then return new; end if;
  if tg_op = 'UPDATE' and row(new.status, new.paid_at) is not distinct from row(old.status, old.paid_at) then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status = 'paid' then
    raise exception 'Paid AB invoice status is immutable' using errcode = '42501';
  end if;
  if (new.status = 'paid' or new.paid_at is not null) and not exists (
    select 1 from public.business_events
    where organization_id = new.organization_id and source_entity_id = new.id
      and event_type = 'ab_customer_payment' and status = 'posted' and posted_journal_entry_id is not null
      and new.status = 'paid' and new.paid_at = (happened_on::timestamp at time zone 'UTC')
  ) then
    raise exception 'AB invoice payment must be posted in accounting' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger guard_ab_customer_invoice
before insert or update or delete on public.invoices
for each row execute function private.guard_ab_customer_invoice();

create function private.guard_ab_finalized_invoice_lines()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  invoice_locked_at timestamptz;
begin
  -- Parent lock serializes line edits against finalization.
  if tg_op <> 'INSERT' then
    select locked_at into invoice_locked_at from public.invoices
    where id = old.invoice_id and organization_id = old.organization_id
      and private.is_ab_accrual_company(organization_id) for update;
    if invoice_locked_at is not null then
      raise exception 'Finalized AB invoice lines cannot change' using errcode = '42501';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  if tg_op = 'INSERT' or row(old.organization_id, old.invoice_id) is distinct from row(new.organization_id, new.invoice_id) then
    select locked_at into invoice_locked_at from public.invoices
    where id = new.invoice_id and organization_id = new.organization_id
      and private.is_ab_accrual_company(organization_id) for update;
    if invoice_locked_at is not null then
      raise exception 'Finalized AB invoice lines cannot change' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger guard_ab_finalized_invoice_lines
before insert or update or delete on public.invoice_lines
for each row execute function private.guard_ab_finalized_invoice_lines();

create function private.lock_ab_customer_invoice(target_org uuid, target_invoice uuid)
returns void language plpgsql set search_path = '' as $$
begin
  if not public.can_access_invoice(target_org, target_invoice) then
    raise exception 'Customer invoice is unavailable' using errcode = '42501';
  end if;
  perform 1 from public.invoices where organization_id = target_org and id = target_invoice
    and locked_at is not null and finalized_at is not null and pdf_status = 'ready'
    and status in ('sent', 'overdue') and currency = 'SEK'
  for update;
  if not found then
    raise exception 'Finalized unpaid customer invoice is required' using errcode = '22023';
  end if;
end;
$$;

revoke all on function private.is_ab_accrual_company(uuid), private.guard_ab_customer_invoice(),
  private.guard_ab_finalized_invoice_lines(), private.lock_ab_customer_invoice(uuid, uuid)
from public, anon, authenticated, service_role;

create or replace function private.require_ab_supplier_accounts(target_org uuid, target_lines jsonb)
returns void language plpgsql set search_path = '' as $$
begin
  if exists (
    select 1 from jsonb_array_elements(target_lines) line
    where not exists (
      select 1 from public.accounting_accounts a
      where a.organization_id = target_org and a.account_number = line->>'accountNumber' and a.is_active
        and a.kind = case
          when line->>'vatClassification' = 'domestic_purchase_25_base' then 'expense'
          else case a.account_number
          when '1930' then 'asset' when '2641' then 'asset' when '1510' then 'asset'
          when '2440' then 'liability' when '2611' then 'liability' when '3041' then 'income'
          else 'expense'
          end
        end
    )
  ) then
    raise exception 'An active supplier accounting account is required' using errcode = '22023';
  end if;
end;
$$;

create function private.save_ab_trade_draft(
  target_org uuid, target_date date, target_type text, target_key text, target_hash text,
  target_description text, target_gross bigint, target_facts jsonb, target_lines jsonb,
  target_document uuid default null, target_invoice uuid default null
)
returns uuid language plpgsql set search_path = '' as $$
declare
  prior record;
  customer_event boolean := target_type in ('ab_customer_invoice', 'ab_customer_payment');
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
    if customer_event then
      raise exception 'Customer invoice or payment already exists with different details' using errcode = '23505';
    end if;
    raise exception 'Supplier invoice or payment already exists with different details' using errcode = '23505';
  end if;

  if not private.lock_open_draft_window(target_org, target_date) then
    raise exception 'No open fiscal year and period covers the event date' using errcode = '22023';
  end if;
  perform private.require_ab_supplier_accounting(target_org);
  if customer_event then
    perform private.lock_ab_customer_invoice(target_org, target_invoice);
  end if;
  perform private.require_ab_supplier_accounts(target_org, target_lines);

  insert into public.business_events (
    id, organization_id, event_type, status, happened_on, amount_minor, currency, facts,
    source_entity_type, source_entity_id, created_by, client_request_key, request_hash
  ) values (
    event_id, target_org, target_type, 'needs_review', target_date, target_gross, 'SEK', target_facts,
    case when customer_event then 'customer_invoice'
      when target_invoice is not null then 'supplier_invoice_event' end, target_invoice,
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
    jsonb_strip_nulls(jsonb_build_object('businessEventId', event_id, case when customer_event then 'invoiceId' else 'invoiceEventId' end, target_invoice))
  );
  return draft_id;
end;
$$;
revoke all on function private.save_ab_trade_draft(uuid, date, text, text, text, text, bigint, jsonb, jsonb, uuid, uuid)
from public, anon, authenticated, service_role;

create or replace function private.save_ab_supplier_draft(
  target_org uuid, target_date date, target_type text, target_key text, target_hash text,
  target_description text, target_gross bigint, target_facts jsonb, target_lines jsonb,
  target_document uuid default null, target_invoice uuid default null
)
returns uuid language sql set search_path = '' as $$
  select private.save_ab_trade_draft(target_org, target_date, target_type, target_key, target_hash,
    target_description, target_gross, target_facts, target_lines, target_document, target_invoice);
$$;

create function public.save_ab_customer_invoice_draft(target_organization_id uuid, target_invoice_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  invoice public.invoices%rowtype;
  description text;
  net numeric;
  vat numeric;
  gross numeric;
begin
  if not public.can_manage_org_data(target_organization_id)
    or not public.can_access_invoice(target_organization_id, target_invoice_id) then
    raise exception 'Customer invoice is unavailable' using errcode = '42501';
  end if;

  select * into invoice from public.invoices
  where organization_id = target_organization_id and id = target_invoice_id
    and locked_at is not null and finalized_at is not null and pdf_status = 'ready'
    and invoice_number is not null and pdf_document_id is not null and customer_id is not null and currency = 'SEK';
  if not found then
    raise exception 'Finalized SEK customer invoice with PDF is required' using errcode = '22023';
  end if;

  select round(sum(line_subtotal) * 100), round(sum(line_vat) * 100), round(sum(line_total) * 100)
  into net, vat, gross from public.invoice_lines
  where organization_id = target_organization_id and invoice_id = target_invoice_id;
  if net is null or net <= 0 or vat <= 0 or gross > 999999999999999 or gross <> net + vat
     or vat <> round(net / 4) or gross <> round(invoice.total * 100)
     or net <> round(invoice.subtotal * 100) or vat <> round(invoice.vat_total * 100)
     or exists (
       select 1 from public.invoice_lines where organization_id = target_organization_id
         and invoice_id = target_invoice_id and (vat_rate <> 25 or line_subtotal <= 0)
     ) then
    raise exception 'Customer invoice must have positive lines with 25 percent VAT' using errcode = '22023';
  end if;

  description := 'Kundfaktura · ' || invoice.invoice_number;
  return private.save_ab_trade_draft(target_organization_id, invoice.issue_date, 'ab_customer_invoice',
    'ab-customer-invoice:' || invoice.id::text, md5(jsonb_build_array(invoice.issue_date, gross, net, vat)::text),
    description, gross::bigint, jsonb_build_object('description', description, 'invoiceNumber', invoice.invoice_number),
    jsonb_build_array(
      jsonb_build_object('accountNumber', '1510', 'side', 'debit', 'amountMinor', gross::bigint, 'vatClassification', 'none'),
      jsonb_build_object('accountNumber', '3041', 'side', 'credit', 'amountMinor', net::bigint, 'vatClassification', 'domestic_sales_25_base'),
      jsonb_build_object('accountNumber', '2611', 'side', 'credit', 'amountMinor', vat::bigint, 'vatClassification', 'domestic_sales_25_vat')
    ), null, invoice.id
  );
end;
$$;

create function public.save_ab_customer_payment_draft(target_organization_id uuid, target_invoice_id uuid, target_happened_on date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  invoice_event public.business_events%rowtype;
  description text;
begin
  if not public.can_manage_org_data(target_organization_id)
    or not public.can_access_invoice(target_organization_id, target_invoice_id) then
    raise exception 'Customer invoice is unavailable' using errcode = '42501';
  end if;
  select * into invoice_event from public.business_events
  where organization_id = target_organization_id and source_entity_id = target_invoice_id
    and event_type = 'ab_customer_invoice' and status = 'posted' and posted_journal_entry_id is not null;
  if not found then
    raise exception 'Posted customer invoice is required' using errcode = '22023';
  end if;
  if target_happened_on is null or not isfinite(target_happened_on) or target_happened_on <= invoice_event.happened_on then
    raise exception 'Payment must be dated after the invoice date' using errcode = '22023';
  end if;

  description := 'Inbetalning · ' || (invoice_event.facts->>'invoiceNumber');
  return private.save_ab_trade_draft(target_organization_id, target_happened_on, 'ab_customer_payment',
    'ab-customer-payment:' || target_invoice_id::text, md5(target_happened_on::text),
    description, invoice_event.amount_minor, jsonb_build_object('description', description),
    jsonb_build_array(
      jsonb_build_object('accountNumber', '1930', 'side', 'debit', 'amountMinor', invoice_event.amount_minor, 'vatClassification', 'none'),
      jsonb_build_object('accountNumber', '1510', 'side', 'credit', 'amountMinor', invoice_event.amount_minor, 'vatClassification', 'none')
    ), null, target_invoice_id
  );
end;
$$;

revoke all on function public.save_ab_customer_invoice_draft(uuid, uuid),
  public.save_ab_customer_payment_draft(uuid, uuid, date) from public, anon, authenticated, service_role;
grant execute on function public.save_ab_customer_invoice_draft(uuid, uuid),
  public.save_ab_customer_payment_draft(uuid, uuid, date) to authenticated;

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
                or (e.event_type in ('ab_supplier_invoice', 'ab_supplier_payment', 'ab_customer_invoice', 'ab_customer_payment')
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

  if target_event.event_type in ('ab_supplier_invoice', 'ab_supplier_payment', 'ab_customer_invoice', 'ab_customer_payment') then
    perform private.require_ab_supplier_accounting(target_organization_id);
    if target_event.event_type in ('ab_customer_invoice', 'ab_customer_payment') then
      perform private.lock_ab_customer_invoice(target_organization_id, target_event.source_entity_id);
    end if;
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

  if target_event.event_type = 'ab_customer_payment' then
    update public.invoices
    set status = 'paid', paid_at = (target_event.happened_on::timestamp at time zone 'UTC')
    where organization_id = target_organization_id and id = target_event.source_entity_id;
    if not found then raise exception 'Customer invoice is unavailable' using errcode = '42501'; end if;
  end if;

  if target_event.event_type in ('ab_supplier_invoice', 'ab_supplier_payment', 'ab_customer_invoice', 'ab_customer_payment') then
    insert into public.audit_events (organization_id, user_id, entity_type, entity_id, action, metadata)
    values (
      target_organization_id, auth.uid(), 'journal_entry', journal_entry_id, target_event.event_type || '_posted',
      jsonb_strip_nulls(jsonb_build_object(
        'draftId', target_draft.id, 'businessEventId', target_event.id,
        'invoiceId', case when target_event.event_type in ('ab_customer_invoice', 'ab_customer_payment')
          then target_event.source_entity_id end,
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
