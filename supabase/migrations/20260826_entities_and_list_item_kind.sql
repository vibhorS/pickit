-- PickIt beyond movies: list item_kind + non-movie entities.
-- Existing movie lists/recommendations/Movie Night remain unchanged.
-- Safe default: all existing lists are item_kind = 'movie'.

-- =========================
-- lists.item_kind
-- =========================
alter table public.lists
  add column if not exists item_kind text not null default 'movie';

alter table public.lists
  drop constraint if exists lists_item_kind_check;

alter table public.lists
  add constraint lists_item_kind_check
  check (item_kind in ('movie', 'product', 'place'));

comment on column public.lists.item_kind is
  'Homogeneous item type for this list. v1: one kind per list.';

-- =========================
-- entities (non-movie catalog)
-- =========================
create table if not exists public.entities (
  id text primary key,
  kind text not null check (kind in ('product', 'place')),
  title text not null,
  image_url text not null default '',
  primary_url text,
  attrs jsonb not null default '{}'::jsonb,
  created_by uuid not null references public.users (id),
  updated_by uuid not null references public.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists entities_kind_idx
  on public.entities (kind) where deleted_at is null;
create index if not exists entities_updated_idx
  on public.entities (updated_at desc) where deleted_at is null;

-- =========================
-- list_entities (membership)
-- =========================
create table if not exists public.list_entities (
  id uuid primary key default gen_random_uuid(),
  list_id text not null references public.lists (id) on delete cascade,
  entity_id text not null references public.entities (id),
  metadata jsonb not null default '{}'::jsonb,
  note text,
  added_by_user_id uuid not null references public.users (id),
  created_by uuid not null references public.users (id),
  updated_by uuid not null references public.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (list_id, entity_id)
);

create index if not exists list_entities_list_idx
  on public.list_entities (list_id) where deleted_at is null;
create index if not exists list_entities_entity_idx
  on public.list_entities (entity_id) where deleted_at is null;

-- =========================
-- RLS
-- =========================
alter table public.entities enable row level security;
alter table public.list_entities enable row level security;

-- Entities: readable/writable when linked to an accessible list, or creator for insert/update.
drop policy if exists entities_select on public.entities;
create policy entities_select on public.entities
  for select using (
    deleted_at is null
    and (
      created_by = auth.uid()
      or exists (
        select 1
        from public.list_entities le
        join public.lists l on l.id = le.list_id
        where le.entity_id = entities.id
          and le.deleted_at is null
          and l.deleted_at is null
          and (
            l.owner_id = auth.uid()
            or (l.crew_id is not null and public.is_crew_member(l.crew_id))
          )
      )
    )
  );

drop policy if exists entities_insert on public.entities;
create policy entities_insert on public.entities
  for insert with check (created_by = auth.uid() and updated_by = auth.uid());

drop policy if exists entities_update on public.entities;
create policy entities_update on public.entities
  for update using (
    created_by = auth.uid()
    or exists (
      select 1
      from public.list_entities le
      join public.lists l on l.id = le.list_id
      where le.entity_id = entities.id
        and le.deleted_at is null
        and l.deleted_at is null
        and (
          l.owner_id = auth.uid()
          or (l.crew_id is not null and public.is_crew_member(l.crew_id))
        )
    )
  );

-- Soft-delete style: allow update of deleted_at by creators / list members via update policy.

drop policy if exists list_entities_all on public.list_entities;
create policy list_entities_all on public.list_entities
  for all using (
    exists (
      select 1 from public.lists l
      where l.id = list_id
        and l.deleted_at is null
        and (
          l.owner_id = auth.uid()
          or (l.crew_id is not null and public.is_crew_member(l.crew_id))
        )
    )
  )
  with check (
    exists (
      select 1 from public.lists l
      where l.id = list_id
        and l.deleted_at is null
        and (
          l.owner_id = auth.uid()
          or (l.crew_id is not null and public.is_crew_member(l.crew_id))
        )
    )
  );

-- Realtime (optional, mirrors recommendations)
do $$
begin
  alter publication supabase_realtime add table public.entities;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.list_entities;
exception when duplicate_object then null;
end $$;
