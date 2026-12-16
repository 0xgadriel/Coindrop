import React from 'react'

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 24 }}>
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: '#1a1a2e', margin: 0 }}>{title}</h1>
        {subtitle && <p style={{ fontSize: 13, color: '#9ca3af', margin: '4px 0 0' }}>{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function Card({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{ background: '#fff', border: '0.5px solid #e5e3f7', borderRadius: 12, padding: '16px 18px', ...style }}>
      {children}
    </div>
  )
}

export function Badge({ label, color }: { label: string; color: 'purple' | 'green' | 'amber' | 'red' | 'blue' | 'gray' }) {
  const map = {
    purple: { bg: '#EEEDFE', text: '#3C3489' },
    green:  { bg: '#EAF3DE', text: '#3B6D11' },
    amber:  { bg: '#FAEEDA', text: '#854F0B' },
    red:    { bg: '#FCEBEB', text: '#A32D2D' },
    blue:   { bg: '#E6F1FB', text: '#185FA5' },
    gray:   { bg: '#F1EFE8', text: '#5F5E5A' },
  }
  const c = map[color]
  return (
    <span style={{ background: c.bg, color: c.text, fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 20 }}>
      {label}
    </span>
  )
}

export function StatGrid({ children }: { children: React.ReactNode }) {
  return <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, marginBottom: 24 }}>{children}</div>
}

export function StatCard({ icon, label, value, sub }: { icon: string; label: string; value: string; sub?: string }) {
  return (
    <div style={{ background: '#fff', border: '0.5px solid #e5e3f7', borderRadius: 12, padding: '14px 16px' }}>
      <div style={{ fontSize: 18, marginBottom: 6 }}>{icon}</div>
      <div style={{ fontSize: 22, fontWeight: 700, color: '#1a1a2e' }}>{value}</div>
      <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}>{label}</div>
      {sub && <div style={{ fontSize: 11, color: '#d1d5db' }}>{sub}</div>}
    </div>
  )
}

export function PrimaryButton({ children, onClick, disabled, style }: {
  children: React.ReactNode; onClick?: () => void; disabled?: boolean; style?: React.CSSProperties
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        background: '#534AB7', color: '#fff', border: 'none', borderRadius: 10,
        padding: '11px 20px', fontSize: 14, fontWeight: 600, cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.5 : 1, transition: 'opacity 0.15s', ...style,
      }}
    >
      {children}
    </button>
  )
}

export function EmptyState({ icon, title, sub }: { icon: string; title: string; sub?: string }) {
  return (
    <div style={{ textAlign: 'center', padding: '40px 20px', color: '#9ca3af' }}>
      <div style={{ fontSize: 36, marginBottom: 12 }}>{icon}</div>
      <div style={{ fontSize: 15, fontWeight: 600, color: '#374151', marginBottom: 4 }}>{title}</div>
      {sub && <div style={{ fontSize: 13 }}>{sub}</div>}
    </div>
  )
}
