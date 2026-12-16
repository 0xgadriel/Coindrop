// app/api/shortlinks/list/route.ts
import { createAdminSupabase, createServerSupabase } from '@/lib/supabase/server'
import { providerHasKey } from '@/lib/shortlinks'
import { utcDayStart } from '@/lib/utils'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const supabase = createServerSupabase()
    const admin = createAdminSupabase()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

    const { data: providers } = await admin
      .from('shortlink_providers')
      .select('slug, name, coins_reward, xp_reward, min_seconds, daily_limit_per_user')
      .eq('active', true)

    const { data: doneToday } = await admin
      .from('shortlink_sessions')
      .select('provider, coins_earned')
      .eq('user_id', user.id)
      .not('completed_at', 'is', null)
      .gte('completed_at', utcDayStart().toISOString())

    const doneByProvider: Record<string, number> = {}
    let todayCoins = 0
    for (const d of doneToday ?? []) {
      doneByProvider[d.provider] = (doneByProvider[d.provider] ?? 0) + 1
      todayCoins += d.coins_earned ?? 0
    }

    // Un fournisseur sans clé API configurée n'est pas proposé
    const list = (providers ?? [])
      .filter(p => providerHasKey(p.slug))
      .map(p => ({
        ...p,
        done_today: doneByProvider[p.slug] ?? 0,
        remaining: Math.max(0, p.daily_limit_per_user - (doneByProvider[p.slug] ?? 0)),
      }))

    return NextResponse.json({
      providers: list,
      stats: { today: doneToday?.length ?? 0, todayCoins },
    })
  } catch (err) {
    console.error('[shortlinks/list]', err)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
