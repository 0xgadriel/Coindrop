// app/api/ptc/list/route.ts
import { createAdminSupabase, createServerSupabase } from '@/lib/supabase/server'
import { utcDayStart } from '@/lib/utils'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const supabase = createServerSupabase()
    const admin = createAdminSupabase()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

    const dayStart = utcDayStart().toISOString()

    // Complétions du jour pour cet utilisateur
    const { data: doneToday } = await admin
      .from('ptc_sessions')
      .select('ad_id, coins_earned')
      .eq('user_id', user.id)
      .not('completed_at', 'is', null)
      .gte('completed_at', dayStart)

    const doneIds = new Set((doneToday ?? []).map(d => d.ad_id))
    const todayCoins = (doneToday ?? []).reduce((sum, d) => sum + (d.coins_earned ?? 0), 0)

    // L'URL de la pub n'est PAS envoyée ici : elle n'est donnée qu'au démarrage
    const { data: ads } = await admin
      .from('ptc_ads')
      .select('id, title, category, duration_seconds, coins_reward, xp_reward')
      .eq('active', true)
      .order('coins_reward', { ascending: false })
      .limit(50)

    const available = (ads ?? []).filter(a => !doneIds.has(a.id))

    return NextResponse.json({
      ads: available,
      stats: { today: doneIds.size, todayCoins, available: available.length },
    })
  } catch (err) {
    console.error('[ptc/list]', err)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
