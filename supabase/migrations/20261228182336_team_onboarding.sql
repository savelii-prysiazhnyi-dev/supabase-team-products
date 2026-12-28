create schema if not exists private;
revoke all on schema private from public;

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name = btrim(name) and char_length(name) between 1 and 50),
  created_by uuid not null references auth.users(id),
  invite_code text not null constraint teams_invite_code_key unique check (invite_code ~ '^[A-Z0-9]{6}$'),
  created_at timestamptz not null default now()
);
create index teams_created_by_idx on public.teams(created_by);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (display_name = btrim(display_name) and char_length(display_name) between 1 and 50),
  team_id uuid references public.teams(id),
  unique (team_id, id)
);

alter table public.teams enable row level security;
alter table public.profiles enable row level security;
revoke all on public.teams, public.profiles from public, anon, authenticated;
grant select on public.teams, public.profiles to authenticated;
grant select, insert, update on public.teams, public.profiles to service_role;

create function private.current_team_id()
returns uuid language sql stable security definer set search_path = ''
as $$
  select team_id from public.profiles where id = (select auth.uid());
$$;
revoke all on function private.current_team_id() from public, anon, authenticated;
grant execute on function private.current_team_id() to authenticated;

create policy teams_read on public.teams for select to authenticated
using (id = (select private.current_team_id()));
create policy profiles_read on public.profiles for select to authenticated
using (id = (select auth.uid()) or team_id = (select private.current_team_id()));

create function private.assign_team(p_user_id uuid, p_display_name text, p_team_id uuid)
returns void language plpgsql set search_path = ''
as $$
begin
  insert into public.profiles(id, display_name, team_id)
  values (p_user_id, p_display_name, p_team_id)
  on conflict (id) do update
    set display_name = excluded.display_name, team_id = excluded.team_id
    where profiles.team_id is null;
  if not found then
    raise exception using errcode = 'PT409', message = 'ALREADY_ASSIGNED';
  end if;
end;
$$;
revoke all on function private.assign_team(uuid,text,uuid) from public, anon, authenticated;
grant usage on schema private to service_role;
grant execute on function private.assign_team(uuid,text,uuid) to service_role;

create function public.create_team(p_user_id uuid, p_display_name text, p_team_name text, p_invite_code text)
returns void language plpgsql set search_path = ''
as $$
declare
  new_team_id uuid;
begin
  insert into public.teams(name, created_by, invite_code)
  values (p_team_name, p_user_id, p_invite_code)
  returning id into new_team_id;
  -- A losing concurrent assignment raises and rolls back the new team.
  perform private.assign_team(p_user_id, p_display_name, new_team_id);
end;
$$;

create function public.join_team(p_user_id uuid, p_display_name text, p_invite_code text)
returns void language plpgsql set search_path = ''
as $$
declare
  target_team_id uuid;
begin
  select id into target_team_id from public.teams where invite_code = p_invite_code;
  if not found then
    raise exception using errcode = 'PT400', message = 'INVALID_INVITE_CODE';
  end if;
  perform private.assign_team(p_user_id, p_display_name, target_team_id);
end;
$$;
revoke all on function public.create_team(uuid,text,text,text), public.join_team(uuid,text,text) from public, anon, authenticated;
grant execute on function public.create_team(uuid,text,text,text), public.join_team(uuid,text,text) to service_role;
