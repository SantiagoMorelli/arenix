/**
 * Google Drive integration (client side). Google calls happen in the
 * /api/drive/* functions with the platform owner's connection; the browser
 * only sends its Supabase session token. Clip bytes go straight from the
 * phone to Google through a resumable upload URL the server opens
 * (lib/clipUploadQueue.js drives that, piece by piece).
 */
import { supabase } from '../lib/supabase'
import { readRecordedAt } from '../lib/videoRecordedAt'

async function api(path, { method = 'GET', body, keepalive = false } = {}) {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.access_token) throw new Error('Not signed in')
  const res = await fetch(path, {
    method,
    keepalive,
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = new Error(json.error || `Request failed (${res.status})`)
    err.status = res.status
    throw err
  }
  return json
}

// ── Settings ────────────────────────────────────────────────────────────────

/** { connected, email?, league?: { enabled, canUpload, canManage } } */
export function getDriveSettings(leagueId) {
  return api(`/api/drive/settings${leagueId ? `?league=${encodeURIComponent(leagueId)}` : ''}`)
}

export function setLeagueDriveEnabled(leagueId, enabled) {
  return api('/api/drive/settings', { method: 'POST', body: { league: leagueId, enabled } })
}

/** Super admin: returns the Google consent URL to send the browser to. */
export async function getDriveConnectUrl() {
  const { url } = await api('/api/drive/connect', { method: 'POST' })
  return url
}

// ── Tournament folders ──────────────────────────────────────────────────────

/** Creates or repairs the tournament's Drive folders. Idempotent. */
export function ensureTournamentFolders(tournamentId) {
  return api('/api/drive/folders', { method: 'POST', body: { tournament: tournamentId } })
}

/**
 * Fire-and-forget version used right after a tournament is created. Never
 * throws and never blocks the caller: if Drive is off for the league, not
 * connected, or Google fails, the tournament is unaffected and the admin can
 * retry from the tournament menu.
 */
export function ensureTournamentFoldersInBackground(tournamentId) {
  api('/api/drive/folders', { method: 'POST', body: { tournament: tournamentId }, keepalive: true })
    .catch(err => console.warn('Drive folders not created (retry from the tournament menu):', err.message))
}

export async function fetchTournamentDrive(tournamentId) {
  const { data, error } = await supabase.from('tournament_drive').select('*').eq('tournament_id', tournamentId).maybeSingle()
  if (error) throw error
  return data
}

// ── Clips ───────────────────────────────────────────────────────────────────

/** Clips stuck as 'uploading' longer than this were abandoned (app closed mid-upload). */
export const STALE_UPLOAD_MS = 12 * 60 * 60 * 1000

const CLIP_COLUMNS = '*, match_clip_players(player_id)'

/** Flattens the joined tags: players → [player ids]. */
function withPlayers(row) {
  const { match_clip_players: links, ...clip } = row
  return { ...clip, players: (links || []).map(l => l.player_id) }
}

function visible(rows) {
  const staleBefore = Date.now() - STALE_UPLOAD_MS
  return (rows || []).map(withPlayers).filter(c => c.status !== 'uploading' || Date.parse(c.created_at) > staleBefore)
}

/** Clips and interviews of a match, with their tags. */
export async function fetchMatchClips(matchId) {
  const { data, error } = await supabase
    .from('match_clips')
    .select(CLIP_COLUMNS)
    .eq('match_id', matchId)
    .neq('status', 'failed')
    .order('created_at', { ascending: true })
  if (error) throw error
  return visible(data)
}

/** "Tournament moments": clips and interviews not tied to a match. */
export async function fetchTournamentMoments(tournamentId) {
  const { data, error } = await supabase
    .from('match_clips')
    .select(CLIP_COLUMNS)
    .eq('tournament_id', tournamentId)
    .eq('scope', 'tournament')
    .neq('status', 'failed')
    .order('created_at', { ascending: true })
  if (error) throw error
  return visible(data)
}

export async function fetchTournamentClips(tournamentId) {
  const { data, error } = await supabase.from('match_clips').select(CLIP_COLUMNS).eq('tournament_id', tournamentId).eq('status', 'ready')
  if (error) throw error
  return (data || []).map(withPlayers)
}

/**
 * Opens an upload for one file.
 *   target: { match } for a match clip, { tournament } for a tournament moment
 *   kind:   'clip' (default) or 'interview' (saved in the entrevistas folder)
 *   tags:   { clipType, players } (optional)
 * Reads when the video was filmed from the file itself when it can.
 * Returns { clip: { id, fileName, kind }, uploadUrl }. The bytes then go to
 * uploadUrl (see lib/resumableUpload.js) and finishClipUpload saves it.
 */
export async function startClipUpload(target, file, kind = 'clip', tags = {}) {
  const { recordedAt, source } = await readRecordedAt(file)
  return api('/api/drive/clips', {
    method: 'POST',
    body: {
      action: 'start',
      ...(target.match ? { match: target.match } : { tournament: target.tournament }),
      fileName: file.name,
      mimeType: file.type || null,
      size: file.size,
      recordedAt,
      recordedAtSource: source,
      kind,
      clipType: tags.clipType || null,
      players: tags.players || [],
    },
  })
}

/** Changes a clip's tags. Returns the updated row (players as ids). */
export async function tagClip(clipId, { clipType = null, players = [] }) {
  const { clip } = await api('/api/drive/clips', { method: 'POST', body: { action: 'tag', clip: clipId, clipType, players } })
  return clip
}

/** Marks the clip 'ready' once Drive has the whole file. Returns the saved row. */
export async function finishClipUpload(clipId, driveFileId) {
  const { clip } = await api('/api/drive/clips', { method: 'POST', body: { action: 'finish', clip: clipId, driveFileId } })
  return clip
}

/** Marks an abandoned upload as failed so it stops showing as "Uploading". Never throws. */
export function failClipUpload(clipId) {
  return api('/api/drive/clips', { method: 'POST', body: { action: 'fail', clip: clipId }, keepalive: true }).catch(() => {})
}
