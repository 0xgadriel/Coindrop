// app/api/faucet/claim/route.ts
import { createAdminSupabase, createServerSupabase } from '@/lib/supabase/server'
import { computeActiveBoosts, computeFaucetAmount } from '@/lib/boosts'
import { NextResponse } from 'next/server'
import { differenceInMinutes, differenceInCalendarDays, startOfDay } from 'date-fns'

const FAUCET_COOLDOWN_MINUTES = 60
const MIN_WITHDRAW_COINS = 5000

export async function POST(request: Request) {
  try {
    const supabase = createServerSupabase()
    const admin = createAdminSupabase()

    // Auth check
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })
    }

    // Body
    const body = await request.json().catch(() => ({}))
    const { captcha_token } = body

    // Vérification hCaptcha (optionnel en dev, obligatoire en prod)
    if (process.env.HCAPTCHA_SECRET && captcha_token) {
      const verif = await fetch('https://hcaptcha.com/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `secret=${process.env.HCAPTCHA_SECRET}&response=${captcha_token}`,
      })
      const verifData = await verif.json()
      if (!verifData.success) {
        return NextResponse.json({ error: 'Captcha invalide' }, { status: 400 })
      }
    }

    // Charger le profil
    const { data: profile, error: profileError } = await admin
      .from('profiles')
      .select('*, levels!profiles_level_fkey(*)')
      .eq('id', user.id)
      .single()

    if (profileError || !profile) {
      return NextResponse.json({ error: 'Profil introuvable' }, { status: 404 })
    }

    // Vérifier le dernier claim
    const { data: lastClaim } = await admin
      .from('faucet_claims')
      .select('claimed_at')
      .eq('user_id', user.id)
      .order('claimed_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (lastClaim) {
      const minutesSinceLast = differenceInMinutes(new Date(), new Date(lastClaim.claimed_at))
      if (minutesSinceLast < FAUCET_COOLDOWN_MINUTES) {
        const waitMinutes = FAUCET_COOLDOWN_MINUTES - minutesSinceLast
        return NextResponse.json({
          error: 'Trop tôt',
          wait_minutes: waitMinutes,
          next_claim_at: new Date(new Date(lastClaim.claimed_at).getTime() + FAUCET_COOLDOWN_MINUTES * 60000).toISOString()
        }, { status: 429 })
      }
    }

    // Boosts actifs
    const { data: boostsRaw } = await admin
      .from('active_user_boosts')
      .select('*')
      .eq('user_id', user.id)

    const boostSummary = computeActiveBoosts(boostsRaw ?? [])

    // Mise à jour streak
    let newStreak = 1
    if (profile.streak_last_claim) {
      const daysSinceLastClaim = differenceInCalendarDays(
        startOfDay(new Date()),
        startOfDay(new Date(profile.streak_last_claim))
      )
      if (daysSinceLastClaim === 1) {
        newStreak = (profile.streak_days ?? 0) + 1
      } else if (daysSinceLastClaim === 0) {
        newStreak = profile.streak_days ?? 1
      }
    }

    // Calcul du montant
    const levelInfo = profile.levels
    const { coins, xp, multiplier } = computeFaucetAmount(
      levelInfo?.faucet_bonus_pct ?? 0,
      boostSummary,
      newStreak
    )

    // IP hash (optionnel anti-multi-compte)
    const ip = request.headers.get('x-forwarded-for') ?? ''
    const ipHash = ip ? Buffer.from(ip).toString('base64') : null

    // Enregistrer le claim
    await admin.from('faucet_claims').insert({
      user_id: user.id,
      coins_earned: coins,
      xp_earned: xp,
      boost_multiplier: multiplier,
      ip_hash: ipHash,
      captcha_verified: !!captcha_token,
    })

    // Mettre à jour le streak
    await admin.from('profiles').update({
      streak_days: newStreak,
      streak_last_claim: new Date().toISOString().split('T')[0],
    }).eq('id', user.id)

    // Créditer via la fonction sécurisée
    const { data: creditResult } = await admin.rpc('credit_user', {
      p_user_id: user.id,
      p_coins: coins,
      p_xp: xp,
      p_type: 'faucet',
      p_description: `Faucet claim (×${multiplier})`,
      p_metadata: { multiplier, streak: newStreak, boost_summary: boostSummary },
    })

    return NextResponse.json({
      success: true,
      coins_earned: coins,
      xp_earned: xp,
      multiplier,
      streak: newStreak,
      leveled_up: creditResult?.leveled_up ?? false,
      new_level: creditResult?.new_level,
      next_claim_at: new Date(Date.now() + FAUCET_COOLDOWN_MINUTES * 60000).toISOString(),
    })

  } catch (err) {
    console.error('[faucet/claim]', err)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
