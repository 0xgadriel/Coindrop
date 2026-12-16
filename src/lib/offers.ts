// lib/offers.ts — logique commune aux webhooks d'offerwalls
import { createAdminSupabase } from '@/lib/supabase/server'
import { timingSafeEqual } from 'crypto'
import { UUID_RE } from '@/lib/utils'

/** Comparaison de secrets en temps constant */
export function safeEqual(a?: string | null, b?: string | null): boolean {
  if (!a || !b) return false
  const ba = Buffer.from(a)
  const bb = Buffer.from(b)
  if (ba.length !== bb.length) return false
  return timingSafeEqual(ba, bb)
}

export type CreditOfferStatus = 'credited' | 'duplicate' | 'invalid' | 'unknown_user' | 'error'

/**
 * Crédite une offre complétée, une seule fois par (provider, event_id).
 * L'insertion dans offer_events (contrainte unique) sert de verrou :
 * deux postbacks simultanés ne peuvent pas créditer deux fois.
 */
export async function creditOffer(params: {
  provider: string
  eventId: string
  userId: string
  coins: number
  name: string
}): Promise<CreditOfferStatus> {
  const { provider, eventId, userId, coins, name } = params

  if (!UUID_RE.test(userId) || !eventId || !Number.isFinite(coins) || coins <= 0) {
    return 'invalid'
  }

  const admin = createAdminSupabase()

  const { error: lockError } = await admin
    .from('offer_events')
    .insert({ provider, event_id: eventId, user_id: userId, coins })

  if (lockError) {
    if (lockError.code === '23505') return 'duplicate'
    if (lockError.code === '23503') return 'unknown_user'
    console.error('[creditOffer] lock', lockError)
    return 'error'
  }

  const xp = Math.floor(coins * 0.5)
  const { error: creditError } = await admin.rpc('credit_user', {
    p_user_id: userId,
    p_coins: coins,
    p_xp: xp,
    p_type: 'offer',
    p_description: `${provider} — ${name}`.slice(0, 200),
    p_metadata: { provider, event_id: eventId },
  })

  if (creditError) {
    // On libère le verrou pour que le réseau puisse réessayer son postback
    await admin.from('offer_events').delete().eq('provider', provider).eq('event_id', eventId)
    console.error('[creditOffer] credit', creditError)
    return 'error'
  }

  return 'credited'
}
