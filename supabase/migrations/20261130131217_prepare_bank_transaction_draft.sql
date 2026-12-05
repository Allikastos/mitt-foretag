create function private.save_manual_draft_with_document(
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

  if source_row.id is null then
    insert into public.source_documents (organization_id, document_id, created_by)
    values (target_organization_id, target_document_id, auth.uid())
    returning * into source_row;
  end if;

  update public.business_events
  set source_entity_type = 'source_document', source_entity_id = source_row.id
  where organization_id = target_organization_id and id = event_id;

  update public.source_documents
  set business_event_id = event_id, processing_status = 'linked', updated_at = now()
  where organization_id = target_organization_id and id = source_row.id;

  update public.document_facts
  set review_status = 'linked', updated_by = auth.uid(), updated_at = now()
  where organization_id = target_organization_id and source_document_id = source_row.id;

  update public.documents
  set retention_locked = true, updated_at = now()
  where organization_id = target_organization_id and id = target_document_id;

  insert into public.audit_events (organization_id, user_id, entity_type, entity_id, action, metadata)
  values (
    target_organization_id, auth.uid(), 'source_document', source_row.id, 'source_document_linked',
    jsonb_build_object('documentId', target_document_id, 'bookkeepingDraftId', draft_id, 'businessEventId', event_id)
  );
  return draft_id;
end;
$$;

revoke all on function private.save_manual_draft_with_document(uuid, text, date, text, jsonb, uuid)
from public, anon, authenticated;

create or replace function public.save_manual_eu_draft_with_document(
  target_organization_id uuid, target_client_request_key text, target_happened_on date,
  target_description text, target_lines jsonb, target_document_id uuid
)
returns uuid language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(target_lines @> '[{"vatClassification":"eu_service_25_base"}]'::jsonb, false) then
    raise exception 'A document can be selected for an EU service draft' using errcode = '22023';
  end if;
  return private.save_manual_draft_with_document(target_organization_id, target_client_request_key,
    target_happened_on, target_description, target_lines, target_document_id);
end;
$$;

create function public.save_bank_transaction_draft(
  target_organization_id uuid, target_bank_id uuid, target_happened_on date,
  target_description text, target_lines jsonb, target_document_id uuid
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  bank_row public.bank_transactions%rowtype;
  statement_row public.bank_reconciliation_statements%rowtype;
  draft_id uuid;
  request_key text := 'bank-draft-' || target_bank_id::text;
begin
  if not public.can_manage_org_data(target_organization_id) then
    raise exception 'Not authorized for organization' using errcode = '42501';
  end if;

  if not private.lock_open_draft_window(target_organization_id, target_happened_on) then
    raise exception 'No open fiscal year and period covers the event date';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('bank-reconciliation-1930:' || target_organization_id::text, 0));

  select * into bank_row from public.bank_transactions
  where organization_id = target_organization_id and id = target_bank_id and account_label = '1930';
  if not found or bank_row.booked_on is distinct from target_happened_on then
    raise exception 'Bank row is unavailable' using errcode = '42501';
  end if;
  select * into statement_row from public.bank_reconciliation_statements
  where organization_id = target_organization_id and id = bank_row.reconciliation_statement_id;
  if not found or bank_row.booked_on not between statement_row.starts_on and statement_row.ends_on
    or exists (select 1 from public.reconciliation_matches m where m.organization_id = target_organization_id
      and m.bank_transaction_id = target_bank_id and m.status = 'accepted') then
    raise exception 'Bank row is unavailable or already matched' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.journal_lines l
    join public.journal_entries j on j.organization_id = l.organization_id and j.id = l.journal_entry_id
    where l.organization_id = target_organization_id and l.account_number = '1930'
      and l.debit_minor - l.credit_minor = bank_row.amount_minor
      and j.posted_on between statement_row.starts_on and statement_row.ends_on
      and not exists (select 1 from public.reconciliation_matches m where m.organization_id = l.organization_id
        and m.journal_line_id = l.id and m.status = 'accepted')
      and not exists (select 1 from public.bank_reconciliation_reversal_pairs p
        where p.organization_id = l.organization_id and p.statement_id = statement_row.id
          and p.undone_at is null and l.id in (p.original_line_id, p.reversal_line_id))
  ) then
    raise exception 'Bank row already has a matching candidate';
  end if;

  if (select count(*) from jsonb_array_elements(target_lines) l where l->>'accountNumber' = '1930') <> 1
    or not (target_lines @> jsonb_build_array(jsonb_build_object(
      'accountNumber', '1930', 'vatClassification', 'none', 'amountMinor', abs(bank_row.amount_minor),
      'side', case when bank_row.amount_minor < 0 then 'credit' else 'debit' end
    ))) then
    raise exception 'Journal lines do not match the bank row';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(target_organization_id::text || ':' || request_key, 0));
  if exists (select 1 from public.business_events e
    where e.organization_id = target_organization_id and e.client_request_key = request_key
      and e.facts->>'bankTransactionId' is distinct from target_bank_id::text) then
    raise exception 'Manual draft request conflicts with a previous save' using errcode = '23505';
  end if;

  if target_document_id is null then
    if exists (select 1 from public.business_events where organization_id = target_organization_id
      and client_request_key = request_key and source_entity_type = 'source_document') then
      raise exception 'Manual draft request conflicts with a previous save' using errcode = '23505';
    end if;
    draft_id := public.save_manual_bookkeeping_draft(target_organization_id, request_key,
      target_happened_on, target_description, target_lines);
  else
    draft_id := private.save_manual_draft_with_document(target_organization_id, request_key,
      target_happened_on, target_description, target_lines, target_document_id);
  end if;

  update public.business_events e
  set facts = e.facts || jsonb_build_object('bankTransactionId', target_bank_id, 'bankStatementId', statement_row.id)
  from public.bookkeeping_drafts d
  where d.organization_id = target_organization_id and d.id = draft_id
    and e.organization_id = d.organization_id and e.id = d.business_event_id
    and not (e.facts ? 'bankTransactionId');
  return draft_id;
end;
$$;
revoke all on function public.save_bank_transaction_draft(uuid, uuid, date, text, jsonb, uuid)
from public, anon, authenticated;
grant execute on function public.save_bank_transaction_draft(uuid, uuid, date, text, jsonb, uuid)
to authenticated;

create function private.require_review_for_bank_draft()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.approved_by is null and exists (
    select 1 from public.business_events e where e.organization_id = new.organization_id
      and e.id = new.business_event_id and e.facts ? 'bankTransactionId'
  ) then
    raise exception 'Bank transaction drafts require review' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger require_review_for_bank_draft before insert on public.journal_entries
for each row execute function private.require_review_for_bank_draft();
