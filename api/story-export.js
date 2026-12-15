/* global process */
/**
 * GET /api/story-export?tournament=<id>
 * GET /api/story-export?latest=1[&league=<id>]   → most recent completed tournament
 *
 * Returns the same JSON as the app's "Download Story Export", for the video
 * pipeline. Protected by a bearer token because it reads with the service key.
 *
 * Vercel env vars:
 *   SUPABASE_URL (or VITE_SUPABASE_URL)
 *   SUPABASE_SERVICE_ROLE_KEY   server-only, never exposed to the browser
 *   EXPORT_API_TOKEN            any long random string; the caller sends it as
 *                               "Authorization: Bearer <token>"
 */
import { createClient } from '@supabase/supabase-js'
import { loadLeague } from '../src/lib/leagueLoader.js'
import { buildTournamentStoryExport } from '../src/lib/tournamentStoryExport.js'

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Use GET' })

  const token = process.env.EXPORT_API_TOKEN
  const auth = req.headers.authorization || ''
  if (!token || auth !== `Bearer ${token}`) return res.status(401).json({ error: 'Unauthorized' })

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return res.status(500).json({ error: 'Server is missing Supabase settings' })
  const client = createClient(url, key, { auth: { persistSession: false } })

  try {
    let tournamentId = req.query.tournament
    let leagueId = req.query.league

    if (!tournamentId) {
      if (!req.query.latest) return res.status(400).json({ error: 'Pass ?tournament=<id> or ?latest=1' })
      let q = client.from('tournaments').select('id, league_id').eq('status', 'completed').order('created_at', { ascending: false }).limit(1)
      if (leagueId) q = q.eq('league_id', leagueId)
      const { data, error } = await q
      if (error) throw error
      if (!data?.length) return res.status(404).json({ error: 'No completed tournament found' })
      tournamentId = data[0].id
      leagueId = data[0].league_id
    }

    if (!leagueId) {
      const { data, error } = await client.from('tournaments').select('league_id, status').eq('id', tournamentId).single()
      if (error || !data) return res.status(404).json({ error: 'Tournament not found' })
      leagueId = data.league_id
    }

    const league = await loadLeague(client, leagueId)
    const t = league.tournaments.find(x => x.id === tournamentId)
    if (!t) return res.status(404).json({ error: 'Tournament not found' })
    if (t.status !== 'completed') return res.status(409).json({ error: 'Tournament is not completed yet' })

    const data = buildTournamentStoryExport(league, tournamentId)
    res.setHeader('Cache-Control', 'no-store')
    return res.status(200).json(data)
  } catch (err) {
    console.error('story-export failed', err)
    return res.status(500).json({ error: 'Export failed' })
  }
}
