-- snuggle room: Supabase Postgres schema + Row Level Security (RLS)
-- Run this in your Supabase SQL Editor.

create extension if not exists pgcrypto;

-- Helper to read room code from request header `x-room-code`
create or replace function public.request_room_code()
returns text
language sql
stable
as $$
  select nullif(
    coalesce(
      (current_setting('request.headers', true)::json ->> 'x-room-code'),
      ''
    ),
    ''
  );
$$;

-- 1. Rooms
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (char_length(code) >= 8),
  name text not null default 'our snuggle room',
  hangout_url text,
  style jsonb,
  created_at timestamptz not null default now()
);

-- 2. Members (anonymous join + nickname + timezone per room)
create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  room_code text not null references public.rooms(code) on delete cascade,
  nickname text not null,
  timezone text not null default 'UTC',
  avatar text not null default 'cat',
  joined_at timestamptz not null default now()
);

create index if not exists idx_members_room_code on public.members(room_code);

-- 3. Room Objects (furniture & wall items placed on isometric grid)
create table if not exists public.room_objects (
  id uuid primary key default gen_random_uuid(),
  room_code text not null references public.rooms(code) on delete cascade,
  type text not null,
  x double precision not null default 0,
  y double precision not null default 0,
  rotation integer not null default 0,
  z_index integer not null default 0,
  placed_by text not null default 'someone',
  updated_at timestamptz not null default now()
);

create index if not exists idx_room_objects_room_code on public.room_objects(room_code);

