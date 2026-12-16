// app/api/ptc/complete/route.ts
import { createAdminSupabase, createServerSupabase } from '@/lib/supabase/server'
import { computeActiveBoosts } from '@/lib/boosts'
import { UUID_RE } from '@/lib/utils'
import { NextResponse } from 'next/server'

const MAX_SESSION_MS = 15 * 60 * 1000 // une session expire après 15 minutes

export async function POST(request: Request) {
  try {
    const supabase = createServerSupabase()
    const admin = createAdminSupabase()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

    const { session_id } = await request.json().catch(() => ({}))
    if (typeof session_id !== 'string' || !UUID_RE.test(session_id)) {
      return NextResponse.json({ error: 'session_id invalide' }, { status: 400 })
    }

    const { data: session } = await admin
      .from('ptc_sessions')
      .select('id, ad_id, started_at, completed_at, ptc_ads(title, duration_seconds, coins_reward, xp_reward)')
      .eq('id', session_id)
      .eq('user_id', user.id)
      .maybeSingle()

    const ad = (session as any)?.ptc_ads
    if (!session || !ad) return NextResponse.json({ error: 'Session introuvable' }, { status: 404 })
    if (session.completed_at) return NextResponse.json({ error: 'Déjà réclamée' }, { status: 400 })

    // Validation du temps côté serveur (tolérance de 1 s pour la latence)
    const elapsedMs = Date.now() - new Date(session.started_at).getTime()
    if (elapsedMs > MAX_SESSION_MS) {
      return NextResponse.json({ error: 'Session expirée, relancez la publicité' }, { status: 400 })
    }
    const remainingMs = ad.duration_seconds * 1000 - 1000 - elapsedMs
    if (remainingMs > 0) {
      return NextResponse.json({
        error: 'Durée minimale non atteinte',
        wait_seconds: Math.ceil(remainingMs / 1000),
      }, { status: 400 })
    }

    // Marque la session comme complétée (verrou : une seule requête peut réussir).
    // L'index unique du schéma bloque aussi une 2e complétion de la même pub le même jour.
    const { data: locked, error: lockError } = await admin
      .from('ptc_sessions')
      .update({ completed_at: new Date().toISOString() })
      .eq('id', session_id)
      .is('completed_at', null)
      .select('id')

    if (lockError?.code === '23505') {
      return NextResponse.json({ error: 'Déjà vue aujourd\'hui' }, { status: 400 })
    }
    if (lockError || !locked || locked.length === 0) {
      return NextResponse.json({ error: 'Déjà réclamée' }, { status: 400 })
    }

    // Gains : bonus de niveau + boosts
    const [{ data: boostsRaw }, { data: profile }] = await Promise.all([
      admin.from('active_user_boosts').select('*').eq('user_id', user.id),
      admin.from('profiles').select('levels!profiles_level_fkey(ptc_bonus_pct)').eq('id', user.id).single(),
    ])

    const boosts = computeActiveBoosts(boostsRaw ?? [])
    const levelBonus = 1 + (((profile as any)?.levels?.ptc_bonus_pct ?? 0) / 100)
    const coins = Math.floor(ad.coins_reward * boosts.ptc_multiplier * levelBonus)
    const xp = Math.floor(ad.xp_reward * boosts.xp_multiplier)

    const { data: credit, error: creditError } = await admin.rpc('credit_user', {
      p_user_id: user.id,
      p_coins: coins,
      p_xp: xp,
      p_type: 'ptc',
      p_description: `PTC — ${ad.title}`.slice(0, 200),
      p_metadata: { ad_id: session.ad_id, session_id },
    })

    if (creditError) {
      console.error('[ptc/complete] credit', creditError)
      // On rouvre la session pour que l'utilisateur puisse réessayer
      await admin.from('ptc_sessions').update({ completed_at: null }).eq('id', session_id)
      return NextResponse.json({ error: 'Erreur de crédit, réessayez' }, { status: 500 })
    }

    await admin.from('ptc_sessions').update({ coins_earned: coins }).eq('id', session_id)

    return NextResponse.json({
      success: true,
      coins_earned: coins,
      xp_earned: xp,
      leveled_up: credit?.leveled_up ?? false,
      new_level: credit?.new_level,
    })
  } catch (err) {
    console.error('[ptc/complete]', err)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
