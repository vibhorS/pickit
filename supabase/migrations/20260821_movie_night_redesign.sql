-- Movie Night redesign: WAITING_FOR_CREW → LIST_SELECTION → MOVIE_ROUND → ROULETTE → WINNER → COMPLETE
-- Apply AFTER 20260807_movie_night_waiting_for_players.sql
-- Creates list-choice storage, renames states, and replaces RPCs for the new flow.

-- =========================
-- Map any in-flight sessions to the new state names before tightening CHECK
-- =========================

update public.movie_night_sessions
set state = 'WAITING_FOR_CREW'
where state = 'WAITING_FOR_PLAYERS';

update public.movie_night_sessions
set state = 'MOVIE_ROUND'
where state in ('ROUND_ACTIVE', 'ROUND_RESOLVED', 'NEXT_MOVIE');

update public.movie_night_sessions
set state = 'COMPLETE',
    completed_at = coalesce(completed_at, now())
where state = 'NO_MATCH';

-- =========================
-- Schema extensions
-- =========================

alter table public.movie_night_sessions
  alter column list_id drop not null;

alter table public.movie_night_sessions
  add column if not exists selected_list_ids text[] not null default '{}';

alter table public.movie_night_sessions
  add column if not exists list_resolution text
    check (list_resolution is null or list_resolution in ('same', 'union'));

alter table public.movie_night_sessions
  drop constraint if exists movie_night_sessions_state_check;

alter table public.movie_night_sessions
  add constraint movie_night_sessions_state_check
  check (state in (
    'WAITING_FOR_CREW',
    'LIST_SELECTION',
    'MOVIE_ROUND',
    'ROULETTE',
    'WINNER',
    'COMPLETE'
  ));

drop index if exists movie_night_sessions_crew_active_idx;
create index movie_night_sessions_crew_active_idx
  on public.movie_night_sessions (crew_id, started_at desc)
  where deleted_at is null
    and state not in ('COMPLETE', 'WINNER');

-- =========================
-- List choices (private until server resolution)
-- =========================

