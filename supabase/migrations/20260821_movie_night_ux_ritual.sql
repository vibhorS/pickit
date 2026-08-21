-- Movie Night UX ritual: expected participants (subset of crew) + vote undo.
-- Does not delete sessions. Preserves server-authoritative resolve.

alter table public.movie_night_sessions
  add column if not exists expected_participant_ids uuid[] null;

comment on column public.movie_night_sessions.expected_participant_ids is
  'Optional roster for this night. Null = all active crew members must join.';

-- Allow voters to delete their own unresolved vote (undo before round resolves).
drop policy if exists movie_night_votes_delete_own on public.movie_night_votes;
create policy movie_night_votes_delete_own on public.movie_night_votes
  for delete using (user_id = auth.uid());

create or replace function public.movie_night_expected_join_count(p_session_id uuid)
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  session_row public.movie_night_sessions;
  expected integer;
begin
  select * into session_row
  from public.movie_night_sessions
  where id = p_session_id
    and deleted_at is null;

  if session_row.id is null then
    return 1;
  end if;

  if session_row.expected_participant_ids is not null
    and coalesce(array_length(session_row.expected_participant_ids, 1), 0) > 0
  then
    return greatest(array_length(session_row.expected_participant_ids, 1), 1);
  end if;

  return greatest(public.movie_night_active_crew_count(session_row.crew_id), 1);
end;
$$;

revoke all on function public.movie_night_expected_join_count(uuid) from public;
grant execute on function public.movie_night_expected_join_count(uuid) to authenticated;

-- Replace start to accept optional expected roster (default = all crew).
drop function if exists public.start_movie_night(uuid);

create or replace function public.start_movie_night(
  p_crew_id uuid,
  p_expected_participant_ids uuid[] default null
)
returns public.movie_night_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  session_row public.movie_night_sessions;
  expected uuid[];
  crew_count integer;
  expected_count integer;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  if not public.is_crew_member(p_crew_id) then
    raise exception 'Not a crew member';
  end if;

  -- Always include the host.
  expected := array(
    select distinct x
    from unnest(
      coalesce(p_expected_participant_ids, array[]::uuid[]) || array[auth.uid()]
    ) as x
    where x is not null
  );

  -- Validate expected users are active crew members.
  if exists (
    select 1
    from unnest(expected) as e(user_id)
    where not exists (
      select 1
      from public.crew_members m
      where m.crew_id = p_crew_id
        and m.user_id = e.user_id
        and m.deleted_at is null
    )
  ) then
    raise exception 'Expected participants must be crew members';
  end if;

  update public.movie_night_sessions
  set
    state = 'COMPLETE',
    completed_at = coalesce(completed_at, now()),
    updated_at = now()
  where crew_id = p_crew_id
    and deleted_at is null
    and state <> 'COMPLETE';

  insert into public.movie_night_sessions (
    crew_id,
    list_id,
    host_user_id,
    state,
    current_movie_index,
    current_movie_id,
    active_movie_ids,
    maybe_movie_ids,
    selected_list_ids,
    expected_participant_ids,
    started_at,
    updated_at
  )
  values (
    p_crew_id,
    null,
    auth.uid(),
    'WAITING_FOR_CREW',
    0,
    null,
    '{}',
    '{}',
    '{}',
    expected,
    now(),
    now()
  )
  returning * into session_row;

  insert into public.movie_night_participants (session_id, user_id)
  values (session_row.id, auth.uid())
  on conflict (session_id, user_id) do update
    set last_seen_at = now();

  crew_count := public.movie_night_active_crew_count(p_crew_id);
  expected_count := coalesce(array_length(expected, 1), 0);

  -- Solo crew or solo expected roster skips waiting.
  if crew_count <= 1 or expected_count <= 1 then
    update public.movie_night_sessions
    set
      state = 'LIST_SELECTION',
      updated_at = now()
    where id = session_row.id
    returning * into session_row;
  end if;

  return session_row;
end;
$$;

revoke all on function public.start_movie_night(uuid, uuid[]) from public;
grant execute on function public.start_movie_night(uuid, uuid[]) to authenticated;

