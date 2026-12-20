-- ORBIT · Supabase schema
-- Execute este arquivo inteiro no SQL Editor do seu projeto Supabase.

create extension if not exists pgcrypto;

create table if not exists public.orbit_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Operador',
  xp integer not null default 0 check (xp >= 0),
  level integer not null default 1 check (level >= 1),
  created_at timestamptz not null default now()
);

create table if not exists public.orbit_saved_ships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.orbit_profiles(id) on delete cascade,
  name text not null,
  config jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.orbit_game_scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.orbit_profiles(id) on delete cascade,
  game text not null check (game in ('desvio','janela')),
  score integer not null check (score >= 0 and score <= 100000),
  created_at timestamptz not null default now()
);

create table if not exists public.orbit_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.orbit_profiles(id) on delete cascade,
  title text not null default 'Observação espacial',
  object_path text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.orbit_preferences (
  user_id uuid primary key references public.orbit_profiles(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.orbit_xp_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.orbit_profiles(id) on delete cascade,
  source text not null,
  amount integer not null check (amount > 0 and amount <= 5),
  created_at timestamptz not null default now()
);

create index if not exists orbit_scores_game_score_idx
  on public.orbit_game_scores(game, score desc, created_at asc);
create index if not exists orbit_xp_events_user_date_idx
  on public.orbit_xp_events(user_id, created_at desc);

alter table public.orbit_profiles enable row level security;
alter table public.orbit_saved_ships enable row level security;
alter table public.orbit_game_scores enable row level security;
alter table public.orbit_snapshots enable row level security;
alter table public.orbit_preferences enable row level security;
alter table public.orbit_xp_events enable row level security;

drop policy if exists "ORBIT profiles public read" on public.orbit_profiles;
create policy "ORBIT profiles public read" on public.orbit_profiles
  for select using (true);
drop policy if exists "ORBIT profile owner update" on public.orbit_profiles;
create policy "ORBIT profile owner update" on public.orbit_profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "ORBIT ships owner access" on public.orbit_saved_ships;
create policy "ORBIT ships owner access" on public.orbit_saved_ships
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "ORBIT scores public read" on public.orbit_game_scores;
create policy "ORBIT scores public read" on public.orbit_game_scores
  for select using (true);
drop policy if exists "ORBIT scores owner insert" on public.orbit_game_scores;
create policy "ORBIT scores owner insert" on public.orbit_game_scores
  for insert with check (auth.uid() = user_id);
drop policy if exists "ORBIT snapshots owner access" on public.orbit_snapshots;
create policy "ORBIT snapshots owner access" on public.orbit_snapshots
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "ORBIT preferences owner access" on public.orbit_preferences;
create policy "ORBIT preferences owner access" on public.orbit_preferences
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "ORBIT XP owner read" on public.orbit_xp_events;
create policy "ORBIT XP owner read" on public.orbit_xp_events
  for select using (auth.uid() = user_id);

-- Cria automaticamente o perfil quando uma conta é cadastrada.
create or replace function public.orbit_create_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.orbit_profiles(id, display_name)
  values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), split_part(coalesce(new.email, 'operador'), '@', 1)), 20)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists orbit_auth_user_created on auth.users;
create trigger orbit_auth_user_created
  after insert on auth.users
  for each row execute procedure public.orbit_create_profile();

-- XP validado no banco: no máximo 5 por chamada e 180 XP por dia.
create or replace function public.award_orbit_xp(p_amount integer, p_source text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_amount integer;
  v_today integer;
  v_xp integer;
  v_level integer;
begin
  if v_user is null then
    raise exception 'É necessário entrar na conta.';
  end if;
  v_amount := greatest(0, least(coalesce(p_amount, 0), 5));
  if v_amount = 0 then
    raise exception 'Quantidade de XP inválida.';
  end if;
  select coalesce(sum(amount), 0)::integer into v_today
    from public.orbit_xp_events
    where user_id = v_user and created_at >= date_trunc('day', now());
  v_amount := least(v_amount, greatest(0, 180 - v_today));
  if v_amount = 0 then
    select xp, level into v_xp, v_level from public.orbit_profiles where id = v_user;
    return jsonb_build_object('xp', coalesce(v_xp,0), 'level', coalesce(v_level,1), 'awarded', 0);
  end if;
  update public.orbit_profiles
    set xp = xp + v_amount,
        level = 1 + ((xp + v_amount) / 250)
    where id = v_user
    returning xp, level into v_xp, v_level;
  insert into public.orbit_xp_events(user_id, source, amount)
    values (v_user, left(coalesce(p_source, 'atividade'), 48), v_amount);
  return jsonb_build_object('xp', v_xp, 'level', v_level, 'awarded', v_amount);
end;
$$;

grant execute on function public.award_orbit_xp(integer, text) to authenticated;
grant select on public.orbit_profiles to anon, authenticated;
grant update(display_name) on public.orbit_profiles to authenticated;
grant select, insert, update, delete on public.orbit_saved_ships to authenticated;
grant select, insert on public.orbit_game_scores to authenticated;
grant select, insert, delete on public.orbit_snapshots to authenticated;
grant select, insert, update on public.orbit_preferences to authenticated;
grant select on public.orbit_xp_events to authenticated;

-- Bucket privado: cada usuário só acessa sua própria pasta.
insert into storage.buckets (id, name, public)
values ('orbit-photos', 'orbit-photos', false)
on conflict (id) do update set public = false;

drop policy if exists "ORBIT photo upload own folder" on storage.objects;
create policy "ORBIT photo upload own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'orbit-photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "ORBIT photo read own folder" on storage.objects;
create policy "ORBIT photo read own folder" on storage.objects
  for select to authenticated
  using (bucket_id = 'orbit-photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "ORBIT photo delete own folder" on storage.objects;
create policy "ORBIT photo delete own folder" on storage.objects
  for delete to authenticated
  using (bucket_id = 'orbit-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Histórico privado das decisões do operador nos eventos simulados.
create table if not exists public.orbit_decisions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.orbit_profiles(id) on delete cascade,
  event_title text not null,
  action text not null,
  outcome text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists orbit_decisions_user_date_idx
  on public.orbit_decisions(user_id, created_at desc);
alter table public.orbit_decisions enable row level security;
drop policy if exists "ORBIT decisions owner access" on public.orbit_decisions;
create policy "ORBIT decisions owner access" on public.orbit_decisions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert on public.orbit_decisions to authenticated;
