-- ============================================================
-- COINDROP - Migration 002 : modules + corrections de sécurité
-- À exécuter dans Supabase SQL Editor APRÈS schema.sql
-- ============================================================

-- ------------------------------------------------------------
-- 1. CORRECTIONS DE SÉCURITÉ (importantes)
-- ------------------------------------------------------------

-- Les fonctions de crédit ne doivent être appelables que par le serveur
-- (service_role). Sans ça, n'importe quel utilisateur connecté pourrait
-- appeler supabase.rpc('credit_user') depuis son navigateur.
revoke execute on function public.credit_user(uuid, bigint, bigint, text, text, jsonb) from public, anon, authenticated;
revoke execute on function public.update_user_level(uuid) from public, anon, authenticated;
grant execute on function public.credit_user(uuid, bigint, bigint, text, text, jsonb) to service_role;
grant execute on function public.update_user_level(uuid) to service_role;

-- Un utilisateur ne doit pas pouvoir modifier ses coins / xp / niveau.
-- On ne lui laisse le droit de modifier que 3 colonnes.
drop policy if exists "profiles_update_own" on public.profiles;
drop policy if exists "profiles_select_public" on public.profiles;
revoke update on public.profiles from anon, authenticated;
grant update (username, avatar_url, wallet_address) on public.profiles to authenticated;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- La vue des boosts actifs doit respecter la RLS de l'utilisateur
alter view public.active_user_boosts set (security_invoker = on);

-- Le solde ne peut jamais être négatif
alter table public.profiles
  add constraint profiles_coins_nonneg check (coins >= 0);

-- Lien profiles.level -> levels.level (nécessaire pour les jointures
-- levels!profiles_level_fkey utilisées dans les routes API)
alter table public.profiles
  add constraint profiles_level_fkey foreign key (level) references public.levels(level);

-- ------------------------------------------------------------
-- 2. DÉPENSE ATOMIQUE DE COINS (anti double-dépense)
-- ------------------------------------------------------------
create or replace function public.spend_coins(
  p_user_id uuid,
  p_amount bigint,
  p_type text,
  p_description text,
  p_metadata jsonb default '{}'
)
returns boolean language plpgsql security definer as $$
declare
  v_rows int;
begin
  if p_amount <= 0 then
    return false;
  end if;

  update public.profiles
  set coins = coins - p_amount
  where id = p_user_id and coins >= p_amount;

  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    return false;
  end if;

  insert into public.transactions (user_id, type, amount, xp_earned, description, metadata)
  values (p_user_id, p_type, -p_amount, 0, p_description, p_metadata);

  return true;
end;
$$;

revoke execute on function public.spend_coins(uuid, bigint, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.spend_coins(uuid, bigint, text, text, jsonb) to service_role;

-- ------------------------------------------------------------
-- 3. PTC
-- ------------------------------------------------------------
create table public.ptc_ads (
  id uuid primary key default uuid_generate_v4(),
  title text not null,
  url text not null,
  category text not null default 'general',
  duration_seconds int not null check (duration_seconds between 5 and 60),
  coins_reward int not null check (coins_reward > 0),
  xp_reward int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.ptc_sessions (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  ad_id uuid not null references public.ptc_ads(id) on delete cascade,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  coins_earned bigint not null default 0
);

create index on public.ptc_sessions(user_id, started_at desc);

-- Une seule complétion par utilisateur, par pub et par jour (UTC),
-- garantie au niveau de la base (même en cas de requêtes simultanées)
create unique index ptc_one_completion_per_day
  on public.ptc_sessions (user_id, ad_id, ((completed_at at time zone 'UTC')::date))
  where completed_at is not null;

-- ------------------------------------------------------------
-- 4. SHORTLINKS
-- ------------------------------------------------------------
create table public.shortlink_providers (
  slug text primary key,
  name text not null,
  api_url text not null,
  coins_reward int not null check (coins_reward > 0),
  xp_reward int not null default 0,
  min_seconds int not null default 20,
  daily_limit_per_user int not null default 5,
  active boolean not null default true
);

insert into public.shortlink_providers (slug, name, api_url, coins_reward, xp_reward, min_seconds, daily_limit_per_user) values
  ('exeio', 'exe.io', 'https://exe.io/api', 30, 15, 20, 5),
  ('fclc',  'fc.lc',  'https://fc.lc/api',  30, 15, 20, 5);

create table public.shortlink_sessions (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null references public.shortlink_providers(slug),
  token text not null unique,
  short_url text not null,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  coins_earned bigint not null default 0
);

create index on public.shortlink_sessions(user_id, provider, created_at desc);

-- ------------------------------------------------------------
-- 5. OFFERWALLS : événements reçus des réseaux (idempotence)
-- ------------------------------------------------------------
create table public.offer_events (
  id uuid primary key default uuid_generate_v4(),
  provider text not null,
  event_id text not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  coins bigint not null,
  created_at timestamptz not null default now(),
  unique (provider, event_id)
);

-- ------------------------------------------------------------
-- 6. RLS : aucun accès direct depuis le navigateur.
--    Tout passe par les routes API (service_role).
-- ------------------------------------------------------------
alter table public.ptc_ads enable row level security;
alter table public.ptc_sessions enable row level security;
alter table public.shortlink_providers enable row level security;
alter table public.shortlink_sessions enable row level security;
alter table public.offer_events enable row level security;

-- ------------------------------------------------------------
-- 7. PUBS D'EXEMPLE (désactivées : remplace par de vraies campagnes)
--    Pour tester en local : update public.ptc_ads set active = true;
-- ------------------------------------------------------------
insert into public.ptc_ads (title, url, category, duration_seconds, coins_reward, xp_reward, active) values
  ('Exemple — campagne crypto', 'https://example.com', 'crypto', 10, 10, 5, false),
  ('Exemple — campagne tech', 'https://example.com', 'tech', 15, 15, 8, false),
  ('Exemple — campagne gaming', 'https://example.com', 'gaming', 30, 30, 15, false);
