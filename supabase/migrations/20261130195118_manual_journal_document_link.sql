create function public.save_manual_journal_draft_with_document(
  target_organization_id uuid, target_client_request_key text, target_happened_on date,
  target_description text, target_lines jsonb, target_document_id uuid
)
returns uuid language plpgsql security definer set search_path = '' as $$
begin
  if target_document_id is null or exists (
    select 1 from jsonb_array_elements(target_lines) line
    where starts_with(line->>'vatClassification', 'eu_service_25_')
  ) then
    raise exception 'Select a document for a non-EU manual journal draft' using errcode = '22023';
  end if;

  return private.save_manual_draft_with_document(
    target_organization_id, target_client_request_key, target_happened_on,
    target_description, target_lines, target_document_id
  );
end;
$$;

revoke all on function public.save_manual_journal_draft_with_document(uuid, text, date, text, jsonb, uuid)
from public, anon, authenticated;
grant execute on function public.save_manual_journal_draft_with_document(uuid, text, date, text, jsonb, uuid)
to authenticated;
notify pgrst, 'reload schema';
