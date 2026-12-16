/**
 * POST /api/drive/clips   (league admins and camera operators)
 *
 *  { action: 'start', match | tournament, fileName, mimeType, size,
 *    recordedAt, recordedAtSource?, kind?, clipType?, players? }
 *    → { clip: { id, fileName, kind }, uploadUrl }
 *    With match: a clip of that match. With tournament (no match): a
 *    "tournament moment" (arrival, venue, drone, podium…) or an interview
 *    of the day. kind is 'clip' (default) or 'interview'. clipType and
 *    players are optional tags (src/lib/clipTypes.js, league player ids).
 *    Makes sure the tournament's folders exist, records the file as
 *    'uploading', and opens a Google resumable upload session in the
 *    tournament's clips folder (interviews: entrevistas, drone: drone).
 *    The browser PUTs the file to uploadUrl.
 *
 *  { action: 'tag', clip, clipType?, players? }  → { clip }
 *    Changes a clip's tags later (null / [] clears them).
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
import { isClipTypeFor } from '../../src/lib/clipTypes.js'

export const MAX_CLIP_BYTES = 4 * 1024 ** 3 // 4 GB
const OK_TYPES = /^(video|image|audio)\//
export const CLIP_KINDS = ['clip', 'interview']
export const RECORDED_AT_SOURCES = ['video', 'file']
// An upload still 'uploading' after this long was abandoned (app closed mid-upload).
export const STALE_UPLOAD_MS = 12 * 60 * 60 * 1000
const FOLDER_FOR_KIND = { clip: 'clips_folder_id', interview: 'entrevistas_folder_id' }
/** Which tournament folder a file goes to. Drone footage keeps its own folder. */
const folderKeyFor = (kind, clipType) => (kind === 'clip' && clipType === 'drone' ? 'drone_folder_id' : FOLDER_FOR_KIND[kind])

/**
 * "Team A vs Team B - 1a2b3c - IMG_4382.MOV", safe for Drive and synced disks.
 * Interviews get "Entrevista - " in front so they read well in the folder.
 * Tournament moments (scope 'tournament') say "Torneo" instead of the teams.
 */
