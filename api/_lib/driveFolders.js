/**
 * ensureTournamentFolders — idempotent. Makes sure a tournament has
 *
 *   <league parent>/<tournament name>/{clips, entrevistas, drone}
 *
 * in Drive, creating whatever is missing (or was trashed), renaming the
 * tournament folder if the tournament was renamed, and saving every folder id.
 * Safe to call any number of times: on create, from the retry button, and
 * before each clip upload.
 *
 * `db` and `drive` are injected so this can be tested without Supabase or
 * Google:
 *   db.getDriveLeague(leagueId)      → row | null
 *   db.saveDriveLeague(row)
 *   db.getTournamentDrive(tid)       → row | null
 *   db.saveTournamentDrive(row)
 *   drive.createFolder({ name, parentId }) → { id }
 *   drive.getFile(id)                → file | null (null = gone/trashed)
 *   drive.renameFile(id, name)
 */

export const SUBFOLDERS = [
  { key: 'clips_folder_id',       name: 'clips' },
  { key: 'entrevistas_folder_id', name: 'entrevistas' },
  { key: 'drone_folder_id',       name: 'drone' },
]

/** Drive allows almost any name; only trim and keep it non-empty. */
export function folderName(name, fallback) {
  const n = String(name ?? '').replace(/[\r\n\t]+/g, ' ').trim()
  return n || fallback
}

export async function ensureTournamentFolders({ db, drive, league, tournament }) {
  const driveLeague = await db.getDriveLeague(league.id)
  if (!driveLeague?.enabled) return { skipped: 'league-not-enabled' }

  // 1. League parent folder (created once, at the root of My Drive)
  let parentId = driveLeague.parent_folder_id
  let parentName = folderName(driveLeague.parent_folder_name, folderName(league.name, 'Arenix'))
  const parent = parentId ? await drive.getFile(parentId) : null
  if (parent) {
    parentName = parent.name
  } else {
    parentId = (await drive.createFolder({ name: parentName })).id
  }
  if (parentId !== driveLeague.parent_folder_id || parentName !== driveLeague.parent_folder_name) {
    await db.saveDriveLeague({ ...driveLeague, parent_folder_id: parentId, parent_folder_name: parentName })
  }

  // 2. Tournament folder
  const wantedName = folderName(tournament.name, `Tournament ${tournament.id.slice(0, 8)}`)
  const current = (await db.getTournamentDrive(tournament.id)) || {}
  const row = { ...current, tournament_id: tournament.id }

  const root = current.root_folder_id ? await drive.getFile(current.root_folder_id) : null
  if (root) {
    if (root.name !== wantedName) await drive.renameFile(root.id, wantedName)
  } else {
    row.root_folder_id = (await drive.createFolder({ name: wantedName, parentId })).id
    // a new root means the old subfolders (if any) are not inside it
    for (const s of SUBFOLDERS) row[s.key] = null
  }

  // 3. Subfolders
  for (const s of SUBFOLDERS) {
    const existing = row[s.key] ? await drive.getFile(row[s.key]) : null
    if (!existing) row[s.key] = (await drive.createFolder({ name: s.name, parentId: row.root_folder_id })).id
  }

  row.folder_path = `${parentName}/${wantedName}`
  row.status = 'ready'
  row.error = null
  row.updated_at = new Date().toISOString()
  await db.saveTournamentDrive(row)
  return { folders: row }
}
