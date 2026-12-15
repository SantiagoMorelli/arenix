/**
 * POST /api/drive/folders  { tournament: <id> }   (league admin)
 * Creates (or repairs) <league parent>/<tournament>/{clips, entrevistas, drone}
 * and returns the folder ids. Called in the background right after a
 * tournament is created, and by "Create Drive folders" in the tournament menu.
 * Idempotent.
 */
import { handler, serviceClient, requireUser, leagueAccess, ensureFoldersFor, body, HttpError } from '../_lib/server.js'

export default handler(['POST'], async (req, res) => {
  const db = serviceClient()
  const { user, isSuperAdmin } = await requireUser(req, db)
  const { tournament } = body(req)
  if (!tournament) throw new HttpError(400, 'Missing tournament')

  const { data: t } = await db.from('tournaments').select('league_id').eq('id', tournament).maybeSingle()
  if (!t) throw new HttpError(404, 'Tournament not found')
  const access = await leagueAccess(db, user.id, t.league_id, isSuperAdmin)
  if (!access.isAdmin) throw new HttpError(403, 'Only league admins can create Drive folders')

  const result = await ensureFoldersFor(db, tournament)
  if (result.skipped) return res.status(200).json({ skipped: result.skipped })
  return res.status(200).json({ folders: result.folders })
})
