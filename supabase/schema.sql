-- ============================================================
-- COINDROP - Schéma complet Supabase
-- Exécuter dans Supabase SQL Editor
-- ============================================================

-- Extension UUID
create extension if not exists "uuid-ossp";

-- ============================================================
-- TABLE: profiles (liée à auth.users de Supabase)
-- ============================================================
create table public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  username text unique,
  avatar_url text,
  coins bigint not null default 0,
  xp bigint not null default 0,
  level int not null default 1,
  streak_days int not null default 0,
  streak_last_claim date,
  total_earned bigint not null default 0,
  total_withdrawn bigint not null default 0,
  referral_code text unique default upper(substr(md5(random()::text), 1, 8)),
  referred_by uuid references public.profiles(id),
  wallet_address text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================
-- TABLE: levels (configuration des niveaux)
-- ============================================================
create table public.levels (
  level int primary key,
  xp_required bigint not null,
  title text not null,
  faucet_bonus_pct int not null default 0,
  ptc_bonus_pct int not null default 0,
  max_faucet_claims_per_day int not null default 24,
  badge_color text not null default '#534AB7',
  badge_icon text not null default 'ti-star'
);

insert into public.levels (level, xp_required, title, faucet_bonus_pct, ptc_bonus_pct, max_faucet_claims_per_day, badge_color, badge_icon) values
  (1,      0,       'Débutant',    0,   0,  24, '#888780', 'ti-seedling'),
  (2,    500,       'Apprenti',    5,   5,  24, '#1D9E75', 'ti-leaf'),
  (3,   1500,       'Régulier',   10,  10,  24, '#378ADD', 'ti-droplet'),
  (4,   3500,       'Actif',      15,  15,  48, '#534AB7', 'ti-bolt'),
  (5,   7500,       'Avancé',     20,  20,  48, '#D4537E', 'ti-flame'),
  (6,  15000,       'Expert',     25,  25,  48, '#BA7517', 'ti-crown'),
  (7,  30000,       'Maître',     35,  30,  72, '#D85A30', 'ti-diamond'),
  (8,  60000,       'Légendaire', 50,  40,  72, '#E24B4A', 'ti-trophy'),
  (9, 120000,       'Mythique',   75,  50,  96, '#7F77DD', 'ti-sparkles'),
  (10,250000,       'Dieu Faucet',100, 75,  96, '#FAC775', 'ti-stars');

-- ============================================================
-- TABLE: boost_types (catalogue des boosts)
-- ============================================================
create table public.boost_types (
  id uuid primary key default uuid_generate_v4(),
  slug text unique not null,
  name text not null,
  description text not null,
  icon text not null,
  rarity text not null check (rarity in ('common','rare','epic','legendary','nft')),
  boost_type text not null check (boost_type in ('faucet_multiplier','ptc_multiplier','xp_multiplier','all_multiplier','cooldown_reducer','extra_claims')),
  boost_value numeric not null,
  duration_minutes int,
  price_coins int,
  price_usd numeric,
  is_nft boolean not null default false,
  nft_contract text,
  nft_chain text,
  max_stack int not null default 1,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.boost_types (slug, name, description, icon, rarity, boost_type, boost_value, duration_minutes, price_coins, is_nft) values
  ('faucet_x2',     'Faucet ×2',        'Double les gains du faucet pendant 1h',    'ti-droplet',    'common',    'faucet_multiplier', 2.0,  60,   500,  false),
  ('faucet_x3',     'Faucet ×3',        'Triple les gains du faucet pendant 30 min', 'ti-droplet',   'rare',      'faucet_multiplier', 3.0,  30,   1200, false),
  ('xp_x2',         'XP Double',        'Double l''XP gagné pendant 2h',            'ti-star',       'common',    'xp_multiplier',     2.0,  120,  400,  false),
  ('all_x1_5',      'Boost Global ×1.5','Multiplie tous les gains ×1.5 pendant 2h', 'ti-bolt',       'epic',      'all_multiplier',    1.5,  120,  2500, false),
  ('all_x2',        'Boost Global ×2',  'Multiplie tous les gains ×2 pendant 1h',   'ti-bolt',       'epic',      'all_multiplier',    2.0,  60,   4000, false),
  ('cooldown_half', 'Turbo Faucet',     'Réduit le cooldown faucet de 50% (1h)',     'ti-clock',      'rare',      'cooldown_reducer',  0.5,  60,   1000, false),
  ('extra_claims',  '+5 Claims',        'Ajoute 5 claims faucet supplémentaires',    'ti-plus',       'common',    'extra_claims',      5.0,  null, 300,  false),
  ('nft_gold',      'NFT Gold Boost',   'Boost permanent ×2 tous gains (NFT)',       'ti-diamond',    'nft',       'all_multiplier',    2.0,  null, null, true),
  ('nft_platinum',  'NFT Platinum',     'Boost permanent ×3 + XP ×2 (NFT)',         'ti-crown',      'nft',       'all_multiplier',    3.0,  null, null, true),
  ('legendary_loot','Coffre Légendaire','Bonus aléatoire massif (500-5000 coins)',   'ti-package',    'legendary', 'faucet_multiplier', 1.0,  null, 5000, false);

-- ============================================================
-- TABLE: user_boosts (boosts actifs par utilisateur)
-- ============================================================
create table public.user_boosts (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  boost_type_id uuid not null references public.boost_types(id),
  acquired_at timestamptz not null default now(),
  expires_at timestamptz,
  is_active boolean not null default true,
  nft_token_id text,
  nft_contract text,
  source text not null default 'shop' check (source in ('shop','nft','reward','admin','referral'))
);

create index on public.user_boosts(user_id, is_active);

-- ============================================================
-- TABLE: transactions (historique de tous les mouvements)
-- ============================================================
create table public.transactions (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('faucet','ptc','offer','shortlink','bonus','boost_purchase','withdrawal','referral','level_reward','admin')),
  amount bigint not null,
  xp_earned bigint not null default 0,
  description text,
  metadata jsonb default '{}',
  created_at timestamptz not null default now()
);

