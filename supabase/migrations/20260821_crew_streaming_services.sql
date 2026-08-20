-- Crew-level streaming services (single source of truth for household OTT).
-- Apply after prior crew migrations. Does not touch Movie Night session RPCs.

alter table public.crews
  add column if not exists streaming_services integer[] not null default '{}';

comment on column public.crews.streaming_services is
  'TMDB watch-provider ids selected for the crew household.';

-- Any active crew member may update streaming services (not owner-only).
create or replace function public.update_crew_streaming_services(
  p_crew_id uuid,
  p_streaming_services integer[]
)
returns public.crews
language plpgsql
security definer
set search_path = public
as $$
declare
  session_row public.crews;
  next_services integer[];
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  if not public.is_crew_member(p_crew_id) then
    raise exception 'Not a crew member';
  end if;

  next_services := coalesce(p_streaming_services, '{}'::integer[]);

  update public.crews
  set
    streaming_services = next_services,
    updated_by = auth.uid(),
    updated_at = now()
  where id = p_crew_id
    and deleted_at is null
  returning * into session_row;

  if session_row.id is null then
    raise exception 'Crew not found';
  end if;

  return session_row;
end;
$$;

revoke all on function public.update_crew_streaming_services(uuid, integer[]) from public;
grant execute on function public.update_crew_streaming_services(uuid, integer[]) to authenticated;
