// app/api/webhook/adgate/route.ts
//
// URL de postback à configurer chez Adgate Media (adapte les macros à ton dashboard) :
//   https://TON-SITE/api/webhook/adgate?secret=TON_SECRET&user_id={s1}&payout={payout}&transaction_id={tx_id}&offer_name={offer_name}
//
// "payout" est lu comme un montant en USD (revenu pour toi). L'utilisateur reçoit :
//   coins = payout × COINS_PER_USD × OFFER_USER_SHARE
// Exemple avec COINS_PER_USD=10000 et OFFER_USER_SHARE=0.6 : une offre à 1 $ rapporte 6 000 coins.
import { creditOffer, safeEqual } from '@/lib/offers'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)

  if (!safeEqual(searchParams.get('secret'), process.env.ADGATE_SECRET)) {
    return new NextResponse('FORBIDDEN', { status: 403 })
  }

  const userId = searchParams.get('user_id') ?? ''
  const payoutUsd = parseFloat(searchParams.get('payout') ?? '')
  const offerName = (searchParams.get('offer_name') ?? 'Offre').slice(0, 120)
  const eventId = searchParams.get('transaction_id') ?? ''

  const coinsPerUsd = parseFloat(process.env.COINS_PER_USD ?? '10000')
  const userShare = parseFloat(process.env.OFFER_USER_SHARE ?? '0.6')
  const coins = Math.floor(payoutUsd * coinsPerUsd * userShare)

  if (!eventId) return new NextResponse('MISSING_TRANSACTION_ID', { status: 400 })

  const result = await creditOffer({ provider: 'Adgate', eventId, userId, coins, name: offerName })

  switch (result) {
    case 'credited':
    case 'duplicate':
    case 'unknown_user':
      return new NextResponse('OK', { status: 200 })
    case 'invalid':
      return new NextResponse('INVALID', { status: 400 })
    default:
      return new NextResponse('ERROR', { status: 500 })
  }
}
