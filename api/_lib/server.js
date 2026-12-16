/* global process */
/**
 * Shared server helpers for /api/drive/* (files under api/_lib are not
 * deployed as functions by Vercel).
 *
 * Vercel env vars (server-only):
 *   SUPABASE_URL (or VITE_SUPABASE_URL), SUPABASE_SERVICE_ROLE_KEY
 *   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET   from the Google Cloud OAuth client
 *   DRIVE_TOKEN_KEY                           openssl rand -base64 32
 *   APP_URL                                   e.g. https://arenix-two.vercel.app
 *                                             (the OAuth redirect URI is APP_URL/api/drive/callback)
 */
import { createClient } from '@supabase/supabase-js'
import { decrypt } from './secrets.js'
import { refreshAccessToken, createFolder, getFile, renameFile } from './googleDrive.js'
import { ensureTournamentFolders } from './driveFolders.js'

export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

const clean = (v) => (typeof v === 'string' ? v.trim().replace(/^(['"])(.*)\1$/, '$2') : v)

export function env(name) {
  return clean(process.env[name])
}

export function appUrl() {
  return (env('APP_URL') || 'https://arenix-two.vercel.app').replace(/\/+$/, '')
}

export function serviceClient() {
  const url = env('SUPABASE_URL') || env('VITE_SUPABASE_URL')
  const key = env('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) throw new HttpError(500, 'Server is missing Supabase settings')
  return createClient(url, key, { auth: { persistSession: false } })
}

/** The caller's Supabase session token → { user, isSuperAdmin }. */
export async function requireUser(req, db) {
  const header = req.headers.authorization || ''
  const jwt = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!jwt) throw new HttpError(401, 'Not signed in')
  const { data, error } = await db.auth.getUser(jwt)
  if (error || !data?.user) throw new HttpError(401, 'Not signed in')
  const { data: profile } = await db.from('profiles').select('is_super_admin').eq('id', data.user.id).maybeSingle()
  return { user: data.user, isSuperAdmin: !!profile?.is_super_admin }
}

/**
 * { isMember, isAdmin, canScore, canFilm } for a user in a league (super admin = all).
 * canFilm: league admins and the camera operators the admin picked (film_clips).
 */
export async function leagueAccess(db, userId, leagueId, isSuperAdmin = false) {
  if (isSuperAdmin) return { isMember: true, isAdmin: true, canScore: true, canFilm: true }
  const [roles, perms] = await Promise.all([
    db.from('league_member_roles').select('role').eq('league_id', leagueId).eq('user_id', userId),
    db.from('league_member_permissions').select('permission').eq('league_id', leagueId).eq('user_id', userId),
  ])
  if (roles.error) throw roles.error
  if (perms.error) throw perms.error
  const r = new Set((roles.data || []).map(x => x.role))
  const p = new Set((perms.data || []).map(x => x.permission))
  const isAdmin = r.has('admin')
  return { isMember: r.size > 0, isAdmin, canScore: isAdmin || p.has('score_match'), canFilm: isAdmin || p.has('film_clips') }
}

/** Fresh access token for the connected Google account, or HttpError 409. */
export async function driveAccessToken(db, fetchImpl = fetch) {
  const { data, error } = await db.from('drive_connection').select('refresh_token_enc').eq('id', 1).maybeSingle()
  if (error) throw error
  if (!data) throw new HttpError(409, 'Google Drive is not connected')
  const clientId = env('GOOGLE_CLIENT_ID')
  const clientSecret = env('GOOGLE_CLIENT_SECRET')
  const key = env('DRIVE_TOKEN_KEY')
  if (!clientId || !clientSecret || !key) throw new HttpError(500, 'Server is missing Google settings')
  const refreshToken = decrypt(data.refresh_token_enc, key)
  try {
    return await refreshAccessToken({ refreshToken, clientId, clientSecret }, fetchImpl)
  } catch (err) {
    // invalid_grant = revoked or expired: needs a new connection from Settings
    if (err?.body?.error === 'invalid_grant') throw new HttpError(409, 'Google Drive access expired; reconnect it in Settings')
    throw err
  }
}

/** Drive helpers bound to one access token, in the shape driveFolders expects. */
export function boundDrive(token, fetchImpl = fetch) {
  return {
    createFolder: (opts) => createFolder(token, opts, fetchImpl),
    getFile: (id, fields) => getFile(token, id, fields, fetchImpl),
    renameFile: (id, name) => renameFile(token, id, name, fetchImpl),
  }
}

/** Supabase-backed db object for ensureTournamentFolders. */
export function folderDb(db) {
  const one = async (q) => {
    const { data, error } = await q.maybeSingle()
    if (error) throw error
    return data
  }
  const upsert = async (table, row, onConflict) => {
    const { error } = await db.from(table).upsert(row, { onConflict })
    if (error) throw error
  }
  return {
    getDriveLeague: (leagueId) => one(db.from('drive_leagues').select('*').eq('league_id', leagueId)),
    saveDriveLeague: (row) => upsert('drive_leagues', { ...row, updated_at: new Date().toISOString() }, 'league_id'),
    getTournamentDrive: (tid) => one(db.from('tournament_drive').select('*').eq('tournament_id', tid)),
    saveTournamentDrive: (row) => upsert('tournament_drive', row, 'tournament_id'),
  }
}

/** Wraps a handler: method check, JSON errors, HttpError → its status. */
export function handler(methods, fn) {
  return async (req, res) => {
    if (!methods.includes(req.method)) return res.status(405).json({ error: `Use ${methods.join(' or ')}` })
    res.setHeader('Cache-Control', 'no-store')
    try {
      return await fn(req, res)
    } catch (err) {
      if (err instanceof HttpError) return res.status(err.status).json({ error: err.message })
      if (err?.name === 'DriveError') {
        console.error(`${req.url} Google error`, err.message)
        return res.status(502).json({ error: `Google Drive: ${err.message}` })
      }
      console.error(`${req.url} failed`, err)
      return res.status(500).json({ error: 'Something went wrong' })
    }
  }
}

export function body(req) {
  if (req.body && typeof req.body === 'object') return req.body
  try { return JSON.parse(req.body || '{}') } catch { return {} }
}

/**
 * Loads tournament + league and runs ensureTournamentFolders. On failure the
 * error is recorded on tournament_drive (status 'error') and rethrown.
 */
export async function ensureFoldersFor(db, tournamentId, { ensure = ensureTournamentFolders, fetchImpl = fetch } = {}) {
  const { data: tournament, error } = await db.from('tournaments').select('id, name, league_id').eq('id', tournamentId).maybeSingle()
  if (error) throw error
  if (!tournament) throw new HttpError(404, 'Tournament not found')
  const { data: league, error: lErr } = await db.from('leagues').select('id, name').eq('id', tournament.league_id).single()
  if (lErr) throw lErr

  const fdb = folderDb(db)
  const driveLeague = await fdb.getDriveLeague(league.id)
  if (!driveLeague?.enabled) return { tournament, league, skipped: 'league-not-enabled' }

  try {
    const token = await driveAccessToken(db, fetchImpl)
    const result = await ensure({ db: fdb, drive: boundDrive(token, fetchImpl), league, tournament })
    return { tournament, league, ...result }
  } catch (err) {
    const existing = await fdb.getTournamentDrive(tournament.id).catch(() => null)
    await fdb.saveTournamentDrive({
      ...(existing || {}), tournament_id: tournament.id, status: 'error',
      error: String(err?.message || err).slice(0, 500), updated_at: new Date().toISOString(),
    }).catch(() => {})
    throw err
  }
}
