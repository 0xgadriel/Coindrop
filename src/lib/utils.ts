// lib/utils.ts

/** Début du jour courant en UTC (les limites quotidiennes se réinitialisent à minuit UTC) */
export function utcDayStart(): Date {
  const d = new Date()
  d.setUTCHours(0, 0, 0, 0)
  return d
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
