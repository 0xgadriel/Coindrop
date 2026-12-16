'use client'
import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useAppStore } from '@/lib/store'
import { RARITY_COLORS } from '@/lib/boosts'
import toast, { Toaster } from 'react-hot-toast'
import type { ProfileWithLevel, UserBoost, Transaction } from '@/types'
import { formatDistanceToNow, format } from 'date-fns'
import { fr } from 'date-fns/locale'

export default function DashboardPage() {
  const { profile, activeBoosts, recentTransactions, setProfile, setActiveBoosts, setRecentTransactions, setLoading, updateCoins } = useAppStore()
  const [nextFaucetAt, setNextFaucetAt] = useState<Date | null>(null)
  const [faucetReady, setFaucetReady] = useState(false)
  const [claiming, setClaiming] = useState(false)
  const [countdown, setCountdown] = useState('')
  const [tab, setTab] = useState<'activity'|'boosts'>('activity')

  const loadProfile = useCallback(async () => {
    setLoading(true)
    const res = await fetch('/api/user/profile')
    if (!res.ok) return setLoading(false)
    const data = await res.json()
    setProfile(data.profile)
    setActiveBoosts(data.active_boosts)
    setRecentTransactions(data.recent_transactions)
    if (data.next_faucet_at) {
      const next = new Date(data.next_faucet_at)
      setNextFaucetAt(next)
      setFaucetReady(next <= new Date())
    } else {
      setFaucetReady(true)
    }
    setLoading(false)
  }, [setLoading, setProfile, setActiveBoosts, setRecentTransactions])

  useEffect(() => { loadProfile() }, [loadProfile])

  // Countdown timer
  useEffect(() => {
    const interval = setInterval(() => {
      if (!nextFaucetAt) return
      const now = new Date()
      if (nextFaucetAt <= now) {
        setFaucetReady(true)
        setCountdown('')
        return
      }
      const diff = nextFaucetAt.getTime() - now.getTime()
      const m = Math.floor(diff / 60000)
      const s = Math.floor((diff % 60000) / 1000)
      setCountdown(`${m}:${s.toString().padStart(2, '0')}`)
    }, 1000)
    return () => clearInterval(interval)
  }, [nextFaucetAt])

  async function claimFaucet() {
    if (!faucetReady || claiming) return
    setClaiming(true)
    try {
      const res = await fetch('/api/faucet/claim', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error ?? 'Erreur claim')
        return
      }
      updateCoins(data.coins_earned)
      setFaucetReady(false)
      setNextFaucetAt(new Date(data.next_claim_at))
      if (data.leveled_up) {
        toast.success(`🎉 Niveau ${data.new_level} atteint !`, { duration: 4000 })
      }
      toast.success(`+${data.coins_earned} coins ! (×${data.multiplier})`)
      loadProfile()
    } finally {
      setClaiming(false)
    }
  }

  async function buyBoost(slug: string) {
    const res = await fetch('/api/boost/purchase', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ boost_slug: slug }) })
    const data = await res.json()
    if (!res.ok) { toast.error(data.error ?? 'Erreur achat'); return }
    toast.success(`Boost activé !`)
    loadProfile()
  }

  if (!profile) return <PageLoader />

  const xpCurrent = profile.level_info?.xp_required ?? 0
  const xpNext = profile.next_level_info?.xp_required ?? null
  const xpPct = profile.xp_progress_pct ?? 0

  return (
    <div style={s.page}>
      <Toaster position="top-right" />
      <Sidebar profile={profile} />
      <main style={s.main}>
        {/* Header */}
        <div style={s.header}>
          <div>
            <h1 style={s.h1}>Bonjour, {profile.username?.split(' ')[0]} 👋</h1>
            <p style={s.headerSub}>{format(new Date(), "EEEE d MMMM yyyy", { locale: fr })}</p>
          </div>
          <div style={s.coinsDisplay}>
            <span style={s.coinIcon}>🪙</span>
            <span style={s.coinVal}>{profile.coins.toLocaleString('fr')}</span>
            <span style={s.coinLabel}>coins</span>
          </div>
        </div>

        {/* Stats grid */}
        <div style={s.statsGrid}>
          <StatCard label="Gagné aujourd'hui" value="+340" sub="coins" icon="⚡" />
          <StatCard label="Streak" value={`${profile.streak_days}j`} sub="consécutifs" icon="🔥" accent />
          <StatCard label="Referrals" value="7" sub="actifs" icon="👥" />
          <StatCard label="Total retiré" value="$3.20" sub="2 retraits" icon="💸" />
        </div>

        <div style={s.twoCol}>
          {/* Colonne gauche - Activité / Boosts */}
          <div>
            <div style={s.tabRow}>
              {(['activity', 'boosts'] as const).map(t => (
                <button key={t} onClick={() => setTab(t)} style={{ ...s.tab, ...(tab === t ? s.tabActive : {}) }}>
                  {t === 'activity' ? '🕐 Activité' : '⚡ Mes boosts'}
                </button>
              ))}
            </div>

            {tab === 'activity' && (
              <div style={s.card}>
                {recentTransactions.length === 0 && <p style={s.empty}>Aucune activité pour le moment.</p>}
                {recentTransactions.slice(0, 8).map(tx => (
                  <TxRow key={tx.id} tx={tx} />
                ))}
              </div>
            )}

            {tab === 'boosts' && (
              <div>
                {activeBoosts.length === 0 && (
                  <div style={s.card}>
                    <p style={s.empty}>Aucun boost actif. Visite la boutique !</p>
                  </div>
                )}
                {activeBoosts.map(b => <BoostBadge key={b.id} boost={b} />)}
              </div>
            )}
          </div>

          {/* Colonne droite - Faucet + Niveau */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Faucet */}
            <div style={s.card}>
              <div style={s.cardTitle}>💧 Faucet</div>
              <div style={s.faucetCenter}>
                {faucetReady ? (
                  <>
                    <div style={s.faucetAmount}>~30 coins</div>
                    <div style={s.faucetSub}>Prêt à réclamer</div>
                  </>
                ) : (
                  <>
                    <div style={s.countdown}>{countdown}</div>
                    <div style={s.faucetSub}>Prochain claim</div>
                  </>
                )}
                {profile.streak_days > 0 && (
                  <div style={s.streakBadge}>🔥 Streak ×{profile.streak_days} → +{Math.min(profile.streak_days * 5, 50)}%</div>
                )}
              </div>
              <button
                onClick={claimFaucet}
                disabled={!faucetReady || claiming}
                style={{ ...s.claimBtn, opacity: (!faucetReady || claiming) ? 0.5 : 1 }}
              >
                {claiming ? 'Claim en cours…' : faucetReady ? '✨ Réclamer maintenant' : 'Pas encore disponible'}
              </button>
            </div>

            {/* Niveau */}
            <div style={s.card}>
              <div style={s.cardTitle}>📊 Niveau {profile.level} — {profile.level_info?.title}</div>
              <div style={s.xpRow}>
                <span style={s.xpLabel}>{profile.xp.toLocaleString('fr')} XP</span>
                {xpNext && <span style={s.xpLabel}>{xpNext.toLocaleString('fr')} XP</span>}
              </div>
              <div style={s.progressBg}>
                <div style={{ ...s.progressFill, width: `${xpPct}%` }} />
              </div>
              <p style={s.xpSub}>
                {xpNext
                  ? `${(xpNext - profile.xp).toLocaleString('fr')} XP pour le niveau ${profile.level + 1}`
                  : 'Niveau maximum atteint !'}
              </p>
              {profile.level_info && (
                <div style={s.bonusList}>
                  <BonusChip label={`Faucet +${profile.level_info.faucet_bonus_pct}%`} />
                  <BonusChip label={`PTC +${profile.level_info.ptc_bonus_pct}%`} />
                  <BonusChip label={`${profile.level_info.max_faucet_claims_per_day} claims/j`} />
                </div>
              )}
            </div>

            {/* Earn quick links */}
            <div style={s.card}>
              <div style={s.cardTitle}>💰 Gagner plus</div>
              {[
                { icon: '📺', label: 'Voir des pubs (PTC)', href: '/ptc', coins: '5–30/pub' },
                { icon: '🎯', label: 'Offerwalls', href: '/offers', coins: '100–5000' },
                { icon: '🔗', label: 'Shortlinks', href: '/shortlinks', coins: '15–80/lien' },
                { icon: '⚡', label: 'Boutique boosts', href: '/shop', coins: null },
              ].map(item => (
                <a key={item.href} href={item.href} style={s.earnLink}>
                  <span style={s.earnIcon}>{item.icon}</span>
                  <span style={{ flex: 1 }}>{item.label}</span>
                  {item.coins && <span style={s.earnCoins}>{item.coins} coins</span>}
                  <span style={s.arrow}>→</span>
                </a>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

// ---- Sous-composants ----

function Sidebar({ profile }: { profile: ProfileWithLevel }) {
  const links = [
    { href: '/dashboard', icon: '🏠', label: 'Dashboard' },
    { href: '/faucet', icon: '💧', label: 'Faucet' },
    { href: '/ptc', icon: '📺', label: 'PTC' },
    { href: '/offers', icon: '🎯', label: 'Offerwalls' },
    { href: '/shortlinks', icon: '🔗', label: 'Shortlinks' },
    { href: '/shop', icon: '⚡', label: 'Boutique' },
    null,
    { href: '/withdraw', icon: '💸', label: 'Retrait' },
    { href: '/referrals', icon: '👥', label: 'Referrals' },
    { href: '/leaderboard', icon: '🏆', label: 'Leaderboard' },
    { href: '/profile', icon: '👤', label: 'Profil' },
  ]

  return (
    <aside style={s.sidebar}>
      <div style={s.sidebarLogo}>💧 <span style={{ color: '#534AB7', fontWeight: 600 }}>CoinDrop</span></div>
      <div style={s.sidebarCoins}>🪙 {profile.coins.toLocaleString('fr')} coins</div>
      {links.map((l, i) => l === null
        ? <div key={i} style={s.sidebarDivider} />
        : <a key={l.href} href={l.href} style={s.sidebarLink}>{l.icon} {l.label}</a>
      )}
      <div style={s.levelBadge}>
        <div style={{ fontSize: 12, color: '#534AB7', fontWeight: 600 }}>Niveau {profile.level} — {profile.level_info?.title}</div>
        <div style={s.levelBarBg}><div style={{ ...s.levelBarFill, width: `${profile.xp_progress_pct}%` }} /></div>
      </div>
    </aside>
  )
}

function StatCard({ label, value, sub, icon, accent }: { label: string; value: string; sub: string; icon: string; accent?: boolean }) {
  return (
    <div style={{ ...s.statCard, ...(accent ? s.statAccent : {}) }}>
      <div style={s.statIcon}>{icon}</div>
      <div style={s.statVal}>{value}</div>
      <div style={s.statLabel}>{label}</div>
      <div style={s.statSub}>{sub}</div>
    </div>
  )
}

function TxRow({ tx }: { tx: Transaction }) {
  const icons: Record<string, string> = { faucet: '💧', ptc: '📺', offer: '🎯', shortlink: '🔗', boost_purchase: '⚡', withdrawal: '💸', referral: '👥', level_reward: '🏆' }
  const isPos = tx.amount > 0
  return (
    <div style={s.txRow}>
      <span style={s.txIcon}>{icons[tx.type] ?? '💰'}</span>
      <div style={{ flex: 1 }}>
        <div style={s.txDesc}>{tx.description ?? tx.type}</div>
        <div style={s.txTime}>{formatDistanceToNow(new Date(tx.created_at), { addSuffix: true, locale: fr })}</div>
      </div>
      <div style={{ ...s.txAmount, color: isPos ? '#0F6E56' : '#993C1D' }}>
        {isPos ? '+' : ''}{tx.amount.toLocaleString('fr')}
      </div>
    </div>
  )
}

function BoostBadge({ boost }: { boost: UserBoost }) {
  const rarity = boost.rarity ?? 'common'
  const colors = RARITY_COLORS[rarity]
  const expiresIn = boost.expires_at
    ? formatDistanceToNow(new Date(boost.expires_at), { addSuffix: true, locale: fr })
    : 'Permanent'
  return (
    <div style={{ ...s.card, display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
      <span style={{ fontSize: 22 }}>⚡</span>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 600, fontSize: 14 }}>{boost.name}</div>
        <div style={{ fontSize: 12, color: '#6b7280' }}>Expire {expiresIn}</div>
      </div>
      <span style={{ background: colors.bg, color: colors.text, fontSize: 11, padding: '3px 10px', borderRadius: 20, fontWeight: 600 }}>
        {colors.label}
      </span>
    </div>
  )
}

function BonusChip({ label }: { label: string }) {
  return <span style={{ background: '#EEEDFE', color: '#3C3489', fontSize: 11, padding: '3px 10px', borderRadius: 20, fontWeight: 500 }}>{label}</span>
}

function PageLoader() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', fontSize: 24 }}>
      💧 Chargement…
    </div>
  )
}

// ---- Styles ----
const s: Record<string, React.CSSProperties> = {
  page: { display: 'flex', minHeight: '100vh', background: '#F8F7FF', fontFamily: 'system-ui, sans-serif' },
  sidebar: { width: 220, background: '#fff', borderRight: '0.5px solid #e5e3f7', padding: '20px 12px', flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 2 },
  sidebarLogo: { fontSize: 18, padding: '8px 10px', marginBottom: 8 },
  sidebarCoins: { background: '#EEEDFE', color: '#3C3489', fontSize: 13, fontWeight: 600, padding: '8px 12px', borderRadius: 10, marginBottom: 12, textAlign: 'center' },
  sidebarLink: { display: 'block', padding: '8px 10px', borderRadius: 8, fontSize: 13, color: '#374151', textDecoration: 'none', cursor: 'pointer' },
  sidebarDivider: { height: 1, background: '#f0effe', margin: '8px 0' },
  levelBadge: { marginTop: 'auto', background: '#F5F4FF', borderRadius: 10, padding: 12 },
  levelBarBg: { height: 5, background: '#e5e3f7', borderRadius: 10, marginTop: 6, overflow: 'hidden' },
  levelBarFill: { height: '100%', background: '#534AB7', borderRadius: 10, transition: 'width 0.5s' },
  main: { flex: 1, padding: '28px 32px', maxWidth: 'calc(100vw - 220px)', overflow: 'hidden' },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 },
  h1: { fontSize: 22, fontWeight: 600, margin: 0, color: '#1a1a2e' },
  headerSub: { fontSize: 13, color: '#9ca3af', margin: '4px 0 0' },
  coinsDisplay: { display: 'flex', alignItems: 'center', gap: 8, background: '#fff', border: '0.5px solid #e5e3f7', borderRadius: 12, padding: '10px 18px' },
  coinIcon: { fontSize: 20 },
  coinVal: { fontSize: 22, fontWeight: 700, color: '#534AB7' },
  coinLabel: { fontSize: 13, color: '#9ca3af' },
  statsGrid: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 24 },
  statCard: { background: '#fff', border: '0.5px solid #e5e3f7', borderRadius: 12, padding: '14px 16px' },
  statAccent: { background: '#FFF8E7', border: '0.5px solid #FAC775' },
  statIcon: { fontSize: 18, marginBottom: 6 },
  statVal: { fontSize: 22, fontWeight: 700, color: '#1a1a2e' },
  statLabel: { fontSize: 11, color: '#9ca3af', marginTop: 2 },
  statSub: { fontSize: 11, color: '#d1d5db' },
  twoCol: { display: 'grid', gridTemplateColumns: '1fr 320px', gap: 20 },
  card: { background: '#fff', border: '0.5px solid #e5e3f7', borderRadius: 12, padding: '16px 18px', marginBottom: 12 },
  cardTitle: { fontSize: 14, fontWeight: 600, color: '#1a1a2e', marginBottom: 14 },
  tabRow: { display: 'flex', gap: 8, marginBottom: 12 },
  tab: { padding: '7px 16px', borderRadius: 8, border: '0.5px solid #e5e3f7', background: '#fff', fontSize: 13, cursor: 'pointer', color: '#6b7280' },
  tabActive: { background: '#EEEDFE', color: '#3C3489', fontWeight: 600, borderColor: '#CECBF6' },
  empty: { color: '#9ca3af', fontSize: 13, textAlign: 'center', padding: '16px 0' },
  txRow: { display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: '0.5px solid #f9f8ff' },
  txIcon: { fontSize: 16, width: 28, textAlign: 'center' },
  txDesc: { fontSize: 13, fontWeight: 500, color: '#1a1a2e' },
  txTime: { fontSize: 11, color: '#9ca3af' },
  txAmount: { fontSize: 13, fontWeight: 700, flexShrink: 0 },
  faucetCenter: { textAlign: 'center', padding: '12px 0 16px' },
  faucetAmount: { fontSize: 32, fontWeight: 700, color: '#534AB7' },
  countdown: { fontSize: 32, fontWeight: 700, color: '#9ca3af', fontVariantNumeric: 'tabular-nums' },
  faucetSub: { fontSize: 12, color: '#9ca3af', marginTop: 4 },
  streakBadge: { display: 'inline-block', background: '#FFF8E7', color: '#854F0B', fontSize: 12, fontWeight: 600, padding: '4px 12px', borderRadius: 20, marginTop: 10 },
  claimBtn: { width: '100%', background: '#534AB7', color: '#fff', border: 'none', borderRadius: 10, padding: '12px', fontSize: 14, fontWeight: 600, cursor: 'pointer', transition: 'opacity 0.15s' },
  xpRow: { display: 'flex', justifyContent: 'space-between', marginBottom: 6 },
  xpLabel: { fontSize: 12, color: '#9ca3af' },
  progressBg: { height: 8, background: '#F0EFFE', borderRadius: 10, overflow: 'hidden', marginBottom: 8 },
  progressFill: { height: '100%', background: 'linear-gradient(90deg, #534AB7, #7F77DD)', borderRadius: 10, transition: 'width 0.8s' },
  xpSub: { fontSize: 12, color: '#9ca3af', margin: '0 0 12px' },
  bonusList: { display: 'flex', gap: 6, flexWrap: 'wrap' },
  earnLink: { display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderBottom: '0.5px solid #f9f8ff', textDecoration: 'none', color: '#1a1a2e', fontSize: 13 },
  earnIcon: { fontSize: 16, width: 24, textAlign: 'center' },
  earnCoins: { fontSize: 12, color: '#534AB7', fontWeight: 600 },
  arrow: { color: '#9ca3af', fontSize: 14 },
}