export function clipFileName({ team1, team2, clipId, originalName, kind = 'clip', scope = 'match' }) {
  const clean = (s) => String(s || '').replace(/[/\\:*?"<>|\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim()
  const where = scope === 'tournament' ? 'Torneo' : [clean(team1) || 'TBD', clean(team2) || 'TBD'].join(' vs ')
  const prefix = kind === 'interview' ? 'Entrevista - ' : ''
  return `${prefix}${where} - ${clipId.slice(0, 6)} - ${clean(originalName) || kind}`.slice(0, 200)
}

/** Checks the tags against the clip's scope and league. Returns clean values. */
async function cleanTags(db, { clipType, players }, { scope, leagueId }) {
  const type = clipType || null
  if (type && !isClipTypeFor(type, scope)) throw new HttpError(400, `Unknown clip type for a ${scope} clip`)
  const ids = [...new Set(Array.isArray(players) ? players.filter(Boolean).map(String) : [])]
  if (ids.length > 12) throw new HttpError(400, 'Too many players')
  if (ids.length) {
    const { data, error } = await db.from('players').select('id').eq('league_id', leagueId).in('id', ids)
    if (error) throw error
    if ((data || []).length !== ids.length) throw new HttpError(400, 'Some players are not in this league')
  }
  return { clipType: type, players: ids }
}

async function savePlayers(db, clipId, players) {
  const del = await db.from('match_clip_players').delete().eq('clip_id', clipId)
  if (del.error) throw del.error
  if (!players.length) return
  const { error } = await db.from('match_clip_players').insert(players.map(player_id => ({ clip_id: clipId, player_id })))
  if (error) throw error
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
    const { match: matchId, tournament: tournamentId, fileName, mimeType, size, recordedAt } = input
    const kind = input.kind || 'clip'
    const scope = matchId ? 'match' : 'tournament'
    if ((!matchId && !tournamentId) || !fileName) throw new HttpError(400, 'Missing match (or tournament) or fileName')
    if (!CLIP_KINDS.includes(kind)) throw new HttpError(400, 'kind must be clip or interview')
    if (mimeType && !OK_TYPES.test(mimeType)) throw new HttpError(400, 'Only video, photo or audio files')
    if (size && Number(size) > MAX_CLIP_BYTES) throw new HttpError(413, 'File is larger than 4 GB')

    let match = null
    if (matchId) {
      const { data } = await db.from('matches')
        .select('id, tournament_id, team1:teams!team1_id(name), team2:teams!team2_id(name)')
        .eq('id', matchId).maybeSingle()
      if (!data) throw new HttpError(404, 'Match not found')
      match = data
    }
    const { data: t } = await db.from('tournaments').select('id, league_id')
      .eq('id', match ? match.tournament_id : tournamentId).maybeSingle()
    if (!t) throw new HttpError(404, 'Tournament not found')
    const access = await leagueAccess(db, user.id, t.league_id, isSuperAdmin)
    if (!access.canFilm) throw new HttpError(403, 'Only league admins and camera operators can upload clips')
    const tags = await cleanTags(db, input, { scope, leagueId: t.league_id })

    // Folders: reuse the saved folder if it is still there, else repair.
    const token = await driveAccessToken(db)
    const fdb = folderDb(db)
    const folderKey = folderKeyFor(kind, tags.clipType)
    let folders = await fdb.getTournamentDrive(t.id)
    if (!folders?.[folderKey] || !(await getFile(token, folders[folderKey]))) {
      const result = await ensureFoldersFor(db, t.id)
      if (result.skipped) throw new HttpError(409, 'Drive folders are not turned on for this league')
      folders = result.folders
    }
    if (!folders?.[folderKey]) throw new HttpError(502, 'Could not find the Drive folder for this upload')

    const id = randomUUID()
    const name = clipFileName({ team1: match?.team1?.name, team2: match?.team2?.name, clipId: id, originalName: fileName, kind, scope })
    const recorded = recordedAt && !Number.isNaN(Date.parse(recordedAt)) ? new Date(recordedAt).toISOString() : null
    const recordedSource = recorded && RECORDED_AT_SOURCES.includes(input.recordedAtSource) ? input.recordedAtSource : null

    const uploadUrl = await startResumableUpload(token, {
      name,
      parentId: folders[folderKey],
      mimeType: mimeType || undefined,
      size: size ? Number(size) : undefined,
      modifiedTime: recorded || undefined,
      appProperties: { arenixClipId: id, ...(match ? { arenixMatchId: match.id } : {}), arenixTournamentId: t.id, arenixKind: kind, arenixScope: scope },
      origin: requestOrigin(req),
    })

    // Tidy up: uploads left half-way by a closed app stop showing as "Uploading".
    // If one of them does finish later, 'finish' still marks it ready.
    await db.from('match_clips').update({ status: 'failed' })
      .eq('status', 'uploading').lt('created_at', new Date(Date.now() - STALE_UPLOAD_MS).toISOString())
      .then(({ error: e }) => { if (e) console.warn('clips: stale cleanup failed', e.message) })

    const { error } = await db.from('match_clips').insert({
      id, match_id: match?.id ?? null, tournament_id: t.id, file_name: name, original_name: fileName,
      mime_type: mimeType || null, size_bytes: size ? Number(size) : null,
      recorded_at: recorded, recorded_at_source: recordedSource, status: 'uploading', uploaded_by: user.id,
      kind, scope, clip_type: tags.clipType,
    })
    if (error) throw error
    if (tags.players.length) await savePlayers(db, id, tags.players)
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

  if (input.action === 'tag') {
    if (!input.clip) throw new HttpError(400, 'Missing clip')
    const { data: clip } = await db.from('match_clips').select('id, tournament_id, scope').eq('id', input.clip).maybeSingle()
    if (!clip) throw new HttpError(404, 'Clip not found')
    const { data: t } = await db.from('tournaments').select('league_id').eq('id', clip.tournament_id).single()
    const access = await leagueAccess(db, user.id, t.league_id, isSuperAdmin)
    if (!access.canFilm) throw new HttpError(403, 'Only league admins and camera operators can tag clips')
    const tags = await cleanTags(db, input, { scope: clip.scope || 'match', leagueId: t.league_id })
    const { data, error } = await db.from('match_clips').update({ clip_type: tags.clipType }).eq('id', clip.id).select().single()
    if (error) throw error
    await savePlayers(db, clip.id, tags.players)
    return res.status(200).json({ clip: { ...data, players: tags.players } })
  }

  if (input.action === 'fail') {
    if (!input.clip) throw new HttpError(400, 'Missing clip')
    const clip = await loadClip(db, input.clip, user, isSuperAdmin)
    if (clip.status === 'uploading') await db.from('match_clips').update({ status: 'failed' }).eq('id', clip.id)
    return res.status(200).json({ ok: true })
  }

  throw new HttpError(400, 'Unknown action')
})