-- 4. Phase 2 Tables: Letters, Time Capsules, Shared Bucket List
create table if not exists public.letters (
  id uuid primary key default gen_random_uuid(),
  room_code text not null references public.rooms(code) on delete cascade,
  from_member text not null,
  to_member text not null default 'everyone',
  content text not null,
  unlock_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_letters_room_code on public.letters(room_code);

create table if not exists public.capsules (
  id uuid primary key default gen_random_uuid(),
  room_code text not null references public.rooms(code) on delete cascade,
  author text not null,
  content text not null,
  unlock_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_capsules_room_code on public.capsules(room_code);

create table if not exists public.bucket_items (
  id uuid primary key default gen_random_uuid(),
  room_code text not null references public.rooms(code) on delete cascade,
  text text not null,
  done boolean not null default false,
  added_by text not null,
  assigned_to text,
  created_at timestamptz not null default now()
);

create index if not exists idx_bucket_items_room_code on public.bucket_items(room_code);

-- 5. Phase 3+ Tables (ready for future phases)
create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  room_code text not null references public.rooms(code) on delete cascade,
  storage_path text not null,
  layout text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.canvas_strokes (
  id uuid primary key default gen_random_uuid(),
  room_code text not null references public.rooms(code) on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_canvas_strokes_room_code on public.canvas_strokes(room_code);

create table if not exists public.puzzle_games (
  id uuid primary key default gen_random_uuid(),
  room_code text not null unique references public.rooms(code) on delete cascade,
  image_data text not null,
  grid_size integer not null default 3,
  placements jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.booth_sessions (
  id uuid primary key default gen_random_uuid(),
  room_code text not null unique references public.rooms(code) on delete cascade,
  layout text not null default 'strip-4',
  aspect text not null default 'strip',
  frame text not null default 'cream',
  filter text not null default 'natural',
  caption text not null default 'our snuggle room',
  caption_font text not null default 'hand',
  slots jsonb not null default '[]'::jsonb,
  stickers jsonb not null default '[]'::jsonb,
  updated_by text not null default 'someone',
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security on every table
alter table public.rooms enable row level security;
alter table public.members enable row level security;
alter table public.room_objects enable row level security;
alter table public.letters enable row level security;
alter table public.capsules enable row level security;
alter table public.bucket_items enable row level security;
alter table public.photos enable row level security;
alter table public.canvas_strokes enable row level security;
alter table public.puzzle_games enable row level security;
alter table public.booth_sessions enable row level security;

-- Rooms policies (scoped by x-room-code header)
create policy "rooms_select_by_code"
  on public.rooms for select
  using (code = public.request_room_code());

create policy "rooms_insert_with_matching_code"
  on public.rooms for insert
  with check (char_length(code) >= 8 and code = public.request_room_code());

create policy "rooms_update_by_code"
  on public.rooms for update
  using (code = public.request_room_code())
  with check (code = public.request_room_code());

-- Members policies
create policy "members_select_by_room"
  on public.members for select
  using (room_code = public.request_room_code());

create policy "members_insert_by_room"
  on public.members for insert
  with check (room_code = public.request_room_code());

create policy "members_update_by_room"
  on public.members for update
  using (room_code = public.request_room_code())
  with check (room_code = public.request_room_code());

-- Room objects policies
create policy "objects_select_by_room"
  on public.room_objects for select
  using (room_code = public.request_room_code());

create policy "objects_insert_by_room"
  on public.room_objects for insert
  with check (room_code = public.request_room_code());

create policy "objects_update_by_room"
  on public.room_objects for update
  using (room_code = public.request_room_code())
  with check (room_code = public.request_room_code());

create policy "objects_delete_by_room"
  on public.room_objects for delete
  using (room_code = public.request_room_code());

-- Letters & Capsules: server-enforced unlock_at for direct SELECT!
create policy "letters_select_unlocked_by_room"
  on public.letters for select
  using (room_code = public.request_room_code() and unlock_at <= now());

create policy "letters_insert_by_room"
  on public.letters for insert
  with check (room_code = public.request_room_code());

create policy "capsules_select_unlocked_by_room"
  on public.capsules for select
  using (room_code = public.request_room_code() and unlock_at <= now());

create policy "capsules_insert_by_room"
  on public.capsules for insert
  with check (room_code = public.request_room_code());

-- Secure RPCs to list locked countdown metadata without ever exposing locked content
create or replace function public.get_room_letters_summary(p_room_code text)
returns table (
  id uuid,
  room_code text,
  from_member text,
  to_member text,
  content text,
  unlock_at timestamptz,
  created_at timestamptz,
  is_unlocked boolean
)
language sql
security definer
set search_path = public
as $$
  select
    l.id,
    l.room_code,
    l.from_member,
    l.to_member,
    case when l.unlock_at <= now() then l.content else null end as content,
    l.unlock_at,
    l.created_at,
    (l.unlock_at <= now()) as is_unlocked
  from public.letters l
  where l.room_code = p_room_code
    and l.room_code = public.request_room_code()
  order by l.created_at desc;
$$;

create or replace function public.get_room_capsules_summary(p_room_code text)
returns table (
  id uuid,
  room_code text,
  author text,
  content text,
  unlock_at timestamptz,
  created_at timestamptz,
  is_unlocked boolean
)
language sql
security definer
set search_path = public
as $$
  select
    c.id,
    c.room_code,
    c.author,
    case when c.unlock_at <= now() then c.content else null end as content,
    c.unlock_at,
    c.created_at,
    (c.unlock_at <= now()) as is_unlocked
  from public.capsules c
  where c.room_code = p_room_code
    and c.room_code = public.request_room_code()
  order by c.unlock_at asc;
$$;

-- Bucket items, photos, strokes policies
create policy "bucket_all_by_room"
  on public.bucket_items for all
  using (room_code = public.request_room_code())
  with check (room_code = public.request_room_code());

create policy "photos_all_by_room"
  on public.photos for all
  using (room_code = public.request_room_code())
  with check (room_code = public.request_room_code());

create policy "strokes_all_by_room"
  on public.canvas_strokes for all
  using (room_code = public.request_room_code())
  with check (room_code = public.request_room_code());

create policy "puzzle_all_by_room"
  on public.puzzle_games for all
  using (room_code = public.request_room_code())
  with check (room_code = public.request_room_code());

create policy "booth_sessions_all_by_room"
  on public.booth_sessions for all
  using (room_code = public.request_room_code())
  with check (room_code = public.request_room_code());

-- Realtime publication
alter publication supabase_realtime add table public.rooms;
alter publication supabase_realtime add table public.members;
alter publication supabase_realtime add table public.room_objects;
alter publication supabase_realtime add table public.letters;
alter publication supabase_realtime add table public.capsules;
alter publication supabase_realtime add table public.bucket_items;
alter publication supabase_realtime add table public.photos;
alter publication supabase_realtime add table public.canvas_strokes;
alter publication supabase_realtime add table public.puzzle_games;
alter publication supabase_realtime add table public.booth_sessions;
