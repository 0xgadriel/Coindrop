// app/api/shortlinks/start/route.ts
// Crée un lien raccourci unique pour l'utilisateur. La destination contient
// un jeton secret : seul quelqu'un qui a traversé le shortlink peut le voir.
import { createAdminSupabase, createServerSupabase } from '@/lib/supabase/server'
import { shortenUrl } from '@/lib/shortlinks'
import { utcDayStart } from '@/lib/utils'
import { NextResponse } from 'next/server'
import { randomUUID } from 'crypto'

export async function POST(request: Request) {
  try {
    const supabase = createServerSupabase()
    const admin = createAdminSupabase()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

    const { provider } = await request.json().catch(() => ({}))
    if (typeof provider !== 'string') {
      return NextResponse.json({ error: 'provider requis' }, { status: 400 })
    }

    const { data: prov } = await admin
      .from('shortlink_providers')
      .select('*')
      .eq('slug', provider)
      .eq('active', true)
      .maybeSingle()

    if (!prov) return NextResponse.json({ error: 'Fournisseur introuvable' }, { status: 404 })

    // Limite quotidienne
    const { count } = await admin
      .from('shortlink_sessions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('provider', provider)
      .not('completed_at', 'is', null)
      .gte('completed_at', utcDayStart().toISOString())

    if ((count ?? 0) >= prov.daily_limit_per_user) {
      return NextResponse.json({ error: 'Limite quotidienne atteinte pour ce fournisseur' }, { status: 429 })
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL
    if (!appUrl) {
      console.error('[shortlinks/start] NEXT_PUBLIC_APP_URL manquant')
      return NextResponse.json({ error: 'Configuration serveur incomplète' }, { status: 500 })
    }

    const token = randomUUID().replace(/-/g, '')
    const destination = `${appUrl.replace(/\/$/, '')}/shortlinks/verify?token=${token}`
    const shortUrl = await shortenUrl(provider, prov.api_url, destination)

    if (!shortUrl) {
      return NextResponse.json({ error: 'Le fournisseur ne répond pas, réessayez plus tard' }, { status: 502 })
    }

    const { error } = await admin
      .from('shortlink_sessions')
      .insert({ user_id: user.id, provider, token, short_url: shortUrl })

    if (error) {
      console.error('[shortlinks/start]', error)
      return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
    }

    // Le jeton n'est volontairement jamais renvoyé au navigateur
    return NextResponse.json({ short_url: shortUrl, min_seconds: prov.min_seconds })
  } catch (err) {
    console.error('[shortlinks/start]', err)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
