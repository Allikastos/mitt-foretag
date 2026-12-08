begin;
select plan(11);

create function pg_temp.alpha() returns uuid language sql as
$$select '10000000-0000-4000-8000-000000000001'::uuid$$;
create function pg_temp.january() returns date language sql as $$select date_trunc('year', current_date)::date$$;

-- Two unlinked invoices for an unassigned customer of the same company.
select gen_random_uuid() as domestic, gen_random_uuid() as eu \gset
insert into public.documents (id, organization_id, customer_id, category, file_name, file_path)
select id, pg_temp.alpha(), '13000000-0000-4000-8000-000000000002', 'supplier_invoice',
       'synthetic.pdf', pg_temp.alpha()::text || '/' || id::text || '.pdf'
from (values (:'domestic'::uuid), (:'eu'::uuid)) docs(id);

update public.company_accounting_settings set accounting_enabled = true, eu_service_vat_approved = true
where organization_id = pg_temp.alpha();
insert into public.accounting_accounts (organization_id, account_number, name, kind) values
  (pg_temp.alpha(),'4535','Synthetic EU purchase','expense'), (pg_temp.alpha(),'2614','Synthetic output VAT','liability'),
  (pg_temp.alpha(),'2645','Synthetic input VAT','asset') on conflict do nothing;

set local role authenticated;
select set_config('request.jwt.claim.sub', '11000000-0000-4000-8000-000000000001', true);
select public.initialize_accounting_mvp(pg_temp.alpha(), pg_temp.january(), (pg_temp.january() + interval '1 year - 1 day')::date);
select public.save_document_facts(pg_temp.alpha(), :'domestic', 'supplier_invoice', 'Synthetic', null, null,
  pg_temp.january(), pg_temp.january(), 10000, 0, 'Fixture', 'purchase_without_deductible_vat');
select id as source from public.source_documents where document_id = :'domestic' and organization_id = pg_temp.alpha() \gset
select format($call$select public.save_bookkeeping_draft(pg_temp.alpha(), 'p2-domestic', 'purchase_without_deductible_vat',
  pg_temp.january(), 10000, 'Fixture', jsonb_build_object('sourceDocumentId', %L::uuid), 'purchase_without_deductible_vat', 1,
  '[{"accountNumber":"5460","side":"debit","amountMinor":10000},{"accountNumber":"1930","side":"credit","amountMinor":10000}]')$call$, :'source') as legacy_save \gset
select format($call$select public.save_manual_eu_draft_with_document(pg_temp.alpha(), 'p2-eu-document', pg_temp.january(),
  'EU fixture', '[
    {"accountNumber":"4535","side":"debit","amountMinor":10000,"vatClassification":"eu_service_25_base"},
    {"accountNumber":"2614","side":"credit","amountMinor":2500,"vatClassification":"eu_service_25_output_vat"},
    {"accountNumber":"2645","side":"debit","amountMinor":2500,"vatClassification":"eu_service_25_input_vat"},
    {"accountNumber":"1930","side":"credit","amountMinor":10000,"vatClassification":"none"}
  ]', %L::uuid)$call$, :'eu') as eu_save \gset

select set_config('request.jwt.claim.sub', '11000000-0000-4000-8000-000000000003', true);
select ok(public.can_manage_org_data(pg_temp.alpha()) and not public.can_access_customer(
  pg_temp.alpha(), '13000000-0000-4000-8000-000000000002'), 'writer is a member without access to this customer');
select throws_ok(:'legacy_save', '42501', 'Source document is unavailable', 'legacy claim requires customer access');
select throws_ok(:'eu_save', '42501', 'Source document is unavailable', 'EU claim requires customer access');

reset role;
select is((select count(*) from public.business_events where organization_id = pg_temp.alpha()
  and client_request_key in ('p2-domestic','p2-eu-document')), 0::bigint, 'neither rejected request leaves an event reservation');
select ok(business_event_id is null, 'domestic source remains free') from public.source_documents where id = :'source';
select is((select count(*) from public.source_documents where document_id = :'eu'), 0::bigint, 'EU invoice remains free');

-- The historical flow has a second RPC, sometimes issued in a later session.
set local role authenticated;
select set_config('request.jwt.claim.sub', '11000000-0000-4000-8000-000000000001', true);
select lives_ok(:'legacy_save', 'authorized owner reserves the same domestic source after denial');
select d.id as draft from public.bookkeeping_drafts d join public.business_events e on e.id = d.business_event_id
where e.organization_id = pg_temp.alpha() and e.client_request_key = 'p2-domestic' \gset
select format('select public.link_source_document_to_draft(pg_temp.alpha(), %L, %L)', :'domestic', :'draft') as finish_link \gset
select set_config('request.jwt.claim.sub', '11000000-0000-4000-8000-000000000003', true);
select throws_ok(:'finish_link', '42501', 'Source document is unavailable', 'second legacy RPC checks its own actor');

reset role;
update public.customers set owner_user_id = '11000000-0000-4000-8000-000000000003'
where organization_id = pg_temp.alpha() and id = '13000000-0000-4000-8000-000000000002';
set local role authenticated;
select lives_ok(:'finish_link', 'assigned member completes the authorized domestic claim');
select lives_ok(:'eu_save', 'assigned member links the same EU invoice after denial');
select is((select count(*) from public.source_documents s join public.business_events e
  on e.organization_id = s.organization_id and e.id = s.business_event_id and e.source_entity_id = s.id
  where s.organization_id = pg_temp.alpha() and s.document_id in (:'domestic', :'eu') and s.processing_status = 'linked'),
  2::bigint, 'both documents point back to the events that claimed them');

reset role;
select * from finish();
rollback;
