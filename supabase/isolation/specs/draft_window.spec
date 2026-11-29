# Use with pg_isolation_regress --use-existing in a seeded local test database.
setup
{
  insert into public.organizations(id, name) values ('f2222222-0000-4000-8000-000000000002','Synthetic isolation fixture');
  insert into public.organization_members(organization_id,user_id,role) values
    ('f2222222-0000-4000-8000-000000000002','11000000-0000-4000-8000-000000000001','owner');
  insert into public.accounting_pilot_approvals(organization_id) values ('f2222222-0000-4000-8000-000000000002');
  set request.jwt.claim.sub = '11000000-0000-4000-8000-000000000001';
  do $$begin perform public.initialize_accounting_mvp('f2222222-0000-4000-8000-000000000002','2026-01-01','2026-12-31'); end$$;
  update public.company_accounting_settings set period_lock_approved = true where organization_id = 'f2222222-0000-4000-8000-000000000002';
  do $$begin perform public.save_manual_bookkeeping_draft('f2222222-0000-4000-8000-000000000002','existing-draft','2026-01-05','Fixture',
    jsonb_build_array(
      jsonb_build_object('accountNumber','1930','side','debit','amountMinor',100,'vatClassification','none'),
      jsonb_build_object('accountNumber','2018','side','credit','amountMinor',100,'vatClassification','none'))); end$$;
}
teardown
{
  delete from public.organizations where id = 'f2222222-0000-4000-8000-000000000002';
}

session "blocker"
setup
{
  set request.jwt.claim.sub = '11000000-0000-4000-8000-000000000001';
  deallocate all;
  prepare disable_company as update public.company_accounting_settings set accounting_enabled = false where organization_id = 'f2222222-0000-4000-8000-000000000002';
  prepare close_period as select public.lock_accounting_period(organization_id,id) is not null as c from public.accounting_periods
    where organization_id = 'f2222222-0000-4000-8000-000000000002' and starts_on = '2026-01-01';
}
step "disable" { begin; execute disable_company; }
step "close" { begin; set local role authenticated; execute close_period; }
step "release" { commit; }

session "writer"
setup
{
  set role authenticated;
  set request.jwt.claim.sub = '11000000-0000-4000-8000-000000000001';
  deallocate all;
  prepare save_manual as select public.save_manual_bookkeeping_draft('f2222222-0000-4000-8000-000000000002','save-manual','2026-01-05','Manual',
    jsonb_build_array(
      jsonb_build_object('accountNumber','1930','side','debit','amountMinor',100,'vatClassification','none'),
      jsonb_build_object('accountNumber','2018','side','credit','amountMinor',100,'vatClassification','none'))) is not null as s;
  prepare save_legacy as select public.save_bookkeeping_draft('f2222222-0000-4000-8000-000000000002','save-legacy','owner_deposit','2026-01-05',100,
    'Legacy',jsonb_build_object(),'owner_deposit',1,jsonb_build_array(
      jsonb_build_object('accountNumber','1930','side','debit','amountMinor',100,'vatClassification','none'),
      jsonb_build_object('accountNumber','2018','side','credit','amountMinor',100,'vatClassification','none'))) is not null as s;
  prepare approve_existing as select public.approve_bookkeeping_draft(d.organization_id,d.id) is not null as a from public.bookkeeping_drafts d
    join public.business_events e on e.id=d.business_event_id and e.organization_id=d.organization_id
    where d.organization_id='f2222222-0000-4000-8000-000000000002' and e.client_request_key='existing-draft';
  prepare check_writes as select count(*) as events, count(d.id) as drafts, count(d.approved_by) as approvals
    from public.business_events e left join public.bookkeeping_drafts d on d.organization_id=e.organization_id and d.business_event_id=e.id
    where e.organization_id='f2222222-0000-4000-8000-000000000002';
}
step "manual" { execute save_manual; }
step "legacy" { execute save_legacy; }
step "approve" { execute approve_existing; }
step "verify" { execute check_writes; }
step "done" { reset role; }

permutation "disable" "manual" "release" "verify"
permutation "close" "manual" "release" "verify"
permutation "disable" "legacy" "release" "verify"
permutation "close" "legacy" "release" "verify"
permutation "disable" "approve" "release" "verify"
permutation "close" "approve" "release" "verify"
permutation "manual" "legacy" "approve" "verify" "done"
