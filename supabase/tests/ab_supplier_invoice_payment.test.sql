begin;
select plan(23);

insert into auth.users (id, email) values
  ('ab202601-0000-4000-8000-000000000001', 'supplier-test@example.test'),
  ('ab202601-0000-4000-8000-000000000002', 'supplier-other@example.test');
insert into public.organizations (id, name) values
  ('ab202601-0000-4000-8000-000000000011', 'Syntetiskt leverantörsprov'),
  ('ab202601-0000-4000-8000-000000000012', 'Syntetiskt annat företag');
insert into public.organization_members (organization_id, user_id, role) values
  ('ab202601-0000-4000-8000-000000000011', 'ab202601-0000-4000-8000-000000000001', 'owner'),
  ('ab202601-0000-4000-8000-000000000012', 'ab202601-0000-4000-8000-000000000002', 'owner');

select set_config('test.org', 'ab202601-0000-4000-8000-000000000011', true);
select set_config('test.doc', 'ab202601-0000-4000-8000-000000000021', true);
select set_config('test.doc2', 'ab202601-0000-4000-8000-000000000022', true);
insert into public.accounting_pilot_approvals (organization_id, ab_accrual_approved)
values (current_setting('test.org')::uuid, true);
insert into public.documents (id, organization_id, file_name, file_path, mime_type)
values
  (current_setting('test.doc')::uuid, current_setting('test.org')::uuid, 's1.pdf', current_setting('test.org') || '/s1.pdf', 'application/pdf'),
  (current_setting('test.doc2')::uuid, current_setting('test.org')::uuid, 's2.pdf', current_setting('test.org') || '/s2.pdf', 'application/pdf');

create function pg_temp.save_invoice(n text, doc uuid, vat bigint default 25000)
returns uuid language sql as $$
  select public.save_ab_supplier_invoice_draft(
    current_setting('test.org')::uuid, '2026-04-20', doc, 'Syntetisk leverantör', n, 125000, vat, '5460'
  );
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'ab202601-0000-4000-8000-000000000001', true);
select public.initialize_accounting_mvp(
  current_setting('test.org')::uuid, '2026-04-01', '2026-12-31', 'monthly', null, 'limited_company', 'accrual'
);

select throws_ok($$select pg_temp.save_invoice('001', current_setting('test.doc')::uuid, 1000)$$,
  '22023', 'Invalid domestic SEK supplier invoice with 25 percent VAT', 'invalid VAT is rejected');
select set_config('test.draft', pg_temp.save_invoice('001', current_setting('test.doc')::uuid)::text, true);
select set_config('test.invoice', (select business_event_id from public.bookkeeping_drafts where id = current_setting('test.draft')::uuid)::text, true);
select is(pg_temp.save_invoice('001', current_setting('test.doc')::uuid), current_setting('test.draft')::uuid,
  'the same invoice request returns the same draft');
select throws_ok($$select pg_temp.save_invoice('001', current_setting('test.doc2')::uuid)$$,
  '23505', 'Supplier invoice or payment already exists with different details', 'a second copy cannot create a duplicate invoice');
select throws_ok($$select pg_temp.save_invoice('003', current_setting('test.doc')::uuid)$$,
  '23505', 'Source document is already linked', 'an original cannot be claimed by a new invoice');
select throws_ok($$select public.save_ab_supplier_payment_draft(current_setting('test.org')::uuid, current_setting('test.invoice')::uuid, '2026-05-04')$$,
  '42501', 'Posted supplier invoice is unavailable', 'an unposted invoice cannot be paid');
select public.approve_bookkeeping_draft(current_setting('test.org')::uuid, current_setting('test.draft')::uuid);
select set_config('test.invoice_entry', public.post_bookkeeping_draft(current_setting('test.org')::uuid, current_setting('test.draft')::uuid, 'ab-supplier-test-invoice')::text, true);

select results_eq($$select j.source_document_id from public.journal_entries j
  join public.source_documents s on s.organization_id = j.organization_id and s.id = j.source_document_id
  where j.id = current_setting('test.invoice_entry')::uuid and s.document_id = current_setting('test.doc')::uuid$$,
  $$select id from public.source_documents where document_id = current_setting('test.doc')::uuid$$,
  'the invoice voucher points to the original');
select is((select sum(credit_minor-debit_minor) from public.journal_lines
  where organization_id = current_setting('test.org')::uuid and account_number = '2440'), 125000::numeric,
  'gross invoice becomes a payable');
select throws_ok($$select public.save_ab_supplier_payment_draft(current_setting('test.org')::uuid, current_setting('test.invoice')::uuid, '2026-04-20')$$,
  '22023', 'Payment must be dated after the invoice date', 'payment must be dated later');
select set_config('test.payment', public.save_ab_supplier_payment_draft(
  current_setting('test.org')::uuid, current_setting('test.invoice')::uuid, '2026-05-04')::text, true);
select is((select count(*) from public.business_events where source_entity_id = current_setting('test.invoice')::uuid
  and event_type = 'ab_supplier_payment' and posted_journal_entry_id is not null), 0::bigint,
  'creating a payment draft leaves the invoice unpaid');
select throws_ok($$select public.post_bookkeeping_draft(current_setting('test.org')::uuid, current_setting('test.payment')::uuid, 'ab-payment-before-review')$$,
  'P0001', 'Bookkeeping draft is not ready to post', 'payment must go through review');
