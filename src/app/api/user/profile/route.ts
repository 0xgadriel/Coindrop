// app/api/user/profile/route.ts
import { createAdminSupabase, createServerSupabase } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import type { ProfileWithLevel } from '@/types'

export async function GET() {
  try {
    const supabase = createServerSupabase()
    const admin = createAdminSupabase()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

    // Profil avec niveau actuel
    const { data: profile } = await admin
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()

    if (!profile) return NextResponse.json({ error: 'Profil introuvable' }, { status: 404 })

    // Niveau actuel et suivant
    const { data: levels } = await admin
      .from('levels')
      .select('*')
      .in('level', [profile.level, profile.level + 1])

    const currentLevel = levels?.find(l => l.level === profile.level)
    const nextLevel = levels?.find(l => l.level === profile.level + 1)

    // Progression XP
    const xpForCurrent = currentLevel?.xp_required ?? 0
    const xpForNext = nextLevel?.xp_required ?? null
    const xpProgress = xpForNext
      ? Math.round(((profile.xp - xpForCurrent) / (xpForNext - xpForCurrent)) * 100)
      : 100

    // Boosts actifs
    const { data: activeBoosts } = await admin
      .from('active_user_boosts')
      .select('*')
      .eq('user_id', user.id)

    // Dernières transactions
    const { data: transactions } = await admin
      .from('transactions')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20)

    // Prochain faucet
    const { data: lastClaim } = await admin
      .from('faucet_claims')
      .select('claimed_at')
      .eq('user_id', user.id)
      .order('claimed_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    const nextFaucetAt = lastClaim
      ? new Date(new Date(lastClaim.claimed_at).getTime() + 60 * 60000).toISOString()
      : null

    const profileWithLevel: ProfileWithLevel = {
      ...profile,
      level_info: currentLevel,
      next_level_info: nextLevel ?? null,
      xp_progress_pct: xpProgress,
    }

    return NextResponse.json({
      profile: profileWithLevel,
      active_boosts: activeBoosts ?? [],
      recent_transactions: transactions ?? [],
      next_faucet_at: nextFaucetAt,
    })

  } catch (err) {
    console.error('[user/profile]', err)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
