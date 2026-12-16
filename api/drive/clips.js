/**
 * POST /api/drive/clips   (league admins and scorers)
 *
 *  { action: 'start', match, fileName, mimeType, size, recordedAt, kind? }
 *    → { clip: { id, fileName, kind }, uploadUrl }
 *    kind is 'clip' (default) or 'interview' (post-match interview).
 *    Makes sure the tournament's folders exist, records the file as
 *    'uploading', and opens a Google resumable upload session in the
 *    tournament's clips folder (interviews: entrevistas folder).
 *    The browser PUTs the file to uploadUrl.
 *
 *  { action: 'finish', clip, driveFileId }  → { clip }   marks it 'ready'
 *    (also after a resumed upload, even if it had been marked failed)
 *  { action: 'fail',   clip }               → { ok }     marks it 'failed'
 */
import { randomUUID } from 'node:crypto'
import {
  handler, serviceClient, requireUser, leagueAccess, driveAccessToken, boundDrive,
  ensureFoldersFor, folderDb, body, HttpError,
} from '../_lib/server.js'
import { startResumableUpload, getFile } from '../_lib/googleDrive.js'

export const MAX_CLIP_BYTES = 4 * 1024 ** 3 // 4 GB
const OK_TYPES = /^(video|image|audio)\//
export const CLIP_KINDS = ['clip', 'interview']
// An upload still 'uploading' after this long was abandoned (app closed mid-upload).
export const STALE_UPLOAD_MS = 12 * 60 * 60 * 1000
const FOLDER_FOR_KIND = { clip: 'clips_folder_id', interview: 'entrevistas_folder_id' }

/**
 * "Team A vs Team B - 1a2b3c - IMG_4382.MOV", safe for Drive and synced disks.
 * Interviews get "Entrevista - " in front so they read well in the folder.
 */
