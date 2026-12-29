begin;
create extension if not exists pgtap with schema extensions;
select plan(10);
insert into auth.users(id) values
 ('50000000-0000-4000-8000-000000000001'),
 ('50000000-0000-4000-8000-000000000002'),
 ('50000000-0000-4000-8000-000000000003');
select public.create_team('50000000-0000-4000-8000-000000000001','Alice','Quota','QT0001');
select public.join_team('50000000-0000-4000-8000-000000000002','Bob','QT0001');
select public.join_team('50000000-0000-4000-8000-000000000003','Carol','QT0001');
create temp table quota_fixture as
select team_id, '60000000-0000-4000-8000-000000000001'::uuid as product_id
from public.profiles where id='50000000-0000-4000-8000-000000000001';
select ok(not has_function_privilege('authenticated','public.reserve_product_image(uuid,uuid,uuid,text)','execute'),'Only backend can issue upload paths');
select is((select count(*) from quota_fixture q cross join generate_series(1,10) n where public.reserve_product_image(q.team_id,q.product_id,'50000000-0000-4000-8000-000000000001',q.team_id||'/'||q.product_id||'/70000000-0000-4000-8000-'||lpad(n::text,12,'0')||'.png')),10::bigint,'Ten outstanding reservations allowed');
select ok(not public.reserve_product_image(team_id,product_id,'50000000-0000-4000-8000-000000000001',team_id||'/'||product_id||'/'||gen_random_uuid()||'.png'),'User outstanding limit') from quota_fixture;
select ok(public.reserve_product_image(team_id,product_id,'50000000-0000-4000-8000-000000000002',team_id||'/'||product_id||'/'||gen_random_uuid()||'.png'),'Other teammate can reserve') from quota_fixture;
-- Fill the remaining team slots using separate members, below each user's limit.
select public.reserve_product_image(q.team_id,q.product_id,'50000000-0000-4000-8000-000000000002',q.team_id||'/'||q.product_id||'/71000000-0000-4000-8000-'||lpad(n::text,12,'0')||'.png') from quota_fixture q cross join generate_series(1,9) n;
select is((select count(*) from quota_fixture q cross join generate_series(1,5) n where public.reserve_product_image(q.team_id,q.product_id,'50000000-0000-4000-8000-000000000003',q.team_id||'/'||q.product_id||'/72000000-0000-4000-8000-'||lpad(n::text,12,'0')||'.png')),5::bigint,'Remaining team reservations allowed');
select ok(not public.reserve_product_image(team_id,product_id,'50000000-0000-4000-8000-000000000003',team_id||'/'||product_id||'/'||gen_random_uuid()||'.png'),'Team outstanding limit') from quota_fixture;
delete from public.product_image_uploads where uploader='50000000-0000-4000-8000-000000000001';
update private.product_image_daily_reservations set issued=25 where uploader='50000000-0000-4000-8000-000000000001';
select ok(not public.reserve_product_image(team_id,product_id,'50000000-0000-4000-8000-000000000001',team_id||'/'||product_id||'/'||gen_random_uuid()||'.png'),'Consumed reservations count toward daily limit') from quota_fixture;
update private.product_image_daily_reservations set utc_day=utc_day-1 where uploader='50000000-0000-4000-8000-000000000001';
select ok(public.reserve_product_image(team_id,product_id,'50000000-0000-4000-8000-000000000001',team_id||'/'||product_id||'/'||gen_random_uuid()||'.png'),'Daily window resets') from quota_fixture;
-- The attachment trigger must reject a ticket even before the sweep runs.
insert into public.products(id,team_id,created_by,title,description)
select product_id,team_id,'50000000-0000-4000-8000-000000000001','Draft','Description' from quota_fixture;
insert into public.product_image_uploads(path,uploader,created_at)
select team_id||'/'||product_id||'/70000000-0000-4000-8000-000000000099.png','50000000-0000-4000-8000-000000000001',statement_timestamp()-interval '24 hours' from quota_fixture;
insert into storage.objects(bucket_id,name,owner_id)
select 'product-images',team_id||'/'||product_id||'/70000000-0000-4000-8000-000000000099.png','50000000-0000-4000-8000-000000000001' from quota_fixture;
select set_config('request.jwt.claim.sub','50000000-0000-4000-8000-000000000001',true);
select throws_ok($$update public.products set image_path=team_id||'/'||id||'/70000000-0000-4000-8000-000000000099.png',version=2 where id='60000000-0000-4000-8000-000000000001'$$,'PT400','INVALID_IMAGE','Expired ticket cannot attach even before cleanup');
update public.products set status='active',version=2 where id='60000000-0000-4000-8000-000000000001';
select throws_ok($$select public.reserve_product_image(team_id,product_id,'50000000-0000-4000-8000-000000000001',team_id||'/'||product_id||'/'||gen_random_uuid()||'.png') from quota_fixture$$,'PT409','PRODUCT_CONFLICT','Locked products cannot reserve image paths');
select * from finish();
rollback;
