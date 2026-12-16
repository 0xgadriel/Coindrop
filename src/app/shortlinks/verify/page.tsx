'use client'
// Page d'arrivée après un shortlink : valide le jeton et crédite les coins.
import { Suspense, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'

type State =
  | { status: 'loading' }
  | { status: 'success'; coins: number; leveledUp: boolean; level?: number }
  | { status: 'error'; message: string }

function Verify() {
  const params = useSearchParams()
  const token = params.get('token')
  const [state, setState] = useState<State>({ status: 'loading' })
  const sent = useRef(false) // évite le double appel du mode strict en dev

  useEffect(() => {
    if (sent.current) return
    sent.current = true

    if (!token) {
      setState({ status: 'error', message: 'Jeton manquant.' })
      return
    }

    fetch('/api/shortlinks/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
      .then(async res => {
        const data = await res.json()
        if (!res.ok) setState({ status: 'error', message: data.error ?? 'Erreur' })
        else setState({ status: 'success', coins: data.coins_earned, leveledUp: data.leveled_up, level: data.new_level })
      })
      .catch(() => setState({ status: 'error', message: 'Erreur réseau' }))
  }, [token])

  return (
    <div style={s.page}>
      <div style={s.card}>
        {state.status === 'loading' && (
          <>
            <div style={s.icon}>⏳</div>
            <h1 style={s.title}>Validation en cours…</h1>
          </>
        )}
        {state.status === 'success' && (
          <>
            <div style={s.icon}>🎉</div>
            <h1 style={s.title}>+{state.coins} coins !</h1>
            {state.leveledUp && <p style={s.sub}>Niveau {state.level} atteint 🏆</p>}
            <a href="/shortlinks" style={s.btn}>Continuer</a>
          </>
        )}
        {state.status === 'error' && (
          <>
            <div style={s.icon}>⚠️</div>
            <h1 style={s.title}>Impossible de valider</h1>
            <p style={s.sub}>{state.message}</p>
            <a href="/shortlinks" style={s.btn}>Retour aux shortlinks</a>
          </>
        )}
      </div>
    </div>
  )
}

export default function VerifyPage() {
  return (
    <Suspense fallback={null}>
      <Verify />
    </Suspense>
  )
}

const s: Record<string, React.CSSProperties> = {
  page: { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F8F7FF', padding: 24 },
  card: { background: '#fff', border: '0.5px solid #e5e3f7', borderRadius: 16, padding: '40px 36px', maxWidth: 380, width: '100%', textAlign: 'center' },
  icon: { fontSize: 44, marginBottom: 12 },
  title: { fontSize: 22, fontWeight: 700, color: '#1a1a2e', marginBottom: 8 },
  sub: { fontSize: 14, color: '#6b7280', marginBottom: 16 },
  btn: { display: 'inline-block', marginTop: 12, background: '#534AB7', color: '#fff', textDecoration: 'none', borderRadius: 10, padding: '11px 22px', fontSize: 14, fontWeight: 600 },
}
