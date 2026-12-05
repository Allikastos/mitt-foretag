-- The pilot grants no rights until a current owner explicitly enables them.
create table private.direct_bookkeeping_grants (
  membership_id uuid primary key references public.organization_members (id) on delete cascade
);

alter table private.direct_bookkeeping_grants enable row level security;
revoke all on private.direct_bookkeeping_grants from public, anon, authenticated;

-- Keep the owner role authoritative. Administrators may still manage non-owner memberships.
alter policy "Owners and admins can manage memberships" on public.organization_members
using (
  public.can_manage_org_settings(organization_id)
  and (role <> 'owner' or public.user_org_role(organization_id) = 'owner')
)
with check (
  public.can_manage_org_settings(organization_id)
  and (role <> 'owner' or public.user_org_role(organization_id) = 'owner')
);

create function private.clear_direct_bookkeeping_grant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from private.direct_bookkeeping_grants where membership_id = old.id;
  return new;
end;
$$;

revoke all on function private.clear_direct_bookkeeping_grant() from public, anon, authenticated;

create trigger clear_direct_bookkeeping_grant
after update of role, organization_id, user_id on public.organization_members
for each row when (
  old.role = 'owner' and (
    new.role <> 'owner' or new.organization_id <> old.organization_id or new.user_id <> old.user_id
  )
)
execute function private.clear_direct_bookkeeping_grant();

create function public.list_direct_bookkeeping_owners(target_organization_id uuid)
returns table (user_id uuid, display_name text, enabled boolean, is_current_user boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select member.user_id, coalesce(account.email, member.user_id::text),
         grant_row.membership_id is not null, member.user_id = auth.uid()
  from public.organization_members member
  join auth.users account on account.id = member.user_id
  left join private.direct_bookkeeping_grants grant_row on grant_row.membership_id = member.id
  where member.organization_id = target_organization_id and member.role = 'owner'
    and public.user_org_role(target_organization_id) = 'owner'
    and exists (
      select 1 from public.company_accounting_settings
      where organization_id = target_organization_id and company_form = 'sole_trader'
        and accounting_enabled and accounting_method = 'cash_basis' and reporting_currency = 'SEK'
    )
  order by 2, 1
$$;

create function public.set_direct_bookkeeping_grant(
  target_organization_id uuid,
  target_user_id uuid,
  target_enabled boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_membership public.organization_members%rowtype;
  actor_is_owner boolean := false;
  target_membership_id uuid;
begin
  if auth.uid() is null or target_enabled is null
     or public.user_org_role(target_organization_id) is distinct from 'owner' then
    raise exception 'Only a current owner can manage direct bookkeeping' using errcode = '42501';
  end if;

  -- Lock both memberships in a stable order, including when two owners edit each other.
  for owner_membership in
    select *
    from public.organization_members
    where organization_id = target_organization_id and role = 'owner'
      and user_id in (auth.uid(), target_user_id)
    order by id
    for no key update
  loop
    actor_is_owner := actor_is_owner or owner_membership.user_id = auth.uid();
    if owner_membership.user_id = target_user_id then
      target_membership_id := owner_membership.id;
    end if;
  end loop;

  if not actor_is_owner or target_membership_id is null then
    raise exception 'Both users must be current owners of this company' using errcode = '42501';
  end if;

  if target_enabled then
    perform 1 from public.company_accounting_settings
    where organization_id = target_organization_id and company_form = 'sole_trader'
      and accounting_enabled and accounting_method = 'cash_basis' and reporting_currency = 'SEK'
    for share;
    if not found then
      raise exception 'Accounting configuration is not supported or enabled';
    end if;

    insert into private.direct_bookkeeping_grants (membership_id)
    values (target_membership_id)
    on conflict do nothing;
  else
    delete from private.direct_bookkeeping_grants where membership_id = target_membership_id;
  end if;

  if found then
    insert into public.audit_events (organization_id, user_id, entity_type, entity_id, action, metadata)
    values (
      target_organization_id, auth.uid(), 'organization_member', target_membership_id,
      case when target_enabled then 'direct_bookkeeping_granted' else 'direct_bookkeeping_revoked' end,
      jsonb_build_object('targetUserId', target_user_id)
    );
  end if;
end;
$$;

create function private.post_bookkeeping_draft(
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

revoke all on function private.post_bookkeeping_draft(uuid, uuid, text, text, boolean) from public, anon, authenticated;

create or replace function public.post_bookkeeping_draft(
  target_organization_id uuid,
  target_draft_id uuid,
  target_idempotency_key text,
  target_journal_series text default 'A'
)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select private.post_bookkeeping_draft(
    target_organization_id, target_draft_id, target_idempotency_key, target_journal_series, false
  )
$$;

create function public.post_manual_bookkeeping_draft_direct(
  target_organization_id uuid,
  target_draft_id uuid
)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select private.post_bookkeeping_draft(
    target_organization_id, target_draft_id, 'direct-post-' || gen_random_uuid(), 'A', true
  )
$$;

revoke all on function public.list_direct_bookkeeping_owners(uuid) from public, anon, authenticated;
revoke all on function public.set_direct_bookkeeping_grant(uuid, uuid, boolean) from public, anon, authenticated;
revoke all on function public.post_manual_bookkeeping_draft_direct(uuid, uuid) from public, anon, authenticated;
grant execute on function public.list_direct_bookkeeping_owners(uuid) to authenticated;
grant execute on function public.set_direct_bookkeeping_grant(uuid, uuid, boolean) to authenticated;
grant execute on function public.post_manual_bookkeeping_draft_direct(uuid, uuid) to authenticated;