select public.approve_bookkeeping_draft(current_setting('test.org')::uuid, current_setting('test.payment')::uuid);
select set_config('test.payment_entry', public.post_bookkeeping_draft(
  current_setting('test.org')::uuid, current_setting('test.payment')::uuid, 'ab-supplier-test-payment')::text, true);
select is(public.save_ab_supplier_payment_draft(
  current_setting('test.org')::uuid, current_setting('test.invoice')::uuid, '2026-05-04'), current_setting('test.payment')::uuid,
  'the same payment returns the same draft after posting');
select throws_ok($$select public.save_ab_supplier_payment_draft(current_setting('test.org')::uuid, current_setting('test.invoice')::uuid, '2026-05-05')$$,
  '23505', 'Supplier invoice or payment already exists with different details', 'a changed payment retry cannot create a second draft');
select is(public.post_bookkeeping_draft(
  current_setting('test.org')::uuid, current_setting('test.payment')::uuid, 'ab-supplier-test-payment'), current_setting('test.payment_entry')::uuid,
  'the same posting request returns the same voucher');
select is((select count(*) from public.business_events where organization_id = current_setting('test.org')::uuid
  and source_entity_id = current_setting('test.invoice')::uuid and event_type = 'ab_supplier_payment'), 1::bigint,
  'the invoice has exactly one linked payment');
select is((select sum(credit_minor-debit_minor) from public.journal_lines
  where organization_id = current_setting('test.org')::uuid and account_number = '2440'), 0::numeric, 'payment clears the payable');
select results_eq(
  $$select posted_on, debit_minor from public.journal_lines l join public.journal_entries j
    on j.organization_id = l.organization_id and j.id = l.journal_entry_id
    where l.organization_id = current_setting('test.org')::uuid and l.vat_classification = 'domestic_purchase_25_vat'$$,
  $$values (date '2026-04-20',25000::bigint)$$, 'only the invoice date has an input VAT row');

reset role;
update public.company_accounting_settings set period_lock_approved = true where organization_id = current_setting('test.org')::uuid;
set local role authenticated;
select set_config('test.draft2', pg_temp.save_invoice('002', current_setting('test.doc2')::uuid)::text, true);
select set_config('test.invoice2', (select business_event_id from public.bookkeeping_drafts where id = current_setting('test.draft2')::uuid)::text, true);
select public.approve_bookkeeping_draft(current_setting('test.org')::uuid, current_setting('test.draft2')::uuid);
select public.post_bookkeeping_draft(current_setting('test.org')::uuid, current_setting('test.draft2')::uuid, 'ab-supplier-test-invoice2');
select set_config('test.payment2', public.save_ab_supplier_payment_draft(
  current_setting('test.org')::uuid, current_setting('test.invoice2')::uuid, '2026-06-01')::text, true);
select public.approve_bookkeeping_draft(current_setting('test.org')::uuid, current_setting('test.payment2')::uuid);
select public.lock_accounting_period(current_setting('test.org')::uuid,
  (select id from public.accounting_periods where organization_id = current_setting('test.org')::uuid and starts_on = '2026-06-01'));
select throws_ok($$select public.post_bookkeeping_draft(current_setting('test.org')::uuid, current_setting('test.payment2')::uuid, 'ab-supplier-locked-pay')$$,
  'P0001', 'Accounting period is locked or missing', 'an approved payment cannot be posted after period lock');
select is((select status from public.bookkeeping_drafts where id = current_setting('test.payment2')::uuid), 'ready_to_post', 'failed posting leaves the approved draft intact');

select set_config('request.jwt.claim.sub', 'ab202601-0000-4000-8000-000000000002', true);
select is_empty($$select id from public.journal_entries where id in (current_setting('test.invoice_entry')::uuid, current_setting('test.payment_entry')::uuid)$$,
  'another company cannot read either voucher');
select is_empty($$select id from public.documents where id = current_setting('test.doc')::uuid$$,
  'another company cannot read the original metadata');
select throws_ok($$select public.save_ab_supplier_payment_draft('ab202601-0000-4000-8000-000000000012', current_setting('test.invoice')::uuid, '2026-05-04')$$,
  '42501', 'Posted supplier invoice is unavailable', 'another company cannot prepare a payment for the invoice');


reset role;
insert into public.accounting_pilot_approvals (organization_id)
values ('ab202601-0000-4000-8000-000000000012');
insert into public.documents (id, organization_id, file_name, file_path, mime_type)
values ('ab202601-0000-4000-8000-000000000023', 'ab202601-0000-4000-8000-000000000012',
  'manual.pdf', 'ab202601-0000-4000-8000-000000000012/manual.pdf', 'application/pdf');
set local role authenticated;
select public.initialize_accounting_mvp('ab202601-0000-4000-8000-000000000012', '2026-01-01', '2026-12-31');
select lives_ok(
  $$select public.save_manual_journal_draft_with_document('ab202601-0000-4000-8000-000000000012',
    'supplier-regression-manual', '2026-05-04', 'Manual fixture',
    '[{"accountNumber":"5460","side":"debit","amountMinor":10000,"vatClassification":"none"},{"accountNumber":"1930","side":"credit","amountMinor":10000,"vatClassification":"none"}]',
    'ab202601-0000-4000-8000-000000000023')$$,
  'the shared document claim still serves sole-trader manual journals');
select ok((select retention_locked from public.documents where id = 'ab202601-0000-4000-8000-000000000023'),
  'the shared document claim keeps retention locked');

select * from finish();
rollback;
