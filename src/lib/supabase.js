import { createClient } from '@supabase/supabase-js'
import { noteDatabaseWrite } from './leagueCache'

const normalizeEnv = (value) => {
  if (typeof value !== 'string') return value
  const trimmed = value.trim()

  // Vercel env UI stores quotes literally if pasted with them.
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim()
  }

  return trimmed
}

const supabaseUrl = normalizeEnv(import.meta.env.VITE_SUPABASE_URL)
const supabaseKey = normalizeEnv(import.meta.env.VITE_SUPABASE_ANON_KEY)

if (!supabaseUrl || !supabaseKey) {
  throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in .env')
}

const parsedUrl = (() => {
  try {
    return new URL(supabaseUrl)
  } catch {
    return null
  }
})()

if (!parsedUrl || !['http:', 'https:'].includes(parsedUrl.protocol)) {
  throw new Error('Invalid VITE_SUPABASE_URL: must be a valid HTTP or HTTPS URL')
}

// RPCs that only read. Any other POST/PATCH/PUT/DELETE to the database or to
// storage counts as a write.
const READ_ONLY_RPCS = new Set(['get_league_full'])

/**
 * Tells the league cache about every write, so a league fetched before a save
 * is never shown as up to date (see lib/leagueCache.js).
 */
function trackingFetch(input, init) {
  try {
    const method = (init?.method || (typeof input === 'object' && input?.method) || 'GET').toUpperCase()
    if (method !== 'GET' && method !== 'HEAD') {
      const url = typeof input === 'string' ? input : (input?.url || String(input))
      const rpc = url.match(/\/rest\/v1\/rpc\/([^?/]+)/)
      const isData = url.includes('/rest/v1/') || url.includes('/storage/v1/')
      if (isData && !(rpc && READ_ONLY_RPCS.has(rpc[1]))) noteDatabaseWrite()
    }
  } catch { /* never block a request */ }
  return fetch(input, init)
}

export const supabase = createClient(supabaseUrl, supabaseKey, {
  global: { fetch: trackingFetch },
})