create index on public.transactions(user_id, created_at desc);
create index on public.transactions(type, created_at desc);

-- ============================================================
-- TABLE: faucet_claims (anti-spam & historique)
-- ============================================================
create table public.faucet_claims (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  claimed_at timestamptz not null default now(),
  coins_earned bigint not null,
  xp_earned bigint not null,
  boost_multiplier numeric not null default 1.0,
  ip_hash text,
  captcha_verified boolean not null default false
);

create index on public.faucet_claims(user_id, claimed_at desc);

-- ============================================================
-- TABLE: withdrawals (demandes de retrait)
-- ============================================================
create table public.withdrawals (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  coins_amount bigint not null,
  usd_amount numeric,
  crypto_amount numeric,
  crypto_symbol text,
  crypto_rate numeric,
  wallet_address text not null,
  status text not null default 'pending' check (status in ('pending','processing','completed','rejected')),
  tx_hash text,
  payment_provider text default 'faucetpay',
  requested_at timestamptz not null default now(),
  processed_at timestamptz
);

-- ============================================================
-- FONCTIONS & TRIGGERS
-- ============================================================

-- Auto-créer un profil lors de l'inscription
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id, username, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Mise à jour updated_at automatique
create or replace function public.handle_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

-- Calcul automatique du niveau basé sur l'XP
create or replace function public.update_user_level(p_user_id uuid)
returns void language plpgsql security definer as $$
declare
  v_xp bigint;
  v_new_level int;
begin
  select xp into v_xp from public.profiles where id = p_user_id;
  
  select max(level) into v_new_level
  from public.levels
  where xp_required <= v_xp;

  update public.profiles set level = v_new_level where id = p_user_id;
end;
$$;

-- Crédit de coins + XP sécurisé
create or replace function public.credit_user(
  p_user_id uuid,
  p_coins bigint,
  p_xp bigint,
  p_type text,
  p_description text,
  p_metadata jsonb default '{}'
)
returns jsonb language plpgsql security definer as $$
declare
  v_old_level int;
  v_new_level int;
  v_result jsonb;
begin
  select level into v_old_level from public.profiles where id = p_user_id;

  update public.profiles
  set
    coins = coins + p_coins,
    xp = xp + p_xp,
    total_earned = total_earned + greatest(p_coins, 0)
  where id = p_user_id;

  insert into public.transactions (user_id, type, amount, xp_earned, description, metadata)
  values (p_user_id, p_type, p_coins, p_xp, p_description, p_metadata);

  perform public.update_user_level(p_user_id);

  select level into v_new_level from public.profiles where id = p_user_id;

  v_result = jsonb_build_object(
    'coins_added', p_coins,
    'xp_added', p_xp,
    'leveled_up', v_new_level > v_old_level,
    'new_level', v_new_level
  );

  return v_result;
end;
$$;

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
alter table public.profiles enable row level security;
alter table public.transactions enable row level security;
alter table public.faucet_claims enable row level security;
alter table public.user_boosts enable row level security;
alter table public.withdrawals enable row level security;

-- Profiles : chacun voit/modifie le sien
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id);
create policy "profiles_select_public" on public.profiles for select using (true);

-- Transactions : lecture seule pour l'user
create policy "transactions_select_own" on public.transactions for select using (auth.uid() = user_id);

-- Faucet claims : lecture seule
create policy "faucet_select_own" on public.faucet_claims for select using (auth.uid() = user_id);

-- Boosts : lecture seule
create policy "boosts_select_own" on public.user_boosts for select using (auth.uid() = user_id);

-- Retraits : lecture seule
create policy "withdrawals_select_own" on public.withdrawals for select using (auth.uid() = user_id);

-- Boost types & levels : lecture publique
alter table public.boost_types enable row level security;
alter table public.levels enable row level security;
create policy "boost_types_public" on public.boost_types for select using (true);
create policy "levels_public" on public.levels for select using (true);

-- ============================================================
-- VUES UTILES
-- ============================================================

-- Classement global
create or replace view public.leaderboard as
select
  p.id,
  p.username,
  p.avatar_url,
  p.level,
  p.coins,
  p.total_earned,
  l.title as level_title,
  l.badge_icon,
  l.badge_color,
  row_number() over (order by p.total_earned desc) as rank
from public.profiles p
join public.levels l on l.level = p.level;

-- Boosts actifs d'un user
create or replace view public.active_user_boosts as
select
  ub.*,
  bt.name,
  bt.description,
  bt.icon,
  bt.rarity,
  bt.boost_type,
  bt.boost_value,
  bt.is_nft
from public.user_boosts ub
join public.boost_types bt on bt.id = ub.boost_type_id
where ub.is_active = true
  and (ub.expires_at is null or ub.expires_at > now());