create table if not exists public.movie_night_list_choices (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.movie_night_sessions (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  list_id text not null references public.lists (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, user_id)
);

create index if not exists movie_night_list_choices_session_idx
  on public.movie_night_list_choices (session_id);

alter table public.movie_night_list_choices enable row level security;

drop policy if exists movie_night_list_choices_select_own on public.movie_night_list_choices;
create policy movie_night_list_choices_select_own
  on public.movie_night_list_choices
  for select
  using (user_id = auth.uid());

drop policy if exists movie_night_list_choices_insert_own on public.movie_night_list_choices;
create policy movie_night_list_choices_insert_own
  on public.movie_night_list_choices
  for insert
  with check (
    user_id = auth.uid()
    and exists (
      select 1
      from public.movie_night_participants p
      where p.session_id = movie_night_list_choices.session_id
        and p.user_id = auth.uid()
    )
  );

drop policy if exists movie_night_list_choices_update_own on public.movie_night_list_choices;
create policy movie_night_list_choices_update_own
  on public.movie_night_list_choices
  for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Never publish list choices on Realtime.
do $$
begin
  begin
    alter publication supabase_realtime drop table public.movie_night_list_choices;
  exception when undefined_object then null;
             when undefined_table then null;
  end;
end;
$$;

-- =========================
-- Helpers
-- =========================

create or replace function public.movie_night_active_crew_count(p_crew_id uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer
  from public.crew_members m
  where m.crew_id = p_crew_id
    and m.deleted_at is null;
$$;

create or replace function public.movie_night_resolve_pool(p_list_ids text[])
returns text[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(array_agg(movie_id order by movie_id), '{}'::text[])
  from (
    select distinct r.movie_id
    from public.recommendations r
    join public.movies m on m.id = r.movie_id
    where r.list_id = any (p_list_ids)
      and r.deleted_at is null
  ) distinct_movies;
$$;

-- =========================
-- start_movie_night(crew) — WAITING_FOR_CREW, no list/movies yet
-- =========================

drop function if exists public.start_movie_night(uuid, text, text[]);

create or replace function public.start_movie_night(p_crew_id uuid)
returns public.movie_night_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  session_row public.movie_night_sessions;
  crew_count integer;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  if not public.is_crew_member(p_crew_id) then
    raise exception 'Not a crew member';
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
    now(),
    now()
  )
  returning * into session_row;

  insert into public.movie_night_participants (session_id, user_id)
  values (session_row.id, auth.uid())
  on conflict (session_id, user_id) do update
    set last_seen_at = now();

  crew_count := public.movie_night_active_crew_count(p_crew_id);

  -- Solo crew skips waiting and goes straight to list selection.
  if crew_count <= 1 then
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

revoke all on function public.start_movie_night(uuid) from public;
grant execute on function public.start_movie_night(uuid) to authenticated;

-- =========================
-- join_movie_night — explicit join (not a poll)
-- =========================

create or replace function public.join_movie_night(p_session_id uuid)
returns public.movie_night_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  session_row public.movie_night_sessions;
  crew_count integer;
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

  crew_count := public.movie_night_active_crew_count(session_row.crew_id);
  joined_count := public.movie_night_participant_count(p_session_id);

  if joined_count >= greatest(crew_count, 1) then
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

-- Keep present_movie_night as a thin alias for older clients during rollout.
create or replace function public.present_movie_night(p_session_id uuid)
returns public.movie_night_sessions
language plpgsql
security definer
set search_path = public
as $$
begin
  return public.join_movie_night(p_session_id);
end;
$$;

-- =========================
-- get_active_movie_night — READ ONLY (no join side effects)
-- =========================

create or replace function public.get_active_movie_night(p_crew_id uuid)
returns public.movie_night_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  session_row public.movie_night_sessions;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  if not public.is_crew_member(p_crew_id) then
    raise exception 'Not a crew member';
  end if;

  select * into session_row
  from public.movie_night_sessions s
  where s.crew_id = p_crew_id
    and s.deleted_at is null
    and s.state in (
      'WAITING_FOR_CREW',
      'LIST_SELECTION',
      'MOVIE_ROUND',
      'ROULETTE',
      'WINNER'
    )
  order by s.started_at desc
  limit 1;

  return session_row;
end;
$$;

revoke all on function public.get_active_movie_night(uuid) from public;
grant execute on function public.get_active_movie_night(uuid) to authenticated;

-- =========================
-- is_movie_night_participant
-- =========================

create or replace function public.is_movie_night_participant(p_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.movie_night_participants p
    where p.session_id = p_session_id
      and p.user_id = auth.uid()
  );
$$;

revoke all on function public.is_movie_night_participant(uuid) from public;
grant execute on function public.is_movie_night_participant(uuid) to authenticated;

-- =========================
-- my_movie_night_list_choice — own choice only
-- =========================

create or replace function public.my_movie_night_list_choice(p_session_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select c.list_id
  from public.movie_night_list_choices c
  where c.session_id = p_session_id
    and c.user_id = auth.uid()
  limit 1;
$$;

revoke all on function public.my_movie_night_list_choice(uuid) from public;
grant execute on function public.my_movie_night_list_choice(uuid) to authenticated;

-- =========================
-- submit_movie_night_list_choice → resolve when everyone has chosen
-- =========================

create or replace function public.submit_movie_night_list_choice(
  p_session_id uuid,
  p_list_id text
)
returns public.movie_night_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  session_row public.movie_night_sessions;
  participant_count integer;
  choice_count integer;
  distinct_lists text[];
  pool text[];
  resolution text;
  first_list text;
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

  if not public.is_movie_night_participant(p_session_id) then
    raise exception 'Join Movie Night before choosing a list';
  end if;

  if session_row.state <> 'LIST_SELECTION' then
    raise exception 'List selection is not open right now';
  end if;

  if not exists (
    select 1 from public.lists l
    where l.id = p_list_id
      and l.deleted_at is null
  ) then
    raise exception 'List not found';
  end if;

  if not exists (
    select 1
    from public.recommendations r
    join public.movies m on m.id = r.movie_id
    where r.list_id = p_list_id
      and r.deleted_at is null
  ) then
    raise exception 'That list has no eligible movies';
  end if;

  insert into public.movie_night_list_choices (session_id, user_id, list_id)
  values (p_session_id, auth.uid(), p_list_id)
  on conflict (session_id, user_id) do update
    set list_id = excluded.list_id,
        updated_at = now();

  participant_count := public.movie_night_participant_count(p_session_id);

  select count(*)::integer into choice_count
  from public.movie_night_list_choices
  where session_id = p_session_id;

  -- Privacy: do not mutate the session until everyone has chosen.
  if choice_count < participant_count then
    return session_row;
  end if;

  select coalesce(array_agg(list_id order by list_id), '{}'::text[])
  into distinct_lists
  from (
    select distinct c.list_id
    from public.movie_night_list_choices c
    where c.session_id = p_session_id
  ) chosen;

  if coalesce(array_length(distinct_lists, 1), 0) = 1 then
    resolution := 'same';
  else
    resolution := 'union';
  end if;

  pool := public.movie_night_resolve_pool(distinct_lists);

  if coalesce(array_length(pool, 1), 0) = 0 then
    raise exception 'No eligible movies in the selected lists';
  end if;

  first_list := distinct_lists[1];

  update public.movie_night_sessions
  set
    state = 'MOVIE_ROUND',
    list_id = first_list,
    selected_list_ids = distinct_lists,
    list_resolution = resolution,
    active_movie_ids = pool,
    current_movie_index = 0,
    current_movie_id = pool[1],
    maybe_movie_ids = '{}',
    winner_movie_id = null,
    last_outcome = null,
    last_outcome_movie_id = null,
    updated_at = now()
  where id = p_session_id
  returning * into session_row;

  return session_row;
end;
$$;

revoke all on function public.submit_movie_night_list_choice(uuid, text) from public;
grant execute on function public.submit_movie_night_list_choice(uuid, text) to authenticated;

-- =========================
-- submit_movie_night_vote — MOVIE_ROUND; COMPLETE instead of NO_MATCH
-- =========================

create or replace function public.submit_movie_night_vote(
  p_session_id uuid,
  p_movie_id text,
  p_vote text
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
  watch_count integer;
  pass_count integer;
  next_index integer;
  next_movie text;
  next_active text[];
  next_maybe text[];
  seed bigint;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  if p_vote not in ('watch', 'pass') then
    raise exception 'Invalid vote';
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

  if session_row.state <> 'MOVIE_ROUND' then
    raise exception 'Voting is not open right now';
  end if;

  if session_row.current_movie_id is distinct from p_movie_id then
    raise exception 'This movie is no longer the active round';
  end if;

  if not public.is_movie_night_participant(p_session_id) then
    raise exception 'Join Movie Night before voting';
  end if;

  insert into public.movie_night_votes (session_id, movie_id, user_id, vote)
  values (p_session_id, p_movie_id, auth.uid(), p_vote)
  on conflict (session_id, movie_id, user_id) do nothing;

  participant_count := public.movie_night_participant_count(p_session_id);
  vote_count := public.movie_night_vote_count(p_session_id, p_movie_id);

  if vote_count < participant_count then
    return session_row;
  end if;

  select
    count(*) filter (where vote = 'watch'),
    count(*) filter (where vote = 'pass')
  into watch_count, pass_count
  from public.movie_night_votes
  where session_id = p_session_id
    and movie_id = p_movie_id;

  if watch_count = participant_count then
    update public.movie_night_sessions
    set
      state = 'WINNER',
      winner_movie_id = p_movie_id,
      last_outcome = 'match',
      last_outcome_movie_id = p_movie_id,
      updated_at = now(),
      completed_at = now()
    where id = p_session_id
    returning * into session_row;
    return session_row;
  end if;

  next_active := session_row.active_movie_ids;
  next_maybe := session_row.maybe_movie_ids;
  next_index := session_row.current_movie_index + 1;

  if pass_count <> participant_count then
    if not (p_movie_id = any (next_maybe)) then
      next_maybe := array_append(next_maybe, p_movie_id);
    end if;
  end if;

  if next_index < coalesce(array_length(next_active, 1), 0) then
    next_movie := next_active[next_index + 1];
    update public.movie_night_sessions
    set
      state = 'MOVIE_ROUND',
      current_movie_index = next_index,
      current_movie_id = next_movie,
      maybe_movie_ids = next_maybe,
      last_outcome = case
        when pass_count = participant_count then 'all_pass'
        else 'maybe'
      end,
      last_outcome_movie_id = p_movie_id,
      updated_at = now()
    where id = p_session_id
    returning * into session_row;
    return session_row;
  end if;

  if coalesce(array_length(next_maybe, 1), 0) = 0 then
    update public.movie_night_sessions
    set
      state = 'COMPLETE',
      current_movie_id = null,
      maybe_movie_ids = next_maybe,
      last_outcome = case
        when pass_count = participant_count then 'all_pass'
        else 'maybe'
      end,
      last_outcome_movie_id = p_movie_id,
      updated_at = now(),
      completed_at = now()
    where id = p_session_id
    returning * into session_row;
    return session_row;
  end if;

  seed := (extract(epoch from now()) * 1000)::bigint
    + (random() * 1000000)::bigint;
  next_movie := next_maybe[
    1 + ((abs(seed) % coalesce(array_length(next_maybe, 1), 1)))
  ];

  update public.movie_night_sessions
  set
    state = 'ROULETTE',
    current_movie_id = null,
    maybe_movie_ids = next_maybe,
    winner_movie_id = next_movie,
    roulette_seed = seed,
    roulette_started_at = now(),
    last_outcome = case
      when pass_count = participant_count then 'all_pass'
      else 'maybe'
    end,
    last_outcome_movie_id = p_movie_id,
    updated_at = now()
  where id = p_session_id
  returning * into session_row;

  return session_row;
end;
$$;

revoke all on function public.submit_movie_night_vote(uuid, text, text) from public;
grant execute on function public.submit_movie_night_vote(uuid, text, text) to authenticated;

-- end / heartbeat / complete_roulette / my_vote remain compatible; refresh end for new states.
create or replace function public.end_movie_night(p_session_id uuid)
returns public.movie_night_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  session_row public.movie_night_sessions;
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

  if session_row.state = 'COMPLETE' then
    return session_row;
  end if;

  update public.movie_night_sessions
  set
    state = 'COMPLETE',
    completed_at = coalesce(completed_at, now()),
    updated_at = now()
  where id = p_session_id
  returning * into session_row;

  return session_row;
end;
$$;

revoke all on function public.end_movie_night(uuid) from public;
grant execute on function public.end_movie_night(uuid) to authenticated;
