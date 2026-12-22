-- Pokéfolio : données personnelles synchronisées.
create table if not exists public.pokefolio_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now()
);
alter table public.pokefolio_data enable row level security;
revoke all on public.pokefolio_data from anon;
grant select, insert, update, delete on public.pokefolio_data to authenticated;
drop policy if exists "own data read" on public.pokefolio_data;
drop policy if exists "own data insert" on public.pokefolio_data;
drop policy if exists "own data update" on public.pokefolio_data;
drop policy if exists "own data delete" on public.pokefolio_data;
create policy "own data read" on public.pokefolio_data for select to authenticated using ((select auth.uid()) = user_id);
create policy "own data insert" on public.pokefolio_data for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own data update" on public.pokefolio_data for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own data delete" on public.pokefolio_data for delete to authenticated using ((select auth.uid()) = user_id);
