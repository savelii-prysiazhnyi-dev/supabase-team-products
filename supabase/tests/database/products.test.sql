begin;
create extension if not exists pgtap with schema extensions;
select plan(16);
insert into auth.users(id) values
 ('20000000-0000-4000-8000-000000000001'),
 ('20000000-0000-4000-8000-000000000002'),
 ('20000000-0000-4000-8000-000000000003'),
 ('20000000-0000-4000-8000-000000000004');
select public.create_team('20000000-0000-4000-8000-000000000001','Alice','Team A','TST101');
select public.join_team('20000000-0000-4000-8000-000000000002','Bob','TST101');
select public.create_team('20000000-0000-4000-8000-000000000003','Carol','Team B','TST102');
set local role authenticated;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',true);
insert into public.products(id, team_id, created_by, title, description)
  values ('30000000-0000-4000-8000-000000000001',(select team_id from public.profiles where id=auth.uid()),auth.uid(),'  Headphones  ','Wireless');
select is((select title from public.products),'Headphones','Title normalized');
select is((select status from public.products),'draft','Draft by default');
select is((select version from public.products),1,'Initial version');
select throws_ok($$insert into public.products(id,team_id,created_by,title,description) values
 (gen_random_uuid(),(select team_id from public.profiles where id=auth.uid()),'20000000-0000-4000-8000-000000000002','Fake','Author')$$,'42501',null,'Cannot impersonate a teammate');
select throws_ok($$update public.products set team_id=gen_random_uuid()$$,'42501',null,'Cannot change team');
select throws_ok($$update public.products set created_by=gen_random_uuid()$$,'42501',null,'Cannot change author');
select throws_ok($$update public.products set status='active'$$,'42501',null,'Cannot bypass lifecycle');
select throws_ok($$delete from public.products$$,'42501',null,'Cannot hard delete');
select throws_ok($$update public.products set title='Bad'$$,'PT409',null,'Version required');
select throws_ok($$update public.products set title=' ',version=2$$,'23514',null,'Blank title rejected');
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000002',true);
update public.products set title='Edited',version=2 where version=1;
select is((select title from public.products),'Edited','Teammate edit');
select is((select version from public.products),2,'One increment');
select throws_ok($$update public.products set title='Lost',version=2$$,'PT409',null,'Stale version rejected');
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000003',true);
select is((select count(*) from public.products),0::bigint,'Other team excluded');
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000004',true);
select is((select count(*) from public.products),0::bigint,'No membership excluded');
set local role anon;
select throws_ok($$select * from public.products$$,'42501',null,'Anonymous access denied');
select * from finish();
rollback;
