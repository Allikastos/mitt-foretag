create table public.bank_reconciliation_reversal_pairs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  statement_id uuid not null,
  original_line_id uuid not null,
  reversal_line_id uuid not null,
  confirmed_by uuid references auth.users(id) on delete set null,
  confirmed_at timestamptz not null default now(),
  undone_by uuid references auth.users(id) on delete set null,
  undone_at timestamptz,
  foreign key (organization_id, statement_id)
    references public.bank_reconciliation_statements (organization_id, id) on delete cascade,
  foreign key (organization_id, original_line_id)
    references public.journal_lines (organization_id, id) on delete restrict,
  foreign key (organization_id, reversal_line_id)
    references public.journal_lines (organization_id, id) on delete restrict,
  check (original_line_id <> reversal_line_id)
);

create index bank_reconciliation_active_reversal_pairs
  on public.bank_reconciliation_reversal_pairs (organization_id, statement_id)
  where undone_at is null;

alter table public.bank_reconciliation_reversal_pairs enable row level security;
create policy "Members can read bank reversal pairs" on public.bank_reconciliation_reversal_pairs
  for select to authenticated using (public.is_org_member(organization_id));
revoke all on public.bank_reconciliation_reversal_pairs from public, anon, authenticated;
grant select on public.bank_reconciliation_reversal_pairs to authenticated;

-- Bank matches and reversal pairs use the same company lock.
create function private.reject_bank_match_for_reversal_pair()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'accepted' and new.journal_line_id is not null then
    perform pg_advisory_xact_lock(hashtextextended('bank-reconciliation-1930:' || new.organization_id::text, 0));
    if exists (
      select 1 from public.bank_reconciliation_reversal_pairs p
      where p.organization_id = new.organization_id and p.undone_at is null
        and new.journal_line_id in (p.original_line_id, p.reversal_line_id)
    ) then
      raise exception 'Undo the reversal pair before matching its journal line to the bank';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.reject_bank_match_for_reversal_pair() from public, anon, authenticated;

create trigger reject_bank_match_for_reversal_pair
before insert or update of status, journal_line_id, organization_id on public.reconciliation_matches
for each row execute function private.reject_bank_match_for_reversal_pair();

create function public.save_bank_reconciliation_reversal_pair(
  target_organization_id uuid,
  target_statement_id uuid,
  target_original_line_id uuid default null,
  target_reversal_line_id uuid default null,
  target_undo_pair_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  statement_row public.bank_reconciliation_statements%rowtype;
begin
  if not public.can_manage_org_data(target_organization_id) then
    raise exception 'Statement is unavailable' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('bank-reconciliation-1930:' || target_organization_id::text, 0));

  select * into statement_row from public.bank_reconciliation_statements
  where organization_id = target_organization_id and id = target_statement_id;
  if not found then raise exception 'Statement is unavailable' using errcode = '42501'; end if;

  if target_undo_pair_id is not null then
    update public.bank_reconciliation_reversal_pairs set undone_at = now(), undone_by = auth.uid()
    where organization_id = target_organization_id and statement_id = statement_row.id
      and id = target_undo_pair_id and undone_at is null;
    return statement_row.id;
  end if;

  if not exists (
    select 1 from public.correction_links c
    join public.journal_entries j on j.organization_id = c.organization_id and j.id = c.original_journal_entry_id
    join public.journal_entries r on r.organization_id = c.organization_id and r.id = c.correction_journal_entry_id
    join public.journal_lines a on a.organization_id = j.organization_id and a.journal_entry_id = j.id
    join public.journal_lines b on b.organization_id = r.organization_id and b.journal_entry_id = r.id
    where c.organization_id = target_organization_id
      and a.id = target_original_line_id and b.id = target_reversal_line_id
      and a.account_number = '1930' and b.account_number = '1930'
      and a.debit_minor = b.credit_minor and a.credit_minor = b.debit_minor
      and j.posted_on between statement_row.starts_on and statement_row.ends_on
      and r.posted_on between statement_row.starts_on and statement_row.ends_on
  ) then
    raise exception 'Select linked 1930 journal lines with opposite amounts within the statement period';
  end if;

  if exists (
    select 1 from public.bank_reconciliation_reversal_pairs p
    where p.organization_id = target_organization_id and p.statement_id = statement_row.id
      and p.original_line_id = target_original_line_id and p.reversal_line_id = target_reversal_line_id
      and p.undone_at is null
  ) then return statement_row.id; end if;

  if exists (
    select 1 from public.reconciliation_matches m
    where m.organization_id = target_organization_id and m.status = 'accepted'
      and m.journal_line_id in (target_original_line_id, target_reversal_line_id)
  ) or exists (
    select 1 from public.bank_reconciliation_reversal_pairs p
    where p.organization_id = target_organization_id and p.undone_at is null
      and (p.original_line_id in (target_original_line_id, target_reversal_line_id)
        or p.reversal_line_id in (target_original_line_id, target_reversal_line_id))
  ) then
    raise exception 'The journal lines are already reconciled';
  end if;

  insert into public.bank_reconciliation_reversal_pairs (
    organization_id, statement_id, original_line_id, reversal_line_id, confirmed_by
  ) values (target_organization_id, statement_row.id, target_original_line_id, target_reversal_line_id, auth.uid());
  return statement_row.id;
end;
$$;
revoke all on function public.save_bank_reconciliation_reversal_pair(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.save_bank_reconciliation_reversal_pair(uuid, uuid, uuid, uuid, uuid) to authenticated;
notify pgrst, 'reload schema';
