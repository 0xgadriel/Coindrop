// app/api/boost/purchase/route.ts
import { createAdminSupabase, createServerSupabase } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  try {
    const supabase = createServerSupabase()
    const admin = createAdminSupabase()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

    const { boost_slug } = await request.json()
    if (!boost_slug) return NextResponse.json({ error: 'boost_slug requis' }, { status: 400 })

    // Charger le boost type
    const { data: boostType } = await admin
      .from('boost_types')
      .select('*')
      .eq('slug', boost_slug)
      .eq('active', true)
      .single()

    if (!boostType) return NextResponse.json({ error: 'Boost introuvable' }, { status: 404 })
    if (boostType.is_nft) return NextResponse.json({ error: 'Ce boost est NFT uniquement' }, { status: 400 })
    if (!boostType.price_coins) return NextResponse.json({ error: 'Prix non défini' }, { status: 400 })

    // Charger le profil (coins)
    const { data: profile } = await admin
      .from('profiles')
      .select('coins')
      .eq('id', user.id)
      .single()

    if (!profile) return NextResponse.json({ error: 'Profil introuvable' }, { status: 404 })

    if (profile.coins < boostType.price_coins) {
      return NextResponse.json({
        error: 'Coins insuffisants',
        needed: boostType.price_coins,
        have: profile.coins,
      }, { status: 400 })
    }

    // Vérifier le max_stack
    if (boostType.max_stack > 0) {
      const { count } = await admin
        .from('user_boosts')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('boost_type_id', boostType.id)
        .eq('is_active', true)
        .gt('expires_at', new Date().toISOString())

      if ((count ?? 0) >= boostType.max_stack) {
        return NextResponse.json({ error: 'Stack max atteint pour ce boost' }, { status: 400 })
      }
    }

    // Calculer expires_at
    const expiresAt = boostType.duration_minutes
      ? new Date(Date.now() + boostType.duration_minutes * 60000).toISOString()
      : null

    // Déduire les coins + enregistrer la transaction, de façon atomique
    // (la fonction SQL refuse si le solde est insuffisant, même avec 2 achats simultanés)
    const { data: spent, error: spendError } = await admin.rpc('spend_coins', {
      p_user_id: user.id,
      p_amount: boostType.price_coins,
      p_type: 'boost_purchase',
      p_description: `Achat boost : ${boostType.name}`,
      p_metadata: { boost_slug, boost_id: boostType.id },
    })

    if (spendError) return NextResponse.json({ error: 'Erreur déduction coins' }, { status: 500 })
    if (!spent) return NextResponse.json({ error: 'Coins insuffisants' }, { status: 400 })

    // Activer le boost
    const { data: newBoost } = await admin
      .from('user_boosts')
      .insert({
        user_id: user.id,
        boost_type_id: boostType.id,
        expires_at: expiresAt,
        source: 'shop',
      })
      .select()
      .single()

    return NextResponse.json({
      success: true,
      boost: newBoost,
      coins_spent: boostType.price_coins,
      expires_at: expiresAt,
    })

  } catch (err) {
    console.error('[boost/purchase]', err)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
