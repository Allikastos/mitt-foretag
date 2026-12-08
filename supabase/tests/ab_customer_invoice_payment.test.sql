begin;
select plan(20);

insert into auth.users (id, email) values
  ('ab202602-0000-4000-8000-000000000001', 'customer-test@example.test'),
  ('ab202602-0000-4000-8000-000000000002', 'customer-other@example.test');
insert into public.organizations (id, name) values
  ('ab202602-0000-4000-8000-000000000011', 'Syntetiskt AB kund'),
  ('ab202602-0000-4000-8000-000000000012', 'Syntetiskt annat företag');
insert into public.organization_members (organization_id, user_id, role) values
  ('ab202602-0000-4000-8000-000000000011', 'ab202602-0000-4000-8000-000000000001', 'owner'),
  ('ab202602-0000-4000-8000-000000000012', 'ab202602-0000-4000-8000-000000000002', 'owner');
select set_config('test.org', 'ab202602-0000-4000-8000-000000000011', true);
select set_config('test.invoice', 'ab202602-0000-4000-8000-000000000021', true);
insert into public.accounting_pilot_approvals (organization_id, ab_accrual_approved)
values (current_setting('test.org')::uuid, true);
insert into public.customers (id, organization_id, company_name) values
  ('ab202602-0000-4000-8000-000000000031', current_setting('test.org')::uuid, 'Syntetisk kund AB');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'ab202602-0000-4000-8000-000000000001', true);
select public.initialize_accounting_mvp(
  current_setting('test.org')::uuid, '2026-04-01', '2026-12-31', 'monthly', null, 'limited_company', 'accrual'
);
insert into public.invoices (id, organization_id, customer_id, issue_date)
values (current_setting('test.invoice')::uuid, current_setting('test.org')::uuid,
  'ab202602-0000-4000-8000-000000000031', '2026-04-20');
insert into public.invoice_lines (organization_id, invoice_id, description, quantity, unit_price, vat_rate)
values (current_setting('test.org')::uuid, current_setting('test.invoice')::uuid, 'Syntetisk konsulttjänst', 1, 1000, 25);
select throws_ok($$select public.save_ab_customer_invoice_draft(current_setting('test.org')::uuid, current_setting('test.invoice')::uuid)$$,
  '22023', 'Finalized SEK customer invoice with PDF is required', 'a commercial draft cannot be booked');
select throws_ok($$update public.invoices set status = 'paid', paid_at = now() where id = current_setting('test.invoice')::uuid$$,
  '42501', 'AB invoice payment must be posted in accounting', 'direct legacy status update is denied');
select throws_ok($$insert into public.invoices (organization_id, status, paid_at)
  values (current_setting('test.org')::uuid, 'paid', now())$$,
  '42501', 'AB invoice payment must be posted in accounting', 'direct insert cannot fake payment');

select public.begin_invoice_finalization(current_setting('test.org')::uuid, current_setting('test.invoice')::uuid, 'customer-finalize-test');
insert into public.documents (id, organization_id, invoice_id, file_name, file_path)
values ('ab202602-0000-4000-8000-000000000041', current_setting('test.org')::uuid, current_setting('test.invoice')::uuid,
  'syntetisk-faktura.pdf', current_setting('test.org') || '/syntetisk-faktura.pdf');
select public.complete_invoice_finalization(current_setting('test.org')::uuid, current_setting('test.invoice')::uuid,
  'customer-finalize-test', 'ab202602-0000-4000-8000-000000000041');
select throws_ok($$update public.invoice_lines set unit_price=2000 where invoice_id = current_setting('test.invoice')::uuid$$,
  '42501', 'Finalized AB invoice lines cannot change', 'billed lines cannot change under the draft');
select throws_ok($$update public.invoices set total=62 where id = current_setting('test.invoice')::uuid$$,
  '42501', 'Finalized AB invoice accounting fields cannot change', 'billed totals cannot be rewritten');

select set_config('test.draft', public.save_ab_customer_invoice_draft(
  current_setting('test.org')::uuid, current_setting('test.invoice')::uuid)::text, true);
select is(public.save_ab_customer_invoice_draft(current_setting('test.org')::uuid, current_setting('test.invoice')::uuid),
  current_setting('test.draft')::uuid, 'saving the same invoice returns the same draft');
select throws_ok($$select public.save_ab_customer_payment_draft(current_setting('test.org')::uuid, current_setting('test.invoice')::uuid, '2026-05-04')$$,
  '22023', 'Posted customer invoice is required', 'payment cannot precede booked receivable');
