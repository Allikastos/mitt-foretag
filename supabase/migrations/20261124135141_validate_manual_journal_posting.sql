-- Recheck the account binding when a journal line is actually written. A
-- manual draft may have been reviewed while an account was later deactivated.
-- This covers every protected posting path without granting direct writes.
create or replace function public.require_active_journal_line_account()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if not exists (
    select 1
    from public.accounting_accounts account
    where account.organization_id = new.organization_id
      and account.id = new.account_id
      and account.account_number = new.account_number
      and account.is_active
  ) then
    raise exception 'Journal line references an unavailable account';
  end if;

  return new;
end;
$$;

drop trigger if exists journal_lines_require_active_account on public.journal_lines;
create trigger journal_lines_require_active_account
before insert on public.journal_lines
for each row execute function public.require_active_journal_line_account();
