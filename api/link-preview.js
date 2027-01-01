/* global process */
/**
 * GET /api/link-preview?path=/league/<id>[/tournament/<tid>], /league/view/<code> or /l/<slug>
 *
 * The page that link-preview crawlers (WhatsApp, Instagram, iMessage,
 * Telegram, Slack…) get for a league or tournament link, so the preview
 * shows that league's name, place and logo (or banner) instead of the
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

const LEAGUE_FIELDS = 'id,name,location,visibility,logo_url,banner_url'

/** The league by its id, its short link or the code in its view link. */
async function loadLeague({ leagueId, inviteCode, slug }) {
  const base = clean(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL)
  const key = clean(process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY)
  if (!base || !key) return null

  let id = leagueId
  if (!id && slug) {
    // Row-level security lets a guest read only public leagues' slugs.
    const rows = await rest(base, key, `league_slugs?select=league_id&slug=eq.${encodeURIComponent(slug)}&limit=1`)
    if (!rows.length) return null
    id = rows[0].league_id
  }
  const where = id
    ? `id=eq.${encodeURIComponent(id)}`
    : `invite_code=eq.${encodeURIComponent(inviteCode)}&visibility=eq.public`
  const leagues = await rest(base, key, `leagues?select=${LEAGUE_FIELDS}&${where}&limit=1`)
  if (!leagues.length) return null

  const leagueKey = encodeURIComponent(leagues[0].id)
  const [tournaments, players] = await Promise.all([
    rest(base, key, `tournaments?select=id,name,date,status&league_id=eq.${leagueKey}`),
    rest(base, key, `players?select=id&league_id=eq.${leagueKey}`),
  ])
  return { ...leagues[0], tournaments, players }
}

export default async function handler(req, res) {
  const ids = parsePreviewPath(req.query?.path)
  let league = null
  if (ids) {
    try {
      league = await loadLeague(ids)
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
