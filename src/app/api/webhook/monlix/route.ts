// app/api/webhook/monlix/route.ts
//
// URL de postback à configurer chez Monlix (adapte les noms de macros à ceux
// de ton dashboard Monlix, ils doivent correspondre aux paramètres lus ci-dessous) :
//   https://TON-SITE/api/webhook/monlix?secret=TON_SECRET&user_id={userId}&amount={amount}&transaction_id={transactionId}&offer_name={offerName}&status={status}
//
// MONLIX_COINS_PER_UNIT : combien de coins vaut 1 unité du paramètre "amount"
// (dépend de la monnaie virtuelle que tu as configurée chez Monlix).
import { creditOffer, safeEqual } from '@/lib/offers'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)

  if (!safeEqual(searchParams.get('secret'), process.env.MONLIX_SECRET)) {
    return new NextResponse('FORBIDDEN', { status: 403 })
  }

  // Si le réseau envoie un statut, seul « 1 » (complété) est crédité.
  // Les annulations (reversals) ne sont pas gérées dans cette version.
  const status = searchParams.get('status')
  if (status && status !== '1') return new NextResponse('IGNORED', { status: 200 })

  const userId = searchParams.get('user_id') ?? ''
  const amount = parseFloat(searchParams.get('amount') ?? '')
  const offerName = (searchParams.get('offer_name') ?? 'Offre').slice(0, 120)
  const eventId = searchParams.get('transaction_id') ?? ''

  const rate = parseFloat(process.env.MONLIX_COINS_PER_UNIT ?? '1')
  const coins = Math.floor(amount * rate)

  if (!eventId) return new NextResponse('MISSING_TRANSACTION_ID', { status: 400 })

  const result = await creditOffer({ provider: 'Monlix', eventId, userId, coins, name: offerName })

  switch (result) {
    case 'credited':
    case 'duplicate':
    case 'unknown_user': // 200 pour que le réseau ne réessaie pas indéfiniment
      return new NextResponse('OK', { status: 200 })
    case 'invalid':
      return new NextResponse('INVALID', { status: 400 })
    default:
      return new NextResponse('ERROR', { status: 500 }) // le réseau réessaiera
  }
}
