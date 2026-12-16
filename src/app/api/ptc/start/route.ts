// app/api/ptc/start/route.ts
// Démarre une session de visionnage : l'heure de début est enregistrée côté
// serveur, c'est elle qui sert à valider la durée (pas le timer du navigateur).
import { createAdminSupabase, createServerSupabase } from '@/lib/supabase/server'
import { UUID_RE, utcDayStart } from '@/lib/utils'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  try {
    const supabase = createServerSupabase()
    const admin = createAdminSupabase()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

    const { ad_id } = await request.json().catch(() => ({}))
    if (typeof ad_id !== 'string' || !UUID_RE.test(ad_id)) {
      return NextResponse.json({ error: 'ad_id invalide' }, { status: 400 })
    }

    const { data: ad } = await admin
      .from('ptc_ads')
      .select('id, url, duration_seconds, title')
      .eq('id', ad_id)
      .eq('active', true)
      .maybeSingle()

    if (!ad) return NextResponse.json({ error: 'Publicité introuvable' }, { status: 404 })

    // Déjà complétée aujourd'hui ?
    const { count } = await admin
      .from('ptc_sessions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('ad_id', ad_id)
      .not('completed_at', 'is', null)
      .gte('completed_at', utcDayStart().toISOString())

    if ((count ?? 0) > 0) {
      return NextResponse.json({ error: 'Déjà vue aujourd\'hui' }, { status: 400 })
    }

    const { data: session, error } = await admin
      .from('ptc_sessions')
      .insert({ user_id: user.id, ad_id })
      .select('id, started_at')
      .single()

    if (error || !session) {
      console.error('[ptc/start]', error)
      return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
    }

    return NextResponse.json({
      session_id: session.id,
      started_at: session.started_at,
      url: ad.url,
      duration_seconds: ad.duration_seconds,
    })
  } catch (err) {
    console.error('[ptc/start]', err)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
