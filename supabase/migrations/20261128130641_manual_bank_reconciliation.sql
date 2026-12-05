create table public.bank_reconciliation_statements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  starts_on date not null,
  ends_on date not null,
  opening_minor bigint not null,
  closing_minor bigint not null,
  difference_comment text not null default '' check (char_length(difference_comment) <= 1000),
  unique (organization_id, id),
  unique (organization_id, starts_on, ends_on),
  check (starts_on <= ends_on)
);

alter table public.bank_reconciliation_statements enable row level security;
create policy "Members can read bank statements" on public.bank_reconciliation_statements
  for select to authenticated using (public.is_org_member(organization_id));

alter table public.bank_transactions
  add column reconciliation_statement_id uuid,
  add foreign key (organization_id, reconciliation_statement_id)
    references public.bank_reconciliation_statements (organization_id, id) on delete cascade;

alter table public.reconciliation_matches
  add column journal_line_id uuid,
  add foreign key (organization_id, journal_line_id)
    references public.journal_lines (organization_id, id) on delete restrict;

create unique index manual_reconciliation_bank_line_unique
  on public.reconciliation_matches (organization_id, bank_transaction_id)
  where journal_line_id is not null and status = 'accepted';
create unique index manual_reconciliation_journal_line_unique
  on public.reconciliation_matches (organization_id, journal_line_id)
  where journal_line_id is not null and status = 'accepted';

revoke all on public.bank_reconciliation_statements from public, anon, authenticated;
grant select on public.bank_reconciliation_statements, public.bank_transactions, public.reconciliation_matches to authenticated;

create function public.save_manual_bank_reconciliation(
  target_organization_id uuid,
  target_statement_id uuid,
  operation text,
  input jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  statement_row public.bank_reconciliation_statements%rowtype;
  bank_row public.bank_transactions%rowtype;
  ledger_row record;
  start_date date;
  end_date date;
  row_date date;
  bank_amount bigint;
  bank_id uuid;
begin
  if not public.can_manage_org_data(target_organization_id) or not exists (
    select 1 from public.company_accounting_settings
    where organization_id = target_organization_id and accounting_enabled
      and company_form = 'sole_trader' and accounting_method = 'cash_basis' and reporting_currency = 'SEK'
  ) or not exists (
    select 1 from public.accounting_accounts
    where organization_id = target_organization_id and account_number = '1930'
  ) then
    raise exception 'Manual reconciliation is unavailable for this company' using errcode = '42501';
  end if;

  -- Serialize statement creation and mutations for 1930 in this company.
  perform pg_advisory_xact_lock(hashtextextended('bank-reconciliation-1930:' || target_organization_id::text, 0));

  if operation = 'create' then
    start_date := (input->>'from')::date;
    end_date := (input->>'to')::date;
    select * into statement_row from public.bank_reconciliation_statements
    where organization_id = target_organization_id and starts_on = start_date and ends_on = end_date;
    if found then return statement_row.id; end if;
    if start_date is null or end_date is null or start_date > end_date or exists (
      select 1 from public.bank_reconciliation_statements
      where organization_id = target_organization_id and starts_on <= end_date and ends_on >= start_date
    ) then
      raise exception 'The statement period is invalid or overlaps another statement';
    end if;
    insert into public.bank_reconciliation_statements (organization_id, starts_on, ends_on, opening_minor, closing_minor)
    values (target_organization_id, start_date, end_date, (input->>'opening')::bigint, (input->>'closing')::bigint)
    returning * into statement_row;
    return statement_row.id;
  end if;

  select * into statement_row from public.bank_reconciliation_statements
  where organization_id = target_organization_id and id = target_statement_id;
  if not found then raise exception 'Statement is unavailable' using errcode = '42501'; end if;

  if operation = 'details' then
    update public.bank_reconciliation_statements
    set opening_minor = (input->>'opening')::bigint, closing_minor = (input->>'closing')::bigint,
        difference_comment = trim(coalesce(input->>'comment', ''))
    where id = statement_row.id and organization_id = target_organization_id;
  elsif operation = 'bank_row' then
    row_date := (input->>'date')::date;
    bank_amount := (input->>'amount')::bigint;
    if row_date is null or row_date not between statement_row.starts_on and statement_row.ends_on
       or bank_amount is null or bank_amount = 0 or abs(bank_amount) > 999999999999 then
      raise exception 'The bank row must have a date in the statement and a valid nonzero amount';
    end if;
    insert into public.bank_transactions (
      id, organization_id, reconciliation_statement_id, account_label,
      booked_on, amount_minor, description, imported_by
    ) values (
      (input->>'requestId')::uuid, target_organization_id, statement_row.id, '1930',
      row_date, bank_amount, left(trim(input->>'description'), 200), auth.uid()
    ) on conflict (id) do nothing;
    if not exists (
      select 1 from public.bank_transactions
      where id = (input->>'requestId')::uuid and organization_id = target_organization_id
        and reconciliation_statement_id = statement_row.id and booked_on = row_date and amount_minor = bank_amount
        and description is not distinct from left(trim(input->>'description'), 200)
    ) then raise exception 'Bank row request conflicts with an earlier request'; end if;
  elsif operation = 'match' then
    bank_id := (input->>'bankId')::uuid;
    select * into bank_row from public.bank_transactions
    where organization_id = target_organization_id and reconciliation_statement_id = statement_row.id
      and account_label = '1930' and id = bank_id
      and booked_on between statement_row.starts_on and statement_row.ends_on;

    select l.id, l.journal_entry_id into ledger_row
    from public.journal_lines l
    join public.journal_entries j on j.organization_id = l.organization_id and j.id = l.journal_entry_id
    where l.organization_id = target_organization_id and l.account_number = '1930'
      and l.id = (input->>'lineId')::uuid and l.debit_minor - l.credit_minor = bank_row.amount_minor
      and j.posted_on between statement_row.starts_on and statement_row.ends_on;
    if not found then raise exception 'Choose a bank row and ledger row with the same signed amount'; end if;

    if not exists (
      select 1 from public.reconciliation_matches
      where organization_id = target_organization_id and bank_transaction_id = bank_id
        and journal_line_id = ledger_row.id and status = 'accepted'
    ) then
      insert into public.reconciliation_matches (
        organization_id, bank_transaction_id, journal_entry_id, journal_line_id, status, confidence
      ) values (target_organization_id, bank_id, ledger_row.journal_entry_id, ledger_row.id, 'accepted', 'green');
    end if;
  elsif operation = 'undo' then
    delete from public.reconciliation_matches m
    using public.bank_transactions b
    where m.organization_id = target_organization_id and m.id = (input->>'matchId')::uuid
      and m.journal_line_id is not null and m.status = 'accepted'
      and b.organization_id = m.organization_id and b.id = m.bank_transaction_id
      and b.reconciliation_statement_id = statement_row.id and b.account_label = '1930';
  else
    raise exception 'Unknown reconciliation action';
  end if;
  return statement_row.id;
end;
$$;

revoke all on function public.save_manual_bank_reconciliation(uuid, uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.save_manual_bank_reconciliation(uuid, uuid, text, jsonb) to authenticated;
notify pgrst, 'reload schema';
