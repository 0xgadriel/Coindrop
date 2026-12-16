// lib/boosts.ts
import type { UserBoost, ActiveBoostSummary } from '@/types'

/**
 * Calcule les multiplicateurs effectifs depuis les boosts actifs d'un user.
 * Appelé côté serveur avant chaque crédit de coins.
 */
export function computeActiveBoosts(boosts: UserBoost[]): ActiveBoostSummary {
  const now = new Date()

  const active = boosts.filter(b => {
    if (!b.is_active) return false
    if (b.expires_at && new Date(b.expires_at) < now) return false
    return true
  })

  let faucetMult = 1.0
  let ptcMult = 1.0
  let xpMult = 1.0
  let cooldownPct = 1.0
  let extraClaims = 0

  for (const boost of active) {
    const val = boost.boost_value ?? 1.0
    switch (boost.boost_type) {
      case 'faucet_multiplier':
        faucetMult = Math.max(faucetMult, val)
        break
      case 'ptc_multiplier':
        ptcMult = Math.max(ptcMult, val)
        break
      case 'xp_multiplier':
        xpMult = Math.max(xpMult, val)
        break
      case 'all_multiplier':
        // s'applique à tout
        faucetMult = Math.max(faucetMult, val)
        ptcMult = Math.max(ptcMult, val)
        xpMult = Math.max(xpMult, val)
        break
      case 'cooldown_reducer':
        cooldownPct = Math.min(cooldownPct, val)
        break
      case 'extra_claims':
        extraClaims += val
        break
    }
  }

  return { faucet_multiplier: faucetMult, ptc_multiplier: ptcMult, xp_multiplier: xpMult, cooldown_pct: cooldownPct, extra_claims: extraClaims }
}

/**
 * Calcule le montant faucet de base (aléatoire) et applique les bonus de niveau + boosts.
 */
export function computeFaucetAmount(
  levelBonusPct: number,
  boostSummary: ActiveBoostSummary,
  streakDays: number
): { coins: number; xp: number; multiplier: number } {
  const base = Math.floor(Math.random() * 41) + 10 // 10–50 coins

  // Bonus niveau (%)
  const levelBonus = 1 + levelBonusPct / 100

  // Bonus streak (5% par jour de streak, max 50%)
  const streakBonus = 1 + Math.min(streakDays * 0.05, 0.5)

  // Boost item
  const boostMult = boostSummary.faucet_multiplier

  const multiplier = levelBonus * streakBonus * boostMult
  const coins = Math.floor(base * multiplier)
  const xp = Math.floor(coins * 0.5 * boostSummary.xp_multiplier)

  return { coins, xp, multiplier: Math.round(multiplier * 100) / 100 }
}

export const RARITY_COLORS: Record<string, { bg: string; text: string; label: string }> = {
  common:    { bg: '#D3D1C7', text: '#2C2C2A', label: 'Commun' },
  rare:      { bg: '#B5D4F4', text: '#042C53', label: 'Rare' },
  epic:      { bg: '#CECBF6', text: '#26215C', label: 'Épique' },
  legendary: { bg: '#FAC775', text: '#412402', label: 'Légendaire' },
  nft:       { bg: '#F4C0D1', text: '#4B1528', label: 'NFT' },
}