select public.approve_bookkeeping_draft(current_setting('test.org')::uuid, current_setting('test.draft')::uuid);
select set_config('test.invoice_entry', public.post_bookkeeping_draft(current_setting('test.org')::uuid,
  current_setting('test.draft')::uuid, 'ab-customer-test-invoice')::text, true);
select is((select sum(debit_minor-credit_minor) from public.journal_lines
  where organization_id = current_setting('test.org')::uuid and account_number='1510'), 125000::numeric, 'invoice recognizes the full receivable');
select throws_ok($$update public.invoices set status='cancelled' where id=current_setting('test.invoice')::uuid$$,
  '42501', 'This AB invoice cannot return to draft or be cancelled', 'legacy status cannot cancel a booked receivable');

select set_config('test.payment', public.save_ab_customer_payment_draft(
  current_setting('test.org')::uuid, current_setting('test.invoice')::uuid, '2026-05-04')::text, true);
select results_eq($$select status,paid_at from public.invoices where id=current_setting('test.invoice')::uuid$$,
  $$values ('sent'::text,null::timestamptz)$$, 'payment draft leaves customer invoice unpaid');
select public.approve_bookkeeping_draft(current_setting('test.org')::uuid, current_setting('test.payment')::uuid);

-- Exercise locking in a subtransaction so the main fixture can still post in May.
reset role;
update public.company_accounting_settings set period_lock_approved=true where organization_id=current_setting('test.org')::uuid;
set local role authenticated;
create function pg_temp.lock_and_post() returns void language plpgsql as $$
begin
  perform public.lock_accounting_period(current_setting('test.org')::uuid,
    (select id from public.accounting_periods where organization_id=current_setting('test.org')::uuid and starts_on='2026-05-01'));
  perform public.post_bookkeeping_draft(current_setting('test.org')::uuid, current_setting('test.payment')::uuid, 'ab-customer-test-locked');
end;
$$;
select throws_ok($$select pg_temp.lock_and_post()$$, 'P0001', 'Accounting period is locked or missing',
  'posting an approved payment is denied in a locked period');
select is((select status from public.invoices where id=current_setting('test.invoice')::uuid), 'sent', 'a failed posting leaves the invoice unpaid');

select set_config('test.payment_entry', public.post_bookkeeping_draft(current_setting('test.org')::uuid,
  current_setting('test.payment')::uuid, 'ab-customer-test-payment')::text, true);
select results_eq($$select status, paid_at from public.invoices where id=current_setting('test.invoice')::uuid$$,
  $$values ('paid'::text, timestamptz '2026-05-04 00:00+00')$$, 'posting records paid status and the accounting date');
select is((select sum(debit_minor-credit_minor) from public.journal_lines
  where organization_id=current_setting('test.org')::uuid and account_number='1510'), 0::numeric, 'payment fully clears receivable');
select results_eq(
  $$select posted_on, credit_minor from public.journal_lines l join public.journal_entries j
    on j.organization_id=l.organization_id and j.id=l.journal_entry_id
    where l.organization_id=current_setting('test.org')::uuid and l.vat_classification='domestic_sales_25_vat'$$,
  $$values (date '2026-04-20',25000::bigint)$$, 'only the invoice recognizes output VAT');
select is(public.save_ab_customer_payment_draft(
  current_setting('test.org')::uuid, current_setting('test.invoice')::uuid, '2026-05-04'), current_setting('test.payment')::uuid,
  'retry returns existing payment draft');
select throws_ok($$select public.save_ab_customer_payment_draft(current_setting('test.org')::uuid, current_setting('test.invoice')::uuid, '2026-05-05')$$,
  '23505', 'Customer invoice or payment already exists with different details', 'changed retry cannot create a duplicate payment');
select is(public.post_bookkeeping_draft(current_setting('test.org')::uuid, current_setting('test.payment')::uuid,
  'ab-customer-test-payment'), current_setting('test.payment_entry')::uuid, 'posting retry returns the existing voucher');

select set_config('request.jwt.claim.sub', 'ab202602-0000-4000-8000-000000000002', true);
select is_empty($$select id from public.journal_entries where id in (current_setting('test.invoice_entry')::uuid, current_setting('test.payment_entry')::uuid)
  union all select id from public.invoices where id=current_setting('test.invoice')::uuid$$, 'another company cannot read the invoice or vouchers');
select throws_ok($$select public.save_ab_customer_payment_draft('ab202602-0000-4000-8000-000000000012', current_setting('test.invoice')::uuid, '2026-05-04')$$,
  '42501', 'Customer invoice is unavailable', 'another company cannot book payment');
select * from finish();
rollback;
