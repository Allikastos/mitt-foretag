-- Remove only the historical blanket policy. A deployment may have its own
-- narrower policy under the same name, or separate policies per operation.
do $$
begin
  if exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'posts'
      and policyname = 'Authenticated users can manage posts'
      and permissive = 'PERMISSIVE' and roles = array['authenticated']::name[]
      and cmd = 'ALL' and qual = 'true' and with_check = 'true'
  ) then
    drop policy "Authenticated users can manage posts" on public.posts;
  end if;

  if exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'posts'
      and permissive = 'PERMISSIVE' and cmd in ('ALL', 'INSERT', 'UPDATE', 'DELETE')
      and roles && array['public', 'authenticated']::name[]
  ) then
    return;
  end if;

  create policy "Editors can read Altura Nova drafts" on public.posts
    for select to authenticated using (
      site_scope = 'altura_nova' and (select auth.jwt()->'app_metadata') @> '{"marketing_editor":true}'
    );
  create policy "Editors can insert Altura Nova posts" on public.posts
    for insert to authenticated with check (
      site_scope = 'altura_nova' and (select auth.jwt()->'app_metadata') @> '{"marketing_editor":true}'
    );
  create policy "Editors can update Altura Nova posts" on public.posts
    for update to authenticated using (
      site_scope = 'altura_nova' and (select auth.jwt()->'app_metadata') @> '{"marketing_editor":true}'
    ) with check (
      site_scope = 'altura_nova' and (select auth.jwt()->'app_metadata') @> '{"marketing_editor":true}'
    );
end;
$$;

-- Settings already allow only platform writes. Initialization omits these
-- columns on both INSERT and conflict UPDATE, preserving explicit decisions.
alter table public.company_accounting_settings
  add column period_lock_approved boolean not null default false,
  add column eu_service_vat_approved boolean not null default false;

create function private.require_accounting_feature_approval()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform 1 from public.company_accounting_settings
  where organization_id = new.organization_id and accounting_enabled
    and case tg_argv[0]
      when 'period_lock' then period_lock_approved
      when 'eu_service_vat' then eu_service_vat_approved
      else false
    end
  for share;

  if not found then
    raise exception 'Platform approval required for %', tg_argv[0] using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function private.require_accounting_feature_approval() from public, anon, authenticated;

create trigger require_pilot_period_lock
before update of status on public.accounting_periods
for each row when (new.status = 'locked' and old.status is distinct from new.status)
execute function private.require_accounting_feature_approval('period_lock');

-- All draft RPCs write here, including the atomic document workflow.
create trigger require_pilot_eu_draft
before insert or update of lines_json on public.bookkeeping_drafts
for each row when (
  new.lines_json @> '[{"vatClassification":"eu_service_25_base"}]'
  or new.lines_json @> '[{"vatClassification":"eu_service_25_input_vat"}]'
  or new.lines_json @> '[{"vatClassification":"eu_service_25_output_vat"}]'
)
execute function private.require_accounting_feature_approval('eu_service_vat');

-- Reviewed and direct posting both write immutable lines in one transaction.
-- Check again in case the platform revoked approval after the draft was saved.
create trigger require_pilot_eu_posting
before insert on public.journal_lines
for each row when (new.vat_classification in (
  'eu_service_25_base', 'eu_service_25_input_vat', 'eu_service_25_output_vat'
))
execute function private.require_accounting_feature_approval('eu_service_vat');

create or replace function public.save_bank_reconciliation_reversal_pair(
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
  perform 1 from public.company_accounting_settings
  where organization_id = target_organization_id and accounting_enabled
  for share;
  if not found then
    raise exception 'Accounting is disabled for this company' using errcode = '42501';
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
notify pgrst, 'reload schema';
