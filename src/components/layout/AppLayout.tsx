'use client'
import { useEffect } from 'react'
import { useAppStore } from '@/lib/store'
import { createClient } from '@/lib/supabase/client'
import { usePathname, useRouter } from 'next/navigation'

const NAV = [
  { href: '/dashboard',   icon: '🏠', label: 'Dashboard' },
  { href: '/faucet',      icon: '💧', label: 'Faucet' },
  { href: '/ptc',         icon: '📺', label: 'PTC — Pubs' },
  { href: '/offers',      icon: '🎯', label: 'Offerwalls' },
  { href: '/shortlinks',  icon: '🔗', label: 'Shortlinks' },
  { href: '/shop',        icon: '⚡', label: 'Boutique boosts' },
  null,
  { href: '/withdraw',    icon: '💸', label: 'Retrait' },
  { href: '/referrals',   icon: '👥', label: 'Referrals' },
  { href: '/leaderboard', icon: '🏆', label: 'Leaderboard' },
  { href: '/profile',     icon: '👤', label: 'Profil' },
]

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile, setProfile, setActiveBoosts, setRecentTransactions, setLoading } = useAppStore()
  const pathname = usePathname()
  const router = useRouter()

  useEffect(() => {
    async function load() {
      setLoading(true)
      const res = await fetch('/api/user/profile')
      if (!res.ok) { router.push('/login'); return }
      const data = await res.json()
      setProfile(data.profile)
      setActiveBoosts(data.active_boosts)
      setRecentTransactions(data.recent_transactions)
      setLoading(false)
    }
    load()
  }, [setLoading, setProfile, setActiveBoosts, setRecentTransactions, router])

  async function signOut() {
    const sb = createClient()
    await sb.auth.signOut()
    router.push('/login')
  }

  return (
    <div style={s.root}>
      <aside style={s.sidebar}>
        <div style={s.logo}>💧 <span style={{ color: '#534AB7', fontWeight: 700 }}>CoinDrop</span></div>

        {profile && (
          <div style={s.walletBox}>
            <div style={s.walletIcon}>
              {profile.avatar_url
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={profile.avatar_url} style={{ width: 32, height: 32, borderRadius: '50%' }} alt="" />
                : <span style={s.avatarFallback}>{(profile.username ?? 'U')[0].toUpperCase()}</span>}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={s.walletName}>{profile.username?.split(' ')[0]}</div>
              <div style={s.walletCoins}>🪙 {profile.coins.toLocaleString('fr')} coins</div>
            </div>
          </div>
        )}

        <nav style={{ flex: 1 }}>
          {NAV.map((item, i) => item === null
            ? <div key={i} style={s.divider} />
            : <a
                key={item.href}
                href={item.href}
                style={{ ...s.navLink, ...(pathname === item.href ? s.navActive : {}) }}
              >
                <span style={s.navIcon}>{item.icon}</span>
                {item.label}
              </a>
          )}
        </nav>

        {profile && (
          <div style={s.levelBox}>
            <div style={s.levelTitle}>Niv. {profile.level} — {profile.level_info?.title}</div>
            <div style={s.progressBg}>
              <div style={{ ...s.progressFill, width: `${profile.xp_progress_pct}%` }} />
            </div>
            <div style={s.xpText}>{profile.xp.toLocaleString('fr')} XP</div>
          </div>
        )}

        <button onClick={signOut} style={s.signOutBtn}>Déconnexion</button>
      </aside>

      <main style={s.main}>{children}</main>
    </div>
  )
}

const s: Record<string, React.CSSProperties> = {
  root: { display: 'flex', minHeight: '100vh', background: '#F8F7FF', fontFamily: 'system-ui,sans-serif' },
  sidebar: { width: 224, background: '#fff', borderRight: '0.5px solid #e5e3f7', display: 'flex', flexDirection: 'column', padding: '20px 12px', position: 'sticky', top: 0, height: '100vh', flexShrink: 0 },
  logo: { fontSize: 18, fontWeight: 600, padding: '4px 10px', marginBottom: 16 },
  walletBox: { display: 'flex', alignItems: 'center', gap: 10, background: '#F5F4FF', borderRadius: 10, padding: '10px 12px', marginBottom: 16 },
  walletIcon: { width: 32, height: 32, flexShrink: 0 },
  avatarFallback: { width: 32, height: 32, borderRadius: '50%', background: '#534AB7', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 700 },
  walletName: { fontSize: 13, fontWeight: 600, color: '#1a1a2e', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  walletCoins: { fontSize: 12, color: '#534AB7', fontWeight: 500 },
  divider: { height: 1, background: '#f0effe', margin: '8px 0' },
  navLink: { display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 8, fontSize: 13, color: '#374151', textDecoration: 'none', marginBottom: 2 },
  navActive: { background: '#EEEDFE', color: '#3C3489', fontWeight: 600 },
  navIcon: { fontSize: 16, width: 20, textAlign: 'center', flexShrink: 0 },
  levelBox: { background: '#F5F4FF', borderRadius: 10, padding: '10px 12px', marginBottom: 10 },
  levelTitle: { fontSize: 12, fontWeight: 600, color: '#534AB7', marginBottom: 6 },
  progressBg: { height: 5, background: '#e5e3f7', borderRadius: 10, overflow: 'hidden', marginBottom: 4 },
  progressFill: { height: '100%', background: '#534AB7', borderRadius: 10, transition: 'width 0.5s' },
  xpText: { fontSize: 11, color: '#9ca3af' },
  signOutBtn: { background: 'none', border: '0.5px solid #e5e3f7', borderRadius: 8, padding: '8px', fontSize: 12, color: '#9ca3af', cursor: 'pointer', width: '100%' },
  main: { flex: 1, padding: '28px 32px', overflowX: 'hidden' },
}
