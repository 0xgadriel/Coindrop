// app/api/shortlinks/complete/route.ts
import { createAdminSupabase, createServerSupabase } from '@/lib/supabase/server'
import { computeActiveBoosts } from '@/lib/boosts'
import { utcDayStart } from '@/lib/utils'
import { NextResponse } from 'next/server'

const MAX_SESSION_MS = 60 * 60 * 1000 // le lien expire après 1 h

export async function POST(request: Request) {
  try {
    const supabase = createServerSupabase()
    const admin = createAdminSupabase()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

    const { token } = await request.json().catch(() => ({}))
    if (typeof token !== 'string' || !/^[0-9a-f]{32}$/.test(token)) {
      return NextResponse.json({ error: 'Jeton invalide' }, { status: 400 })
    }

    const { data: session } = await admin
      .from('shortlink_sessions')
      .select('id, provider, created_at, completed_at, shortlink_providers(name, coins_reward, xp_reward, min_seconds, daily_limit_per_user)')
      .eq('token', token)
      .eq('user_id', user.id)
      .maybeSingle()

    const prov = (session as any)?.shortlink_providers
    if (!session || !prov) return NextResponse.json({ error: 'Lien introuvable' }, { status: 404 })
    if (session.completed_at) return NextResponse.json({ error: 'Déjà réclamé' }, { status: 400 })

    const elapsedMs = Date.now() - new Date(session.created_at).getTime()
    if (elapsedMs > MAX_SESSION_MS) {
      return NextResponse.json({ error: 'Lien expiré, recommencez' }, { status: 400 })
    }
    if (elapsedMs < prov.min_seconds * 1000) {
      return NextResponse.json({ error: 'Complétion trop rapide, le shortlink doit être traversé en entier' }, { status: 400 })
    }

    // Limite quotidienne (revérifiée ici : on peut avoir démarré plusieurs liens d'un coup)
    const { count } = await admin
      .from('shortlink_sessions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('provider', session.provider)
      .not('completed_at', 'is', null)
      .gte('completed_at', utcDayStart().toISOString())

    if ((count ?? 0) >= prov.daily_limit_per_user) {
      return NextResponse.json({ error: 'Limite quotidienne atteinte' }, { status: 429 })
    }

    // Verrou : une seule requête peut marquer la session comme complétée
    const { data: locked } = await admin
      .from('shortlink_sessions')
      .update({ completed_at: new Date().toISOString() })
      .eq('id', session.id)
      .is('completed_at', null)
      .select('id')

    if (!locked || locked.length === 0) {
      return NextResponse.json({ error: 'Déjà réclamé' }, { status: 400 })
    }

    // Les boosts ne multiplient que l'XP ici (les boosts « faucet » / « PTC » ne concernent pas les shortlinks)
    const { data: boostsRaw } = await admin.from('active_user_boosts').select('*').eq('user_id', user.id)
    const boosts = computeActiveBoosts(boostsRaw ?? [])
    const coins = prov.coins_reward
    const xp = Math.floor(prov.xp_reward * boosts.xp_multiplier)

    const { data: credit, error: creditError } = await admin.rpc('credit_user', {
      p_user_id: user.id,
      p_coins: coins,
      p_xp: xp,
      p_type: 'shortlink',
      p_description: `Shortlink ${prov.name}`,
      p_metadata: { provider: session.provider, session_id: session.id },
    })

    if (creditError) {
      console.error('[shortlinks/complete] credit', creditError)
      await admin.from('shortlink_sessions').update({ completed_at: null }).eq('id', session.id)
      return NextResponse.json({ error: 'Erreur de crédit, réessayez' }, { status: 500 })
    }

    await admin.from('shortlink_sessions').update({ coins_earned: coins }).eq('id', session.id)

    return NextResponse.json({
      success: true,
      coins_earned: coins,
      xp_earned: xp,
      leveled_up: credit?.leveled_up ?? false,
      new_level: credit?.new_level,
    })
  } catch (err) {
    console.error('[shortlinks/complete]', err)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
