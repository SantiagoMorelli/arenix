/* global process */
/**
 * GET /api/link-preview?path=/league/<id>[/tournament/<tid>]
 *
 * The page that link-preview crawlers (WhatsApp, Instagram, iMessage,
 * Telegram, Slack…) get for a league or tournament link, so the preview
 * shows that league's name, place and banner (or logo) instead of the
 * generic Sandnet card. middleware.js sends only those crawlers here;
 * people keep getting the app.
 *
 * Reads with the public (anon) key, so row-level security applies: a
 * private league can't be read and gets the generic Sandnet card.
 *
 * Vercel env vars: VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.
 */
import { parsePreviewPath, previewFor, previewHtml } from '../src/lib/linkPreview.js'

const clean = (v) => (typeof v === 'string' ? v.trim().replace(/^(['"])(.*)\1$/, '$2') : v)

async function rest(base, key, path) {
  const res = await fetch(`${base}/rest/v1/${path}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  })
  if (!res.ok) throw new Error(`Supabase ${res.status}`)
  return res.json()
}

async function loadLeague(leagueId) {
  const base = clean(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL)
  const key = clean(process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY)
  if (!base || !key) return null

  const id = encodeURIComponent(leagueId)
  const [leagues, tournaments, players] = await Promise.all([
    rest(base, key, `leagues?select=id,name,location,visibility,logo_url,banner_url&id=eq.${id}&limit=1`),
    rest(base, key, `tournaments?select=id,name,date,status&league_id=eq.${id}`),
    rest(base, key, `players?select=id&league_id=eq.${id}`),
  ])
  if (!leagues.length) return null
  return { ...leagues[0], tournaments, players }
}

export default async function handler(req, res) {
  const ids = parsePreviewPath(req.query?.path)
  let league = null
  if (ids) {
    try {
      league = await loadLeague(ids.leagueId)
    } catch (err) {
      console.error('[link-preview]', err)
    }
  }
  const html = previewHtml(previewFor(league, ids?.tournamentId || null))
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=86400')
  res.setHeader('X-Robots-Tag', 'noindex')
  res.status(200).send(html)
}
