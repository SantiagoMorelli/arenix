/* global Buffer, process */
import { describe, it, expect } from 'vitest'
import { randomBytes } from 'node:crypto'
import { encrypt, decrypt, makeState, readState } from '../../../api/_lib/secrets.js'
import { buildAuthUrl, getFile, startResumableUpload, emailFromIdToken } from '../../../api/_lib/googleDrive.js'
import { ensureTournamentFolders } from '../../../api/_lib/driveFolders.js'
import { clipFileName } from '../../../api/drive/clips.js'
import { attachDriveToExport } from '../storyExportDrive.js'
import { downloadToken } from '../../../api/drive/download-token.js'

const KEY = randomBytes(32).toString('base64')

describe('secrets', () => {
  it('round-trips the refresh token and rejects tampering', () => {
    const enc = encrypt('1//refresh-token', KEY)
    expect(enc).not.toContain('refresh')
    expect(decrypt(enc, KEY)).toBe('1//refresh-token')
    const parts = enc.split('.')
    parts[3] = Buffer.from('x' + parts[3]).toString('base64url')
    expect(() => decrypt(parts.join('.'), KEY)).toThrow()
    expect(() => decrypt(enc, randomBytes(32).toString('base64'))).toThrow()
  })

  it('signs OAuth state, expires it, and rejects edits', () => {
    const now = 1_000_000
    const s = makeState({ uid: 'u1' }, KEY, 600, now)
    expect(readState(s, KEY, now + 1000).uid).toBe('u1')
    expect(readState(s, KEY, now + 601_000)).toBeNull()
    const [p, sig] = s.split('.')
    const forged = Buffer.from(JSON.stringify({ uid: 'evil', exp: now + 9e9 })).toString('base64url')
    expect(readState(`${forged}.${sig}`, KEY, now)).toBeNull()
    expect(readState(`${p}.bad`, KEY, now)).toBeNull()
    expect(readState(undefined, KEY, now)).toBeNull()
  })
})

describe('googleDrive', () => {
  it('asks for an offline refresh token with only drive.file access', () => {
    const url = new URL(buildAuthUrl({ clientId: 'cid', redirectUri: 'https://x/cb', state: 'st' }))
    expect(url.searchParams.get('access_type')).toBe('offline')
    expect(url.searchParams.get('prompt')).toBe('consent')
    expect(url.searchParams.get('scope')).toBe('https://www.googleapis.com/auth/drive.file openid email')
    expect(url.searchParams.get('state')).toBe('st')
  })

  it('treats missing and trashed files as gone', async () => {
    const res = (status, body) => ({ ok: status < 400, status, statusText: '', text: async () => JSON.stringify(body) })
    expect(await getFile('t', 'a', undefined, async () => res(404, {}))).toBeNull()
    expect(await getFile('t', 'a', undefined, async () => res(200, { id: 'a', trashed: true }))).toBeNull()
    expect(await getFile('t', 'a', undefined, async () => res(200, { id: 'a', trashed: false }))).toMatchObject({ id: 'a' })
    await expect(getFile('t', 'a', undefined, async () => res(500, { error: { message: 'boom' } }))).rejects.toThrow('boom')
  })

  it('opens a resumable upload with the browser origin and returns the session URL', async () => {
    let seen
    const fake = async (url, init) => {
      seen = { url, init }
      return { ok: true, status: 200, headers: { get: (h) => (h === 'location' ? 'https://upload/session' : null) } }
    }
    const loc = await startResumableUpload('tok', {
      name: 'A vs B - 123456 - IMG.MOV', parentId: 'clips', mimeType: 'video/quicktime', size: 10,
      modifiedTime: '2026-12-14T01:00:00.000Z', appProperties: { arenixClipId: 'c1' }, origin: 'https://arenix-two.vercel.app',
    }, fake)
    expect(loc).toBe('https://upload/session')
    expect(seen.url).toContain('uploadType=resumable')
    expect(seen.init.headers.Origin).toBe('https://arenix-two.vercel.app')
    expect(seen.init.headers['X-Upload-Content-Length']).toBe('10')
    expect(JSON.parse(seen.init.body)).toMatchObject({ parents: ['clips'], appProperties: { arenixClipId: 'c1' }, modifiedTime: '2026-12-14T01:00:00.000Z' })
  })

  it('reads the email from the id token', () => {
    const payload = Buffer.from(JSON.stringify({ email: 'me@example.com' })).toString('base64url')
    expect(emailFromIdToken(`h.${payload}.s`)).toBe('me@example.com')
    expect(emailFromIdToken('garbage')).toBeNull()
  })
})

