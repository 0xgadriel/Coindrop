// lib/shortlinks.ts — raccourcissement via l'API des fournisseurs (exe.io, fc.lc...)

const API_KEYS: Record<string, string | undefined> = {
  exeio: process.env.EXEIO_API_KEY,
  fclc: process.env.FCLC_API_KEY,
}

export function providerHasKey(slug: string): boolean {
  return !!API_KEYS[slug]
}

/**
 * Raccourcit une URL de destination avec l'API du fournisseur.
 * Format "api?api=CLE&url=URL" utilisé par exe.io et fc.lc.
 * Vérifie la doc de ton dashboard si le fournisseur change son format.
 */
export async function shortenUrl(slug: string, apiUrl: string, destination: string): Promise<string | null> {
  const key = API_KEYS[slug]
  if (!key) return null

  const endpoint = `${apiUrl}?api=${encodeURIComponent(key)}&url=${encodeURIComponent(destination)}`

  try {
    const res = await fetch(endpoint, { signal: AbortSignal.timeout(8000), cache: 'no-store' })
    if (!res.ok) return null
    const raw = (await res.text()).trim()

    let shortUrl: string | undefined
    try {
      const json = JSON.parse(raw)
      if (json?.status && json.status !== 'success') return null
      shortUrl = json?.shortenedUrl
    } catch {
      shortUrl = raw // certains fournisseurs renvoient l'URL en texte brut
    }

    if (shortUrl && /^https:\/\//i.test(shortUrl)) return shortUrl
    return null
  } catch (err) {
    console.error('[shortenUrl]', slug, err)
    return null
  }
}
