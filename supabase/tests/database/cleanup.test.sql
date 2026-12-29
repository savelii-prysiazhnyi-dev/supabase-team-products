begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

select is((select count(*) from cron.job where jobname = 'cleanup-products'
  and schedule = '0 3 * * *'), 1::bigint, 'One daily cleanup job');
select ok(not has_function_privilege('authenticated','public.cleanup_batch()', 'execute'),
  'Users cannot advance cleanup');
select ok(not has_function_privilege('anon','public.product_image_exists(text)', 'execute'),
  'No anonymous object probing');
select ok(not has_function_privilege('authenticated','private.invoke_product_cleanup()', 'execute'),
  'Only the scheduler can dispatch');
select ok(not has_table_privilege('authenticated','public.product_image_uploads','delete'),
  'Users cannot revoke upload tickets');

select ok(not has_function_privilege('authenticated','public.consume_cleanup_dispatch(uuid)','execute'),
  'Users cannot consume scheduled requests');
insert into private.cleanup_dispatches values
  ('10000000-8100-4000-8000-000000000011',clock_timestamp()+interval '1 minute'),
  ('10000000-8100-4000-8000-000000000012',clock_timestamp()-interval '1 minute');
set local role service_role;
select ok(public.consume_cleanup_dispatch('10000000-8100-4000-8000-000000000011'),'Accept a pending dispatch');
select ok(not public.consume_cleanup_dispatch('10000000-8100-4000-8000-000000000011'),'Reject replay');
select ok(not public.consume_cleanup_dispatch('10000000-8100-4000-8000-000000000012'),'Reject expired request');
reset role;

insert into auth.users(id) values ('10000000-8100-4000-8000-000000000001');
select public.create_team('10000000-8100-4000-8000-000000000001','Fixture','Cleanup','P6T001');
insert into public.products(id,team_id,created_by,title,description,status,created_at,deleted_at)
select gen_random_uuid(),p.team_id,p.id,s.title,'fixture',s.status,now()-interval '40 days',s.deleted
from public.profiles p cross join (values
  ('draft','draft',null::timestamptz),
  ('active','active',null),
  ('recent','deleted',now()-interval '336 hours'+interval '1 microsecond'),
  ('exact','deleted',now()-interval '336 hours'),
  ('old','deleted',now()-interval '336 hours'-interval '1 microsecond')
) s(title,status,deleted) where p.id='10000000-8100-4000-8000-000000000001';

-- Isolate the scan from unrelated deleted fixtures. Everything rolls back.
delete from public.products where status='deleted' and created_by <> '10000000-8100-4000-8000-000000000001';
update private.cleanup_cursor set last_time=null,last_id=null;
set local role service_role;
select results_eq($$select p.title from public.cleanup_batch() b join public.products p on b.item_id=p.id
  where b.queue='products'$$, $$values ('old'::text)$$, 'Only strictly older than 14 days');
reset role;
insert into public.products(id,team_id,created_by,title,description,status,deleted_at)
select gen_random_uuid(),team_id,id,n::text,'fixture','deleted',now()-interval '15 days'
  from public.profiles cross join generate_series(1,25) n
  where id='10000000-8100-4000-8000-000000000001';
create temp table first_page as select * from public.cleanup_batch() where queue='products';
select is((select count(*) from first_page),25::bigint,'Bound the first page');
select is((select count(*) from public.cleanup_batch() where queue='products'),1::bigint,
  'Move past a full page even if all its removals fail');
select is((select count(*) from public.cleanup_batch() where queue='products'),25::bigint,
  'Wrap for retries');
select is((select count(*) from public.cleanup_batch() b join first_page f using(item_id)),0::bigint,
  'Tied timestamps do not repeat across pages');
select * from finish();
rollback;