function fakeDrive(initial = {}) {
  const files = new Map(Object.entries(initial))
  let n = 0
  const calls = { created: [], renamed: [] }
  return {
    calls, files,
    createFolder: async ({ name, parentId }) => {
      const id = `f${++n}`
      files.set(id, { id, name, parentId })
      calls.created.push(name)
      return { id }
    },
    getFile: async (id) => files.get(id) || null,
    renameFile: async (id, name) => { files.get(id).name = name; calls.renamed.push(name) },
  }
}

function fakeDb({ driveLeague, tournamentDrive } = {}) {
  const state = { driveLeague, tournamentDrive }
  return {
    state,
    getDriveLeague: async () => state.driveLeague ?? null,
    saveDriveLeague: async (row) => { state.driveLeague = row },
    getTournamentDrive: async () => state.tournamentDrive ?? null,
    saveTournamentDrive: async (row) => { state.tournamentDrive = row },
  }
}

const league = { id: 'L1', name: 'Bondi Beach League' }
const tournament = { id: 'T1-aaaaaaaa', name: 'Good Vibes 4' }

describe('ensureTournamentFolders', () => {
  it('does nothing when the league is not turned on', async () => {
    const drive = fakeDrive()
    const db = fakeDb({ driveLeague: { league_id: 'L1', enabled: false } })
    expect(await ensureTournamentFolders({ db, drive, league, tournament })).toEqual({ skipped: 'league-not-enabled' })
    expect(drive.calls.created).toEqual([])
  })

  it('creates the league parent, the tournament folder and its 3 subfolders', async () => {
    const drive = fakeDrive()
    const db = fakeDb({ driveLeague: { league_id: 'L1', enabled: true } })
    const { folders } = await ensureTournamentFolders({ db, drive, league, tournament })
    expect(drive.calls.created).toEqual(['Bondi Beach League', 'Good Vibes 4', 'clips', 'entrevistas', 'drone'])
    expect(db.state.driveLeague.parent_folder_id).toBe('f1')
    expect(folders).toMatchObject({ status: 'ready', root_folder_id: 'f2', clips_folder_id: 'f3', folder_path: 'Bondi Beach League/Good Vibes 4' })
    expect(drive.files.get('f3').parentId).toBe('f2')
  })

  it('is idempotent and follows a tournament rename', async () => {
    const drive = fakeDrive()
    const db = fakeDb({ driveLeague: { league_id: 'L1', enabled: true } })
    await ensureTournamentFolders({ db, drive, league, tournament })
    await ensureTournamentFolders({ db, drive, league, tournament })
    expect(drive.calls.created).toHaveLength(5)
    await ensureTournamentFolders({ db, drive, league, tournament: { ...tournament, name: 'Good Vibes 4 (Final)' } })
    expect(drive.calls.created).toHaveLength(5)
    expect(drive.calls.renamed).toEqual(['Good Vibes 4 (Final)'])
    expect(db.state.tournamentDrive.folder_path).toBe('Bondi Beach League/Good Vibes 4 (Final)')
  })

  it('recreates a trashed tournament folder with fresh subfolders, keeping the parent', async () => {
    const drive = fakeDrive()
    const db = fakeDb({ driveLeague: { league_id: 'L1', enabled: true } })
    await ensureTournamentFolders({ db, drive, league, tournament })
    drive.files.delete('f2') // trashed in Drive
    const { folders } = await ensureTournamentFolders({ db, drive, league, tournament })
    expect(drive.calls.created.slice(5)).toEqual(['Good Vibes 4', 'clips', 'entrevistas', 'drone'])
    expect(drive.files.get(folders.root_folder_id).parentId).toBe('f1')
    expect(drive.files.get(folders.clips_folder_id).parentId).toBe(folders.root_folder_id)
  })
})

describe('clipFileName', () => {
  it('names clips by match, keeps the original name and strips unsafe characters', () => {
    expect(clipFileName({ team1: 'Sand/Kings', team2: 'Net:Ninjas', clipId: 'abcdef123456', originalName: 'IMG_4382.MOV' }))
      .toBe('Sand Kings vs Net Ninjas - abcdef - IMG_4382.MOV')
    expect(clipFileName({ clipId: 'abcdef123456', originalName: '' })).toBe('TBD vs TBD - abcdef - clip')
  })

  it('marks post-match interviews in the name', () => {
    expect(clipFileName({ team1: 'A', team2: 'B', clipId: 'abcdef123456', originalName: 'IMG_1.MOV', kind: 'interview' }))
      .toBe('Entrevista - A vs B - abcdef - IMG_1.MOV')
  })
})

