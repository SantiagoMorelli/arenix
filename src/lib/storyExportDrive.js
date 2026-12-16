import { clipType, CLIP_TYPE_GROUPS } from './clipTypes.js'

/**
 * Before, during or after the play, from the clip's time and the first and
 * last points of the tournament. null when either time is unknown.
 */
export function clipPhase(at, firstPointAt, lastPointAt) {
  const [t, first, last] = [at, firstPointAt, lastPointAt].map(v => (v ? Date.parse(v) : NaN))
  if ([t, first, last].some(Number.isNaN)) return null
  if (t < first) return 'before'
  if (t > last) return 'after'
  return 'during'
}

/**
 * Adds the Google Drive side of a tournament to a story export:
 *   tournament.drive       folder ids + path (null when the tournament has none)
 *   tournament.moments     "Tournament moments" (arrival, venue, drone, podium…), oldest first
 *   tournament.interviews  interviews of the day not tied to a match, oldest first
 *   matches[].clips        clips uploaded from the app for that match, oldest first
 *   matches[].interviews   post-match interviews uploaded for that match, oldest first
 * Every clip carries its tags (type, typeGroup, players) and times.
 *
 * Shared by the app's "Download Story Export" and /api/story-export.
 * `driveRow` is a tournament_drive row, `clipRows` are match_clips rows
 * (players: [player ids], or match_clip_players: [{ player_id }]).
 * Only clips that finished uploading ('ready') are included.
 */
export function attachDriveToExport(data, driveRow, clipRows = []) {
  const drive = driveRow && driveRow.root_folder_id ? {
    status: driveRow.status,
    folderPath: driveRow.folder_path ?? null,
    rootFolderId: driveRow.root_folder_id,
    clipsFolderId: driveRow.clips_folder_id ?? null,
    entrevistasFolderId: driveRow.entrevistas_folder_id ?? null,
    droneFolderId: driveRow.drone_folder_id ?? null,
  } : null

  const names = new Map()
  for (const t of data.teams || []) for (const p of t.players || []) if (p?.id) names.set(p.id, p.name)
  const { firstPointAt = null, lastPointAt = null } = data.tournament || {}

  const clipsByMatch = new Map()
  const interviewsByMatch = new Map()
  const moments = []
  const dayInterviews = []
  for (const c of clipRows || []) {
    if (c.status !== 'ready') continue
    const scope = c.scope || (c.match_id ? 'match' : 'tournament')
    const playerIds = c.players || (c.match_clip_players || []).map(l => l.player_id)
    const type = clipType(c.clip_type)
    const at = c.recorded_at || c.created_at || null
    const clip = {
      id: c.id,
      driveFileId: c.drive_file_id,
      fileName: c.file_name,
      originalName: c.original_name ?? null,
      mimeType: c.mime_type ?? null,
      sizeBytes: c.size_bytes ?? null,
      scope,
      type: c.clip_type ?? null,
      typeGroup: type?.group ?? null,
      players: playerIds.map(id => ({ id, name: names.get(id) ?? null })),
      recordedAt: c.recorded_at ?? null,
      recordedAtSource: c.recorded_at ? (c.recorded_at_source ?? 'file') : null,
      uploadedAt: c.created_at ?? null,
      phase: clipPhase(at, firstPointAt, lastPointAt),
    }
    if (scope === 'tournament') {
      (c.kind === 'interview' ? dayInterviews : moments).push(clip)
      continue
    }
    const byMatch = c.kind === 'interview' ? interviewsByMatch : clipsByMatch
    const list = byMatch.get(c.match_id) || []
    list.push(clip)
    byMatch.set(c.match_id, list)
  }
  const when = (c) => c.recordedAt || c.uploadedAt || ''
  const byTime = (a, b) => when(a).localeCompare(when(b))
  for (const byMatch of [clipsByMatch, interviewsByMatch]) {
    for (const list of byMatch.values()) list.sort(byTime)
  }
  moments.sort(byTime)
  dayInterviews.sort(byTime)

  return {
    ...data,
    notes: {
      ...(data.notes || {}),
      clips: 'matches[].clips are files uploaded from Arenix into tournament.drive.clipsFolderId (Drive file ids). recordedAt: when it was filmed; recordedAtSource "video" = read from the video itself (reliable), "file" = phone file date (rough), null = unknown (use uploadedAt). A WhatsApp copy carries the time it was sent.',
      interviews: 'matches[].interviews are post-match interviews for that match, in tournament.drive.entrevistasFolderId. tournament.interviews are interviews of the day uploaded from "Tournament moments". Files added straight to Drive are not listed.',
      moments: 'tournament.moments are clips not tied to a match (arrival, venue, warm-up, crowd, drone, podium). Drone clips are in tournament.drive.droneFolderId, the rest in clipsFolderId.',
      tags: 'type / typeGroup / players are optional tags set by the uploader (null / [] = not tagged). typeGroup: play, reaction, moment. phase: before / during / after the first and last points of the tournament, from recordedAt (else uploadedAt).',
      clipTypes: CLIP_TYPE_GROUPS.map(g => `${g.id} (${g.seconds}): ${g.types.map(t => t.id).join(', ')}`).join('; '),
    },
    tournament: { ...data.tournament, drive, moments, interviews: dayInterviews },
    matches: (data.matches || []).map(m => ({
      ...m,
      clips: clipsByMatch.get(m.id) || [],
      interviews: interviewsByMatch.get(m.id) || [],
    })),
  }
}
