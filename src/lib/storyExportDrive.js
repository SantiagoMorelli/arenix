/**
 * Adds the Google Drive side of a tournament to a story export:
 *   tournament.drive  folder ids + path (null when the tournament has none)
 *   matches[].clips   clips uploaded from the app for that match, oldest first
 *
 * Shared by the app's "Download Story Export" and /api/story-export.
 * `driveRow` is a tournament_drive row, `clipRows` are match_clips rows.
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

  const byMatch = new Map()
  for (const c of clipRows || []) {
    if (c.status !== 'ready') continue
    const list = byMatch.get(c.match_id) || []
    list.push({
      id: c.id,
      driveFileId: c.drive_file_id,
      fileName: c.file_name,
      originalName: c.original_name ?? null,
      mimeType: c.mime_type ?? null,
      sizeBytes: c.size_bytes ?? null,
      recordedAt: c.recorded_at ?? null,
      uploadedAt: c.created_at ?? null,
    })
    byMatch.set(c.match_id, list)
  }
  const when = (c) => c.recordedAt || c.uploadedAt || ''
  for (const list of byMatch.values()) list.sort((a, b) => when(a).localeCompare(when(b)))

  return {
    ...data,
    notes: {
      ...(data.notes || {}),
      clips: 'matches[].clips are files uploaded from Arenix into tournament.drive.clipsFolderId (Drive file ids). recordedAt is the phone file time when available.',
    },
    tournament: { ...data.tournament, drive },
    matches: (data.matches || []).map(m => ({ ...m, clips: byMatch.get(m.id) || [] })),
  }
}
