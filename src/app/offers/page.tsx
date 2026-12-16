'use client'
import { useState } from 'react'
import AppLayout from '@/components/layout/AppLayout'
import { PageHeader, Card, Badge, EmptyState } from '@/components/ui'
import { useAppStore } from '@/lib/store'

// Les URL des murs d'offres viennent de variables d'environnement, avec {userid}
// remplacé par l'identifiant de l'utilisateur. Exemple :
//   NEXT_PUBLIC_MONLIX_WALL_URL=https://.../?appid=XXXX&userid={userid}
// (récupère l'URL exacte dans le dashboard de chaque réseau)
// Next.js remplace ces variables au build : elles doivent être écrites en toutes lettres.
const WALLS = [
  {
    id: 'monlix',
    name: 'Monlix',
    logo: '🎯',
    description: 'Sondages, offres et inscriptions rémunérées.',
    template: process.env.NEXT_PUBLIC_MONLIX_WALL_URL,
  },
  {
    id: 'adgate',
    name: 'Adgate Media',
    logo: '🏆',
    description: 'Offres, applications mobiles et sondages.',
    template: process.env.NEXT_PUBLIC_ADGATE_WALL_URL,
  },
]

export default function OffersPage() {
  const profile = useAppStore(s => s.profile)
  const [openId, setOpenId] = useState<string | null>(null)

  const available = WALLS.filter(w => !!w.template)
  const current = available.find(w => w.id === openId)
  const wallUrl = current && profile
    ? current.template!.replace('{userid}', encodeURIComponent(profile.id))
    : null

  return (
    <AppLayout>
      <PageHeader
        title="🎯 Offerwalls"
        subtitle="Complétez des offres et sondages pour gagner des coins"
        action={openId
          ? <button onClick={() => setOpenId(null)} style={s.backBtn}>← Retour</button>
          : undefined}
      />

      {!openId && (
        <div style={s.notice}>
          <span>💡</span>
          <span>Les coins sont crédités automatiquement quand le réseau valide l&apos;offre (de quelques secondes à quelques jours selon l&apos;offre).</span>
        </div>
      )}

      {available.length === 0 ? (
        <EmptyState icon="🎯" title="Aucun offerwall configuré" sub="Ajoute NEXT_PUBLIC_MONLIX_WALL_URL ou NEXT_PUBLIC_ADGATE_WALL_URL dans les variables d'environnement." />
      ) : !openId ? (
        <div style={s.grid}>
          {available.map(w => (
            <Card key={w.id} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={s.logo}>{w.logo}</span>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 700 }}>{w.name}</div>
                  <Badge label="Disponible" color="green" />
                </div>
              </div>
              <p style={{ fontSize: 13, color: '#6b7280', lineHeight: 1.5, margin: 0 }}>{w.description}</p>
              <button onClick={() => setOpenId(w.id)} style={s.openBtn} disabled={!profile}>
                Ouvrir →
              </button>
            </Card>
          ))}
        </div>
      ) : (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <div style={s.wallHeader}>
            <span style={{ fontSize: 20 }}>{current?.logo}</span>
            <span style={{ fontWeight: 600 }}>{current?.name}</span>
            {wallUrl && (
              <a href={wallUrl} target="_blank" rel="noopener noreferrer" style={s.extLink}>
                Ouvrir dans un nouvel onglet ↗
              </a>
            )}
          </div>
          {wallUrl && (
            <iframe
              src={wallUrl}
              title={`${current?.name} offerwall`}
              style={{ width: '100%', height: '70vh', minHeight: 500, border: 'none', display: 'block' }}
              sandbox="allow-same-origin allow-scripts allow-popups allow-forms"
            />
          )}
          <div style={s.footer}>
            Si le mur ne s&apos;affiche pas (certains réseaux bloquent l&apos;intégration), utilise le lien « nouvel onglet ».
          </div>
        </Card>
      )}
    </AppLayout>
  )
}

const s: Record<string, React.CSSProperties> = {
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14 },
  logo: { fontSize: 26, width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F5F4FF', borderRadius: 10 },
  openBtn: { background: '#534AB7', color: '#fff', border: 'none', borderRadius: 8, padding: '9px 18px', fontSize: 13, fontWeight: 600, cursor: 'pointer', alignSelf: 'flex-start' },
  notice: { display: 'flex', gap: 10, background: '#F5F4FF', border: '0.5px solid #CECBF6', borderRadius: 10, padding: '12px 16px', fontSize: 13, color: '#534AB7', marginBottom: 16 },
  wallHeader: { display: 'flex', alignItems: 'center', gap: 10, padding: '14px 18px', borderBottom: '0.5px solid #f0effe' },
  extLink: { marginLeft: 'auto', fontSize: 12, color: '#534AB7', textDecoration: 'none', fontWeight: 600 },
  footer: { padding: '10px 18px', background: '#fafafa', borderTop: '0.5px solid #f0effe', fontSize: 12, color: '#9ca3af', textAlign: 'center' },
  backBtn: { background: '#F5F4FF', color: '#534AB7', border: 'none', borderRadius: 8, padding: '8px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer' },
}
