-- Serialize source claims across the document and manual journal workflows.
create function private.guard_bookkeeping_source_claim()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  linked_event uuid;
begin
  if new.source_entity_type is distinct from 'source_document' then
    return new;
  end if;

  select business_event_id into linked_event
  from public.source_documents
  where organization_id = new.organization_id and id = new.source_entity_id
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

revoke all on function private.guard_bookkeeping_source_claim() from public, anon, authenticated;

create trigger guard_bookkeeping_source_claim
before insert or update of source_entity_type, source_entity_id on public.business_events
for each row execute function private.guard_bookkeeping_source_claim();

create function public.save_manual_eu_draft_with_document(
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

  if not coalesce(target_lines @> '[{"vatClassification":"eu_service_25_base"}]'::jsonb, false) then
    raise exception 'A document can be selected for an EU service draft' using errcode = '22023';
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

revoke all on function public.save_manual_eu_draft_with_document(uuid, text, date, text, jsonb, uuid)
  from public, anon, authenticated;
grant execute on function public.save_manual_eu_draft_with_document(uuid, text, date, text, jsonb, uuid)
  to authenticated;
