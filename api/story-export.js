/* global process */
/**
 * GET /api/story-export?tournament=<id>
 * GET /api/story-export?name=<exact tournament name>
 * GET /api/story-export[?league=<id> | ?leagueName=<name>]   → most recent completed tournament
 *
 * With no tournament or name, the default is the most recent completed
 * tournament (in the given league, if one is passed), whatever it is called.
 * latest=1 is still accepted and means the same.
 *
 *   name=<exact tournament name>     case-insensitive; 409 with the candidates if several match
 *   leagueName=<league name>         case-insensitive exact, e.g. Bondi Beach League
 *
 * Returns the same JSON as the app's "Download Story Export", for the video
 * pipeline, including tournament.drive (folder ids) and matches[].clips. Protected by a bearer token because it reads with the service key.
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
import { attachDriveToExport } from '../src/lib/storyExportDrive.js'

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
      const { name, leagueName } = req.query

      if (leagueName && !leagueId) {
        const { data: leagues, error } = await client.from('leagues').select('id, name').ilike('name', leagueName.trim())
        if (error) throw error
        if (!leagues?.length) return res.status(404).json({ error: `League "${leagueName}" not found` })
        if (leagues.length > 1) return res.status(409).json({ error: 'Several leagues have that name', candidates: leagues })
        leagueId = leagues[0].id
      }

      let q = client.from('tournaments').select('id, league_id, name, date, created_at').eq('status', 'completed').order('created_at', { ascending: false })
      if (leagueId) q = q.eq('league_id', leagueId)
      if (name) q = q.ilike('name', name.trim().replace(/[%_]/g, (c) => '\\' + c))
      const { data, error } = await q.limit(name ? 10 : 1)
      if (error) throw error
      if (!data?.length) return res.status(404).json({ error: 'No completed tournament matches' })
      if (name && data.length > 1) {
        return res.status(409).json({ error: 'Several completed tournaments have that name; pass ?tournament=<id>', candidates: data.map((t) => ({ id: t.id, name: t.name, date: t.date, league_id: t.league_id })) })
      }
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

    const clipsQuery = (columns) =>
      client.from('match_clips').select(columns).eq('tournament_id', tournamentId).eq('status', 'ready')
    const [driveRes, taggedRes] = await Promise.all([
      client.from('tournament_drive').select('*').eq('tournament_id', tournamentId).maybeSingle(),
      clipsQuery('*, match_clip_players(player_id)'),
    ])
    // Before the clip-tags migration the player links table is missing: keep the clips anyway.
    const clipsRes = taggedRes.error ? await clipsQuery('*') : taggedRes
    // Missing tables (migration not run yet) must not break the export.
    if (driveRes.error) console.warn('story-export: no drive data', driveRes.error.message)
    if (clipsRes.error) console.warn('story-export: no clips', clipsRes.error.message)
    const data = attachDriveToExport(buildTournamentStoryExport(league, tournamentId), driveRes.data, clipsRes.data || [])
    res.setHeader('Cache-Control', 'no-store')
    return res.status(200).json(data)
  } catch (err) {
    console.error('story-export failed', err)
    return res.status(500).json({ error: 'Export failed' })
  }
}
