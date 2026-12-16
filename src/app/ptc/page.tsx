'use client'
import { useEffect, useRef, useState } from 'react'
import AppLayout from '@/components/layout/AppLayout'
import { PageHeader, Card, Badge, StatGrid, StatCard, PrimaryButton, EmptyState } from '@/components/ui'
import { useAppStore } from '@/lib/store'
import toast, { Toaster } from 'react-hot-toast'

interface Ad {
  id: string
  title: string
  duration_seconds: number
  coins_reward: number
  xp_reward: number
  category: string
}

interface Active {
  ad: Ad
  sessionId: string
  endsAt: number // timestamp ms
}

export default function PTCPage() {
  const [ads, setAds] = useState<Ad[]>([])
  const [loading, setLoading] = useState(true)
  const [active, setActive] = useState<Active | null>(null)
  const [remaining, setRemaining] = useState(0)
  const [starting, setStarting] = useState(false)
  const [claiming, setClaiming] = useState(false)
  const [stats, setStats] = useState({ today: 0, todayCoins: 0, available: 0 })
  const updateCoins = useAppStore(s => s.updateCoins)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    fetch('/api/ptc/list')
      .then(r => r.json())
      .then(d => {
        setAds(d.ads ?? [])
        if (d.stats) setStats(d.stats)
        setLoading(false)
      })
      .catch(() => setLoading(false))
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [])

  // Le compte à rebours se base sur l'heure de fin (robuste si l'onglet est en arrière-plan)
  useEffect(() => {
    if (!active) return
    const tick = () => setRemaining(Math.max(0, Math.ceil((active.endsAt - Date.now()) / 1000)))
    tick()
    timerRef.current = setInterval(tick, 500)
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [active])

  async function startAd(ad: Ad) {
    if (active || starting) return
    setStarting(true)
    // On ouvre l'onglet tout de suite (dans le clic) pour éviter le blocage des popups
    const tab = window.open('about:blank', '_blank')
    try {
      const res = await fetch('/api/ptc/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ad_id: ad.id }),
      })
      const data = await res.json()
      if (!res.ok) {
        tab?.close()
        toast.error(data.error ?? 'Erreur')
        return
      }
      if (tab) {
        tab.opener = null
        tab.location.href = data.url
      }
      setActive({
        ad,
        sessionId: data.session_id,
        endsAt: Date.now() + data.duration_seconds * 1000,
      })
    } catch {
      tab?.close()
      toast.error('Erreur réseau')
    } finally {
      setStarting(false)
    }
  }

  async function claim() {
    if (!active || remaining > 0 || claiming) return
    setClaiming(true)
    try {
      const res = await fetch('/api/ptc/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: active.sessionId }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error ?? 'Erreur')
        if (data.wait_seconds) {
          setActive({ ...active, endsAt: Date.now() + data.wait_seconds * 1000 })
        } else {
          setActive(null)
        }
        return
      }
      toast.success(`+${data.coins_earned} coins !`)
      if (data.leveled_up) toast.success(`🎉 Niveau ${data.new_level} atteint !`)
      updateCoins(data.coins_earned)
      setAds(prev => prev.filter(a => a.id !== active.ad.id))
      setStats(prev => ({
        today: prev.today + 1,
        todayCoins: prev.todayCoins + data.coins_earned,
        available: Math.max(0, prev.available - 1),
      }))
      setActive(null)
    } finally {
      setClaiming(false)
    }
  }

  const done = active && remaining === 0

  return (
    <AppLayout>
      <Toaster position="top-right" />
      <PageHeader title="📺 PTC — Publicités rémunérées" subtitle="Regardez des pubs et gagnez des coins" />

      <StatGrid>
        <StatCard icon="📺" label="Vues aujourd'hui" value={String(stats.today)} />
        <StatCard icon="🪙" label="Coins gagnés aujourd'hui" value={stats.todayCoins.toLocaleString('fr')} />
        <StatCard icon="✅" label="Pubs disponibles" value={String(stats.available)} />
      </StatGrid>

      {active && (
        <Card style={{ marginBottom: 20, border: '2px solid #CECBF6' }}>
          <div style={{ textAlign: 'center', padding: '12px 0' }}>
            <div style={{ fontSize: 13, color: '#9ca3af', marginBottom: 8 }}>Publicité en cours</div>
            <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 16 }}>{active.ad.title}</div>

            {!done ? (
              <>
                <div style={{ fontSize: 48, fontWeight: 700, color: '#534AB7', fontVariantNumeric: 'tabular-nums' }}>
                  {remaining}s
                </div>
                <div style={{ fontSize: 13, color: '#9ca3af', marginTop: 4 }}>Gardez l&apos;onglet de la pub ouvert</div>
                <div style={{ margin: '16px auto', maxWidth: 200, height: 6, background: '#F0EFFE', borderRadius: 10, overflow: 'hidden' }}>
                  <div style={{
                    height: '100%', background: '#534AB7', borderRadius: 10,
                    width: `${((active.ad.duration_seconds - remaining) / active.ad.duration_seconds) * 100}%`,
                    transition: 'width 0.5s linear',
                  }} />
                </div>
                <button onClick={() => setActive(null)} style={{ fontSize: 12, color: '#9ca3af', background: 'none', border: 'none', cursor: 'pointer' }}>
                  Annuler
                </button>
              </>
            ) : (
              <div>
                <div style={{ fontSize: 36, marginBottom: 8 }}>✅</div>
                <div style={{ fontSize: 15, fontWeight: 600, color: '#0F6E56', marginBottom: 16 }}>Temps écoulé !</div>
                <PrimaryButton onClick={claim} disabled={claiming} style={{ width: '100%', maxWidth: 240 }}>
                  {claiming ? 'Validation…' : 'Réclamer mes coins'}
                </PrimaryButton>
              </div>
            )}
          </div>
        </Card>
      )}

      {loading ? (
        <EmptyState icon="⏳" title="Chargement des publicités…" />
      ) : ads.length === 0 ? (
        <EmptyState icon="📭" title="Aucune publicité disponible" sub="Revenez demain ou essayez les Offerwalls." />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14 }}>
          {ads.map(ad => (
            <AdCard key={ad.id} ad={ad} disabled={!!active || starting} onStart={() => startAd(ad)} />
          ))}
        </div>
      )}
    </AppLayout>
  )
}

const CATEGORY_COLORS: Record<string, 'purple' | 'green' | 'amber' | 'blue' | 'gray'> = {
  tech: 'blue', finance: 'green', gaming: 'purple', general: 'gray', crypto: 'amber',
}

function AdCard({ ad, disabled, onStart }: { ad: Ad; disabled: boolean; onStart: () => void }) {
  return (
    <Card style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Badge label={ad.category} color={CATEGORY_COLORS[ad.category] ?? 'gray'} />
        <span style={{ fontSize: 11, color: '#9ca3af' }}>{ad.duration_seconds}s</span>
      </div>
      <div style={{ fontSize: 14, fontWeight: 600, color: '#1a1a2e', lineHeight: 1.4 }}>{ad.title}</div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
        <div>
          <span style={{ fontSize: 18, fontWeight: 700, color: '#534AB7' }}>{ad.coins_reward}</span>
          <span style={{ fontSize: 12, color: '#9ca3af', marginLeft: 4 }}>coins</span>
        </div>
        <PrimaryButton onClick={onStart} disabled={disabled} style={{ padding: '8px 16px', fontSize: 13 }}>
          Regarder →
        </PrimaryButton>
      </div>
    </Card>
  )
}
