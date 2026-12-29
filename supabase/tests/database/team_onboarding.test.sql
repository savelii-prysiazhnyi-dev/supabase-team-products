begin;
create extension if not exists pgtap with schema extensions;
select plan(19);
insert into auth.users(id) values
 ('10000000-0000-0000-0000-000000000001'),
 ('10000000-0000-0000-0000-000000000002'),
 ('10000000-0000-0000-0000-000000000003'),
 ('10000000-0000-0000-0000-000000000004'),
 ('10000000-0000-0000-0000-000000000005');
select public.create_team('10000000-0000-0000-0000-000000000001','Alice','Team A','TST001');
select public.join_team('10000000-0000-0000-0000-000000000002','Bob','TST001');
select public.create_team('10000000-0000-0000-0000-000000000003','Carol','Team B','TST002');
insert into public.profiles(id,display_name) values
 ('10000000-0000-0000-0000-000000000004','Dana'),
 ('10000000-0000-0000-0000-000000000005','Eve');
select throws_ok($$select public.create_team('10000000-0000-0000-0000-000000000001','Changed','Orphan','TST003')$$,'PT409','ALREADY_ASSIGNED','Duplicate assignment rolls back');
select is((select count(*) from public.teams where invite_code = 'TST003'),0::bigint,'No orphan team');
select is(public.join_team('10000000-0000-0000-0000-000000000004','Dana','BAD000'),-1,'Unknown invite rejected');
select is((select count(*) from generate_series(1,4) where public.join_team('10000000-0000-0000-0000-000000000004','Dana','BAD000') = -1),4::bigint,'Allow five failures per window');
select ok(public.join_team('10000000-0000-0000-0000-000000000004','Dana','TST001') > 0,'Throttle even a valid code after five failures');
update private.join_attempts set expires_at = clock_timestamp()-interval '1 second' where user_id='10000000-0000-0000-0000-000000000004';
select is(public.join_team('10000000-0000-0000-0000-000000000004','Dana','BAD000'),-1,'Expired window allows another attempt');
select is((select failures from private.join_attempts where user_id='10000000-0000-0000-0000-000000000004'),1,'Retry window resets failed count');
select throws_ok($$select public.create_team('10000000-0000-0000-0000-000000000004','Dana','Collision','TST001')$$,'23505',null,'Invite code collision rejected');
select is((select team_id from public.profiles where id = '10000000-0000-0000-0000-000000000004'),null::uuid,'Collision leaves profile unassigned');
savepoint assignment_retry;
select public.join_team('10000000-0000-0000-0000-000000000005','Eve','TST001');
rollback to savepoint assignment_retry;
select is((select team_id from public.profiles where id = '10000000-0000-0000-0000-000000000005'),null::uuid,'Aborted assignment leaves profile retryable');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
select is((select count(*) from public.teams),1::bigint,'Alice sees one team');
select is((select count(*) from public.profiles),2::bigint,'Alice sees teammates');
select is((select display_name from public.profiles where id = auth.uid()),'Alice','Winning name is preserved');
select throws_ok($$update public.profiles set display_name = 'Changed'$$,'42501',null,'Direct profile updates denied');
select throws_ok($$select public.join_team('10000000-0000-0000-0000-000000000001','Alice','TST002')$$,'42501',null,'Direct RPC denied');
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000003',true);
select is((select count(*) from public.profiles),1::bigint,'Carol cannot see another team');
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000004',true);
select is((select count(*) from public.teams),0::bigint,'Dana sees no teams');
select is((select count(*) from public.profiles),1::bigint,'Null teams do not share profiles');
set local role anon;
select throws_ok($$select * from public.teams$$,'42501',null,'Anonymous access denied');
select * from finish();
rollback;
