'use client'
import { useEffect, useState } from 'react'
import AppLayout from '@/components/layout/AppLayout'
import { PageHeader, Card, Badge, StatGrid, StatCard, PrimaryButton, EmptyState } from '@/components/ui'
import toast, { Toaster } from 'react-hot-toast'

interface Provider {
  slug: string
  name: string
  coins_reward: number
  min_seconds: number
  daily_limit_per_user: number
  done_today: number
  remaining: number
}

const META: Record<string, { logo: string; color: string }> = {
  exeio: { logo: '⚡', color: '#F59E0B' },
  fclc:  { logo: '🔗', color: '#3B82F6' },
}

export default function ShortlinksPage() {
  const [providers, setProviders] = useState<Provider[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [stats, setStats] = useState({ today: 0, todayCoins: 0 })

  useEffect(() => {
    fetch('/api/shortlinks/list')
      .then(r => r.json())
      .then(d => {
        setProviders(d.providers ?? [])
        if (d.stats) setStats(d.stats)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  async function start(p: Provider) {
    if (busy || p.remaining <= 0) return
    setBusy(p.slug)
    // Onglet ouvert dans le clic pour éviter le blocage des popups
    const tab = window.open('about:blank', '_blank')
    try {
      const res = await fetch('/api/shortlinks/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: p.slug }),
      })
      const data = await res.json()
      if (!res.ok) {
        tab?.close()
        toast.error(data.error ?? 'Erreur')
        return
      }
      if (tab) {
        tab.opener = null
        tab.location.href = data.short_url
      }
      toast('Terminez le shortlink : vous serez crédité automatiquement à l\'arrivée.', { icon: '🔗', duration: 6000 })
    } catch {
      tab?.close()
      toast.error('Erreur réseau')
    } finally {
      setBusy(null)
    }
  }

  return (
    <AppLayout>
      <Toaster position="top-right" />
      <PageHeader title="🔗 Shortlinks" subtitle="Traversez un lien raccourci et gagnez des coins" />

      <StatGrid>
        <StatCard icon="🔗" label="Complétés aujourd'hui" value={String(stats.today)} />
        <StatCard icon="🪙" label="Coins gagnés" value={stats.todayCoins.toLocaleString('fr')} />
      </StatGrid>

      <div style={s.notice}>
        <span>📋</span>
        <span>
          Cliquez <strong>Démarrer</strong>, passez toutes les étapes du lien (captcha, attente), puis
          laissez la page finale se charger : vos coins sont crédités automatiquement.
        </span>
      </div>

      {loading ? (
        <EmptyState icon="⏳" title="Chargement…" />
      ) : providers.length === 0 ? (
        <EmptyState icon="🔗" title="Aucun shortlink disponible" sub="Les fournisseurs ne sont pas encore configurés." />
      ) : (
        <div style={s.grid}>
          {providers.map(p => {
            const meta = META[p.slug] ?? { logo: '🔗', color: '#9ca3af' }
            return (
              <Card key={p.slug} style={{ display: 'flex', flexDirection: 'column', gap: 10, opacity: p.remaining <= 0 ? 0.6 : 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ ...s.providerBadge, background: meta.color + '20', color: meta.color }}>
                    {meta.logo} {p.name}
                  </span>
                  <Badge label={`${p.done_today}/${p.daily_limit_per_user} aujourd'hui`} color={p.remaining > 0 ? 'purple' : 'green'} />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <span style={s.rewardVal}>{p.coins_reward}</span>
                    <span style={s.rewardLabel}> coins par lien</span>
                  </div>
                  <PrimaryButton
                    onClick={() => start(p)}
                    disabled={p.remaining <= 0 || busy !== null}
                    style={{ padding: '8px 16px', fontSize: 13 }}
                  >
                    {busy === p.slug ? 'Création…' : p.remaining <= 0 ? 'Limite atteinte' : 'Démarrer →'}
                  </PrimaryButton>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </AppLayout>
  )
}

const s: Record<string, React.CSSProperties> = {
  notice: { display: 'flex', alignItems: 'flex-start', gap: 10, background: '#FFF8E7', border: '0.5px solid #FAC775', borderRadius: 10, padding: '12px 16px', fontSize: 13, color: '#854F0B', marginBottom: 20 },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12 },
  providerBadge: { fontSize: 12, fontWeight: 600, padding: '3px 10px', borderRadius: 20 },
  rewardVal: { fontSize: 20, fontWeight: 700, color: '#534AB7' },
  rewardLabel: { fontSize: 12, color: '#9ca3af' },
}