create or replace function public.join_movie_night(p_session_id uuid)
returns public.movie_night_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  session_row public.movie_night_sessions;
  expected_count integer;
  joined_count integer;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  select * into session_row
  from public.movie_night_sessions
  where id = p_session_id
    and deleted_at is null
  for update;

  if session_row.id is null then
    raise exception 'Session not found';
  end if;

  if not public.is_crew_member(session_row.crew_id) then
    raise exception 'Not a crew member';
  end if;

  -- If a roster was set, only invited participants may join.
  if session_row.expected_participant_ids is not null
    and coalesce(array_length(session_row.expected_participant_ids, 1), 0) > 0
    and not (auth.uid() = any (session_row.expected_participant_ids))
  then
    raise exception 'You were not invited to this Movie Night';
  end if;

  insert into public.movie_night_participants (session_id, user_id)
  values (p_session_id, auth.uid())
  on conflict (session_id, user_id) do update
    set last_seen_at = now();

  if session_row.state <> 'WAITING_FOR_CREW' then
    select * into session_row
    from public.movie_night_sessions
    where id = p_session_id;
    return session_row;
  end if;

  expected_count := public.movie_night_expected_join_count(p_session_id);
  joined_count := public.movie_night_participant_count(p_session_id);

  if joined_count >= expected_count then
    update public.movie_night_sessions
    set
      state = 'LIST_SELECTION',
      updated_at = now()
    where id = p_session_id
    returning * into session_row;
  else
    select * into session_row
    from public.movie_night_sessions
    where id = p_session_id;
  end if;

  return session_row;
end;
$$;

revoke all on function public.join_movie_night(uuid) from public;
grant execute on function public.join_movie_night(uuid) to authenticated;

-- Undo own vote only while the current round is still open.
create or replace function public.undo_movie_night_vote(
  p_session_id uuid,
  p_movie_id text
)
returns public.movie_night_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  session_row public.movie_night_sessions;
  participant_count integer;
  vote_count integer;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  select * into session_row
  from public.movie_night_sessions
  where id = p_session_id
    and deleted_at is null
  for update;

  if session_row.id is null then
    raise exception 'Session not found';
  end if;

  if session_row.state <> 'MOVIE_ROUND' then
    raise exception 'This round can no longer be undone';
  end if;

  if session_row.current_movie_id is distinct from p_movie_id then
    raise exception 'This movie is no longer the active round';
  end if;

  if not public.is_movie_night_participant(p_session_id) then
    raise exception 'Join Movie Night before undoing';
  end if;

  participant_count := public.movie_night_participant_count(p_session_id);
  vote_count := public.movie_night_vote_count(p_session_id, p_movie_id);

  -- Once everyone has voted the round already resolved — too late.
  if vote_count >= participant_count then
    raise exception 'This round can no longer be undone';
  end if;

  delete from public.movie_night_votes
  where session_id = p_session_id
    and movie_id = p_movie_id
    and user_id = auth.uid();

  select * into session_row
  from public.movie_night_sessions
  where id = p_session_id;

  return session_row;
end;
$$;

revoke all on function public.undo_movie_night_vote(uuid, text) from public;
grant execute on function public.undo_movie_night_vote(uuid, text) to authenticated;

-- List joined participant ids for waiting UI (crew members only).
create or replace function public.list_movie_night_participant_ids(p_session_id uuid)
returns uuid[]
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  session_row public.movie_night_sessions;
  ids uuid[];
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  select * into session_row
  from public.movie_night_sessions
  where id = p_session_id
    and deleted_at is null;

  if session_row.id is null then
    raise exception 'Session not found';
  end if;

  if not public.is_crew_member(session_row.crew_id) then
    raise exception 'Not a crew member';
  end if;

  select coalesce(array_agg(p.user_id order by p.joined_at), '{}'::uuid[])
  into ids
  from public.movie_night_participants p
  where p.session_id = p_session_id;

  return ids;
end;
$$;

revoke all on function public.list_movie_night_participant_ids(uuid) from public;
grant execute on function public.list_movie_night_participant_ids(uuid) to authenticated;
