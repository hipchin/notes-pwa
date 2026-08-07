-- Notes PWA — Phase 2 schema (online sync)
-- Run this once in the Supabase dashboard: SQL Editor → New query → paste → Run.

create table if not exists public.notes (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null default '',
  created_at bigint not null,
  updated_at bigint not null
);

create table if not exists public.blocks (
  id uuid primary key,
  note_id uuid not null references public.notes (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  parent_id uuid references public.blocks (id) on delete cascade,
  text text not null default '',
  "order" integer not null default 0,
  collapsed boolean not null default false,
  updated_at bigint not null
);

create index if not exists blocks_note_id_idx on public.blocks (note_id);
create index if not exists notes_user_id_idx on public.notes (user_id);
create index if not exists blocks_user_id_idx on public.blocks (user_id);

alter table public.notes enable row level security;
alter table public.blocks enable row level security;

drop policy if exists "notes: owner full access" on public.notes;
create policy "notes: owner full access"
  on public.notes
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "blocks: owner full access" on public.blocks;
create policy "blocks: owner full access"
  on public.blocks
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Enable realtime change notifications so multiple devices stay in sync live.
alter publication supabase_realtime add table public.notes;
alter publication supabase_realtime add table public.blocks;
