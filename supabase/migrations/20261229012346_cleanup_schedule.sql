create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- pg_net may expose queued headers to database roles. Only send a signed,
-- single-use dispatch ID. The reusable signing key never leaves Vault in SQL.
create table private.cleanup_dispatches (
  id uuid primary key,
  expires_at timestamptz not null
);
revoke all on private.cleanup_dispatches from public, anon, authenticated;
grant select, delete on private.cleanup_dispatches to service_role;

create function public.consume_cleanup_dispatch(dispatch_id uuid) returns boolean
language plpgsql set search_path = '' as $$
begin
  delete from private.cleanup_dispatches where id = dispatch_id and expires_at > clock_timestamp();
  return found;
end;
$$;
revoke all on function public.consume_cleanup_dispatch(uuid) from public, anon, authenticated;
grant execute on function public.consume_cleanup_dispatch(uuid) to service_role;

create function private.invoke_product_cleanup() returns bigint
language plpgsql set search_path = '' as $$
declare
  endpoint text;
  token text;
  dispatch_id constant uuid := gen_random_uuid();
begin
  select decrypted_secret into endpoint from vault.decrypted_secrets where name = 'cleanup_url';
  select decrypted_secret into token from vault.decrypted_secrets where name = 'cleanup_token';
  if endpoint is null or endpoint !~ '^(https://[a-z0-9.-]+|http://(kong|host\.docker\.internal):[0-9]+)/functions/v1/cleanup-products$'
    or token is null or token !~ '^[a-f0-9]{64}$' then
    raise exception 'Invalid cleanup configuration';
  end if;
  delete from private.cleanup_dispatches where expires_at <= clock_timestamp();
  insert into private.cleanup_dispatches values (dispatch_id, clock_timestamp() + interval '60 seconds');
  return net.http_post(url := endpoint, headers := jsonb_build_object(
    'Content-Type', 'application/json', 'X-Cleanup-Id', dispatch_id,
    'X-Cleanup-Signature', encode(extensions.hmac(dispatch_id::text, token, 'sha256'), 'hex')
  ), body := '{}'::jsonb, timeout_milliseconds := 60000);
end;
$$;
revoke all on function private.invoke_product_cleanup() from public, anon, authenticated, service_role;

-- Install paused. Explicit activation follows deployment and a smoke test.
do $$
declare
  job bigint;
begin
  job := cron.schedule('cleanup-products', '0 3 * * *', 'select private.invoke_product_cleanup()');
  perform cron.alter_job(job, active := false);
end;
$$;
