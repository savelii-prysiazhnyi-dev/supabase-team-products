create policy team_presence_read on realtime.messages for select to authenticated
  using (extension = 'presence'
    and (select realtime.topic()) = 'team:' || (select private.current_team_id())::text);

create policy team_presence_track on realtime.messages for insert to authenticated
  with check (extension = 'presence'
    and (select realtime.topic()) = 'team:' || (select private.current_team_id())::text);