describe('attachDriveToExport', () => {
  const base = { notes: { a: 1 }, tournament: { id: 'T1', name: 'GV4' }, matches: [{ id: 'm1' }, { id: 'm2' }] }

  it('adds folder ids and ready clips per match, in recording order', () => {
    const out = attachDriveToExport(base, {
      root_folder_id: 'r', clips_folder_id: 'c', entrevistas_folder_id: 'e', drone_folder_id: 'd',
      folder_path: 'Bondi Beach League/GV4', status: 'ready',
    }, [
      { id: 'k2', match_id: 'm1', status: 'ready', drive_file_id: 'F2', file_name: 'b', recorded_at: '2026-12-14T02:00:00Z' },
      { id: 'k1', match_id: 'm1', status: 'ready', drive_file_id: 'F1', file_name: 'a', recorded_at: '2026-12-14T01:00:00Z' },
      { id: 'k3', match_id: 'm1', status: 'uploading', file_name: 'c' },
    ])
    expect(out.tournament.drive).toMatchObject({ rootFolderId: 'r', clipsFolderId: 'c', folderPath: 'Bondi Beach League/GV4' })
    expect(out.matches[0].clips.map(c => c.driveFileId)).toEqual(['F1', 'F2'])
    expect(out.matches[1].clips).toEqual([])
    expect(out.notes.a).toBe(1)
  })

  it('splits post-match interviews from clips; rows without kind are clips', () => {
    const out = attachDriveToExport(base, { status: 'ready', root_folder_id: 'r', entrevistas_folder_id: 'e' }, [
      { id: 'k1', match_id: 'm1', status: 'ready', drive_file_id: 'F1', file_name: 'a', recorded_at: '2026-12-14T01:00:00Z' },
      { id: 'k2', match_id: 'm1', status: 'ready', kind: 'clip', drive_file_id: 'F2', file_name: 'b', recorded_at: '2026-12-14T02:00:00Z' },
      { id: 'k3', match_id: 'm1', status: 'ready', kind: 'interview', drive_file_id: 'I1', file_name: 'Entrevista - x', recorded_at: '2026-12-14T03:00:00Z' },
      { id: 'k4', match_id: 'm2', status: 'failed', kind: 'interview', drive_file_id: 'I2', file_name: 'y' },
    ])
    expect(out.matches[0].clips.map(c => c.driveFileId)).toEqual(['F1', 'F2'])
    expect(out.matches[0].interviews.map(c => c.driveFileId)).toEqual(['I1'])
    expect(out.matches[1].interviews).toEqual([])
    expect(out.tournament.drive.entrevistasFolderId).toBe('e')
  })

  it('works with no Drive data', () => {
    const out = attachDriveToExport(base, null, null)
    expect(out.tournament.drive).toBeNull()
    expect(out.matches.every(m => Array.isArray(m.clips) && m.clips.length === 0)).toBe(true)
    expect(out.matches.every(m => Array.isArray(m.interviews) && m.interviews.length === 0)).toBe(true)
  })
})

describe('download-token', () => {
  const req = (auth) => ({ headers: auth ? { authorization: auth } : {} })

  it('refuses without the export token', async () => {
    process.env.EXPORT_API_TOKEN = 'secret-export'
    await expect(downloadToken(req(), { getToken: async () => 'T', db: {} })).rejects.toMatchObject({ status: 401 })
    await expect(downloadToken(req('Bearer wrong'), { getToken: async () => 'T', db: {} })).rejects.toMatchObject({ status: 401 })
  })

  it('returns a short-lived drive.file token from Arenix\'s connection', async () => {
    process.env.EXPORT_API_TOKEN = 'secret-export'
    const out = await downloadToken(req('Bearer secret-export'), { getToken: async () => 'ya29.abc', db: {} })
    expect(out).toEqual({ accessToken: 'ya29.abc', tokenType: 'Bearer', expiresIn: 3300, scope: 'drive.file' })
  })

  it('refuses when the server has no export token set', async () => {
    delete process.env.EXPORT_API_TOKEN
    await expect(downloadToken(req('Bearer '), { getToken: async () => 'T', db: {} })).rejects.toMatchObject({ status: 401 })
  })
})
