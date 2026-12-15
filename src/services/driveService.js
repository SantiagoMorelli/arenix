/**
 * Google Drive integration (client side). Google calls happen in the
 * /api/drive/* functions with the platform owner's connection; the browser
 * only sends its Supabase session token. Clip bytes go straight from the
 * phone to Google through a resumable upload URL the server opens.
 */
import { supabase } from '../lib/supabase'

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

export async function fetchMatchClips(matchId) {
  const { data, error } = await supabase
    .from('match_clips')
    .select('*')
    .eq('match_id', matchId)
    .neq('status', 'failed')
    .order('created_at', { ascending: true })
  if (error) throw error
  return data || []
}

export async function fetchTournamentClips(tournamentId) {
  const { data, error } = await supabase.from('match_clips').select('*').eq('tournament_id', tournamentId).eq('status', 'ready')
  if (error) throw error
  return data || []
}

function putFile(uploadUrl, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', uploadUrl)
    if (file.type) xhr.setRequestHeader('Content-Type', file.type)
    xhr.upload.onprogress = (e) => { if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total) }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try { resolve(JSON.parse(xhr.responseText)) } catch { reject(new Error('Unexpected upload response')) }
      } else reject(new Error(`Upload failed (${xhr.status})`))
    }
    xhr.onerror = () => reject(new Error('Upload failed: check your connection'))
    xhr.send(file)
  })
}

/**
 * Uploads one file to a match. kind: 'clip' (default) or 'interview'
 * (post-match interview, saved in the entrevistas folder). onProgress gets 0..1.
 * Returns the saved match_clips row.
 */
export async function uploadMatchClip(matchId, file, onProgress, kind = 'clip') {
  const { clip, uploadUrl } = await api('/api/drive/clips', {
    method: 'POST',
    body: {
      action: 'start',
      match: matchId,
      fileName: file.name,
      mimeType: file.type || null,
      size: file.size,
      recordedAt: file.lastModified ? new Date(file.lastModified).toISOString() : null,
      kind,
    },
  })
  try {
    const driveFile = await putFile(uploadUrl, file, onProgress)
    const { clip: saved } = await api('/api/drive/clips', {
      method: 'POST',
      body: { action: 'finish', clip: clip.id, driveFileId: driveFile.id },
    })
    return saved
  } catch (err) {
    api('/api/drive/clips', { method: 'POST', body: { action: 'fail', clip: clip.id } }).catch(() => {})
    throw err
  }
}
