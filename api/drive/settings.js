/**
 * GET  /api/drive/settings[?league=<id>]
 *   → { connected, email?, league?: { enabled, canUpload, canManage } }
 *   canUpload: Drive on for the league and the caller is an admin or a camera operator.
 *   email is only returned to the super admin.
 * POST /api/drive/settings  { league: <id>, enabled: true|false }   (super admin only)
 *   Turns automatic tournament folders on/off for a league.
 */
import { handler, serviceClient, requireUser, leagueAccess, body, HttpError } from '../_lib/server.js'

export default handler(['GET', 'POST'], async (req, res) => {
  const db = serviceClient()
  const { user, isSuperAdmin } = await requireUser(req, db)

  if (req.method === 'POST') {
    if (!isSuperAdmin) throw new HttpError(403, 'Only the platform admin can change Drive settings')
    const { league, enabled } = body(req)
    if (!league) throw new HttpError(400, 'Missing league')
    const { data: existing } = await db.from('drive_leagues').select('*').eq('league_id', league).maybeSingle()
    const { error } = await db.from('drive_leagues').upsert({
      ...(existing || {}), league_id: league, enabled: !!enabled, updated_at: new Date().toISOString(),
    }, { onConflict: 'league_id' })
    if (error) throw error
    return res.status(200).json({ league: { enabled: !!enabled } })
  }

  const { data: conn, error } = await db.from('drive_connection').select('google_email').eq('id', 1).maybeSingle()
  if (error) throw error
  const out = { connected: !!conn }
  if (isSuperAdmin) out.email = conn?.google_email ?? null

  const leagueId = req.query.league
  if (leagueId) {
    const access = await leagueAccess(db, user.id, leagueId, isSuperAdmin)
    if (!access.isMember) throw new HttpError(403, 'Not a member of this league')
    const { data: dl } = await db.from('drive_leagues').select('enabled').eq('league_id', leagueId).maybeSingle()
    const enabled = !!dl?.enabled
    out.league = { enabled, canUpload: !!conn && enabled && access.canFilm, canManage: access.isAdmin }
  }
  return res.status(200).json(out)
})