export function clipFileName({ team1, team2, clipId, originalName, kind = 'clip' }) {
  const clean = (s) => String(s || '').replace(/[/\\:*?"<>|\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim()
  const teams = [clean(team1) || 'TBD', clean(team2) || 'TBD'].join(' vs ')
  const prefix = kind === 'interview' ? 'Entrevista - ' : ''
  return `${prefix}${teams} - ${clipId.slice(0, 6)} - ${clean(originalName) || kind}`.slice(0, 200)
}

function requestOrigin(req) {
  const host = req.headers['x-forwarded-host'] || req.headers.host
  const own = host ? `${host.startsWith('localhost') ? 'http' : 'https'}://${host}` : null
  // only trust the browser's Origin when it is this same deployment
  return req.headers.origin && req.headers.origin === own ? req.headers.origin : own
}

async function loadClip(db, clipId, user, isSuperAdmin) {
  const { data: clip } = await db.from('match_clips').select('*').eq('id', clipId).maybeSingle()
  if (!clip) throw new HttpError(404, 'Clip not found')
  if (clip.uploaded_by !== user.id) {
    const { data: t } = await db.from('tournaments').select('league_id').eq('id', clip.tournament_id).single()
    const access = await leagueAccess(db, user.id, t.league_id, isSuperAdmin)
    if (!access.isAdmin) throw new HttpError(403, 'Not your clip')
  }
  return clip
}

export default handler(['POST'], async (req, res) => {
  const db = serviceClient()
  const { user, isSuperAdmin } = await requireUser(req, db)
  const input = body(req)

  if (input.action === 'start') {
    const { match: matchId, fileName, mimeType, size, recordedAt } = input
    const kind = input.kind || 'clip'
    if (!matchId || !fileName) throw new HttpError(400, 'Missing match or fileName')
    if (!CLIP_KINDS.includes(kind)) throw new HttpError(400, 'kind must be clip or interview')
    if (mimeType && !OK_TYPES.test(mimeType)) throw new HttpError(400, 'Only video, photo or audio files')
    if (size && Number(size) > MAX_CLIP_BYTES) throw new HttpError(413, 'File is larger than 4 GB')

    const { data: match } = await db.from('matches')
      .select('id, tournament_id, team1:teams!team1_id(name), team2:teams!team2_id(name)')
      .eq('id', matchId).maybeSingle()
    if (!match) throw new HttpError(404, 'Match not found')
    const { data: t } = await db.from('tournaments').select('id, league_id').eq('id', match.tournament_id).single()
    const access = await leagueAccess(db, user.id, t.league_id, isSuperAdmin)
    if (!access.canScore) throw new HttpError(403, 'Only league admins and scorers can upload clips')

    // Folders: reuse the saved folder if it is still there, else repair.
    const token = await driveAccessToken(db)
    const fdb = folderDb(db)
    const folderKey = FOLDER_FOR_KIND[kind]
    let folders = await fdb.getTournamentDrive(t.id)
    if (!folders?.[folderKey] || !(await getFile(token, folders[folderKey]))) {
      const result = await ensureFoldersFor(db, t.id)
      if (result.skipped) throw new HttpError(409, 'Drive folders are not turned on for this league')
      folders = result.folders
    }
    if (!folders?.[folderKey]) throw new HttpError(502, 'Could not find the Drive folder for this upload')

    const id = randomUUID()
    const name = clipFileName({ team1: match.team1?.name, team2: match.team2?.name, clipId: id, originalName: fileName, kind })
    const recorded = recordedAt && !Number.isNaN(Date.parse(recordedAt)) ? new Date(recordedAt).toISOString() : null

    const uploadUrl = await startResumableUpload(token, {
      name,
      parentId: folders[folderKey],
      mimeType: mimeType || undefined,
      size: size ? Number(size) : undefined,
      modifiedTime: recorded || undefined,
      appProperties: { arenixClipId: id, arenixMatchId: match.id, arenixTournamentId: t.id, arenixKind: kind },
      origin: requestOrigin(req),
    })

    // Tidy up: uploads left half-way by a closed app stop showing as "Uploading".
    // If one of them does finish later, 'finish' still marks it ready.
    await db.from('match_clips').update({ status: 'failed' })
      .eq('status', 'uploading').lt('created_at', new Date(Date.now() - STALE_UPLOAD_MS).toISOString())
      .then(({ error: e }) => { if (e) console.warn('clips: stale cleanup failed', e.message) })

    const { error } = await db.from('match_clips').insert({
      id, match_id: match.id, tournament_id: t.id, file_name: name, original_name: fileName,
      mime_type: mimeType || null, size_bytes: size ? Number(size) : null,
      recorded_at: recorded, status: 'uploading', uploaded_by: user.id, kind,
    })
    if (error) throw error
    return res.status(200).json({ clip: { id, fileName: name, kind }, uploadUrl })
  }

  if (input.action === 'finish') {
    if (!input.clip || !input.driveFileId) throw new HttpError(400, 'Missing clip or driveFileId')
    const clip = await loadClip(db, input.clip, user, isSuperAdmin)
    const token = await driveAccessToken(db)
    const file = await boundDrive(token).getFile(input.driveFileId, 'id,name,size,trashed,appProperties')
    if (!file || file.appProperties?.arenixClipId !== clip.id) throw new HttpError(400, 'Upload not found in Drive')
    const patch = { status: 'ready', drive_file_id: file.id, size_bytes: file.size ? Number(file.size) : clip.size_bytes }
    const { data, error } = await db.from('match_clips').update(patch).eq('id', clip.id).select().single()
    if (error) throw error
    return res.status(200).json({ clip: data })
  }

  if (input.action === 'fail') {
    if (!input.clip) throw new HttpError(400, 'Missing clip')
    const clip = await loadClip(db, input.clip, user, isSuperAdmin)
    if (clip.status === 'uploading') await db.from('match_clips').update({ status: 'failed' }).eq('id', clip.id)
    return res.status(200).json({ ok: true })
  }

  throw new HttpError(400, 'Unknown action')
})
