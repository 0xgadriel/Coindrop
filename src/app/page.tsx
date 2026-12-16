// app/page.tsx — la racine renvoie vers la connexion (le middleware envoie
// déjà les utilisateurs connectés vers /dashboard)
import { redirect } from 'next/navigation'

export default function Home() {
  redirect('/login')
}
