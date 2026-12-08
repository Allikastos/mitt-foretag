grant select on public.correction_links to authenticated;

create function public.save_manual_journal_reversal(
  target_organization_id uuid,
  target_original_id uuid,
  target_happened_on date,
  target_reason text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  original record;
  reversal_lines jsonb;
  reversal_draft_id uuid;
  reason text := trim(target_reason);
begin
  if not public.can_manage_org_data(target_organization_id) then
    raise exception 'Not authorized for organization';
  end if;

  if reason is null or char_length(reason) not between 1 and 400 then
    raise exception 'A correction reason is required';
  end if;

  select j.posted_on, j.journal_series, j.journal_number into original
  from public.journal_entries j
  join public.business_events e on e.organization_id = j.organization_id and e.id = j.business_event_id
  where j.organization_id = target_organization_id and j.id = target_original_id
    and e.event_type = 'manual_journal_entry' and not (e.facts ? 'reversesJournalEntryId');
  if not found or target_happened_on is null or target_happened_on < original.posted_on then
    raise exception 'Choose a manual original and a date on or after the original';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('journal-reversal:' || target_original_id::text, 0));
  select d.id into reversal_draft_id
  from public.business_events e
  join public.bookkeeping_drafts d on d.organization_id = e.organization_id and d.business_event_id = e.id
  where e.organization_id = target_organization_id and e.event_type = 'manual_journal_entry'
    and e.facts->>'reversesJournalEntryId' = target_original_id::text;
  if found then
    return reversal_draft_id;
  end if;

  if exists (
    select 1 from public.correction_links c
    where c.organization_id = target_organization_id
      and target_original_id in (c.original_journal_entry_id, c.correction_journal_entry_id)
  ) or exists (
    select 1 from public.journal_lines l
    where l.organization_id = target_organization_id and l.journal_entry_id = target_original_id
      and (l.vat_classification is distinct from 'none' or l.vat_code_id is not null)
  ) then
    raise exception 'Only an unreversed manual entry without VAT can be reversed';
  end if;

  select jsonb_agg(jsonb_build_object(
    'accountNumber', l.account_number,
    'side', case when l.debit_minor > 0 then 'credit' else 'debit' end,
    'amountMinor', greatest(l.debit_minor, l.credit_minor),
    'vatClassification', 'none',
    'description', l.description
  ) order by l.id) into reversal_lines
  from public.journal_lines l
  where l.organization_id = target_organization_id and l.journal_entry_id = target_original_id;

  reversal_draft_id := public.save_manual_bookkeeping_draft(
    target_organization_id, 'reversal-' || gen_random_uuid(), target_happened_on,
    format('Återföring av %s%s: %s', original.journal_series, original.journal_number, reason),
    reversal_lines
  );

  update public.business_events e
  set facts = e.facts || jsonb_build_object(
    'reversesJournalEntryId', target_original_id, 'reversalReason', reason
  )
  from public.bookkeeping_drafts d
  where e.organization_id = target_organization_id and d.organization_id = e.organization_id
    and d.business_event_id = e.id and d.id = reversal_draft_id;

  return reversal_draft_id;
end;
$$;

create function private.link_posted_journal_reversal()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  insert into public.correction_links (
    organization_id, original_journal_entry_id, correction_journal_entry_id, reason, created_by
  ) values (
    new.organization_id, (new.facts->>'reversesJournalEntryId')::uuid,
    new.posted_journal_entry_id, new.facts->>'reversalReason', auth.uid()
  );
  return new;
end;
$$;

create trigger link_posted_journal_reversal
after update of posted_journal_entry_id on public.business_events
for each row when (
  old.posted_journal_entry_id is null and new.posted_journal_entry_id is not null
  and new.event_type = 'manual_journal_entry' and new.facts ? 'reversesJournalEntryId'
)
execute function private.link_posted_journal_reversal();

create or replace function public.post_manual_bookkeeping_draft_direct(
  target_organization_id uuid,
  target_draft_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.bookkeeping_drafts d
    join public.business_events e on e.organization_id = d.organization_id and e.id = d.business_event_id
    where d.organization_id = target_organization_id and d.id = target_draft_id
      and e.facts ? 'reversesJournalEntryId' and public.is_org_member(d.organization_id)
  ) then
    raise exception 'Reversals must be reviewed before posting' using errcode = '42501';
  end if;
  return private.post_bookkeeping_draft(
    target_organization_id, target_draft_id, 'direct-post-' || gen_random_uuid(), 'A', true
  );
end;
$$;

revoke all on function private.link_posted_journal_reversal() from public, anon, authenticated;
revoke all on function public.save_manual_journal_reversal(uuid, uuid, date, text) from public, anon, authenticated;
grant execute on function public.save_manual_journal_reversal(uuid, uuid, date, text) to authenticated;
notify pgrst, 'reload schema';
