// ============================================================
// TYPES GLOBAUX - CoinDrop
// ============================================================

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary' | 'nft'
export type BoostType = 'faucet_multiplier' | 'ptc_multiplier' | 'xp_multiplier' | 'all_multiplier' | 'cooldown_reducer' | 'extra_claims'
export type TransactionType = 'faucet' | 'ptc' | 'offer' | 'shortlink' | 'bonus' | 'boost_purchase' | 'withdrawal' | 'referral' | 'level_reward' | 'admin'
export type WithdrawalStatus = 'pending' | 'processing' | 'completed' | 'rejected'

export interface Level {
  level: number
  xp_required: number
  title: string
  faucet_bonus_pct: number
  ptc_bonus_pct: number
  max_faucet_claims_per_day: number
  badge_color: string
  badge_icon: string
}

export interface Profile {
  id: string
  username: string | null
  avatar_url: string | null
  coins: number
  xp: number
  level: number
  streak_days: number
  streak_last_claim: string | null
  total_earned: number
  total_withdrawn: number
  referral_code: string
  referred_by: string | null
  wallet_address: string | null
  created_at: string
  updated_at: string
}

export interface ProfileWithLevel extends Profile {
  level_info: Level
  next_level_info: Level | null
  xp_progress_pct: number
}

export interface BoostTypeDef {
  id: string
  slug: string
  name: string
  description: string
  icon: string
  rarity: Rarity
  boost_type: BoostType
  boost_value: number
  duration_minutes: number | null
  price_coins: number | null
  price_usd: number | null
  is_nft: boolean
  nft_contract: string | null
  nft_chain: string | null
  max_stack: number
  active: boolean
}

export interface UserBoost {
  id: string
  user_id: string
  boost_type_id: string
  acquired_at: string
  expires_at: string | null
  is_active: boolean
  nft_token_id: string | null
  nft_contract: string | null
  source: 'shop' | 'nft' | 'reward' | 'admin' | 'referral'
  // joined
  name?: string
  description?: string
  icon?: string
  rarity?: Rarity
  boost_type?: BoostType
  boost_value?: number
  is_nft?: boolean
}

export interface Transaction {
  id: string
  user_id: string
  type: TransactionType
  amount: number
  xp_earned: number
  description: string | null
  metadata: Record<string, unknown>
  created_at: string
}

export interface FaucetClaim {
  id: string
  user_id: string
  claimed_at: string
  coins_earned: number
  xp_earned: number
  boost_multiplier: number
}

export interface Withdrawal {
  id: string
  user_id: string
  coins_amount: number
  usd_amount: number | null
  crypto_amount: number | null
  crypto_symbol: string | null
  crypto_rate: number | null
  wallet_address: string
  status: WithdrawalStatus
  tx_hash: string | null
  payment_provider: string
  requested_at: string
  processed_at: string | null
}

export interface LeaderboardEntry {
  id: string
  username: string | null
  avatar_url: string | null
  level: number
  coins: number
  total_earned: number
  level_title: string
  badge_icon: string
  badge_color: string
  rank: number
}

// Réponse de l'API credit_user
export interface CreditResult {
  coins_added: number
  xp_added: number
  leveled_up: boolean
  new_level: number
}

// Calculs de boost en runtime
export interface ActiveBoostSummary {
  faucet_multiplier: number
  ptc_multiplier: number
  xp_multiplier: number
  cooldown_pct: number  // 1.0 = normal, 0.5 = moitié
  extra_claims: number
}
