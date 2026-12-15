/* global process */
/**
 * GET /api/drive/download-token
 *   Authorization: Bearer <EXPORT_API_TOKEN>
 *   → { accessToken, tokenType: 'Bearer', expiresIn, scope: 'drive.file' }
 *
 * For the video pipeline on the Mac: when a clip from the story export is not
 * synced by Google Drive desktop yet, the pipeline downloads it straight from
 * Google with this token:
 *   GET https://www.googleapis.com/drive/v3/files/<driveFileId>?alt=media
 *   Authorization: Bearer <accessToken>
 *
 * The token comes from Arenix's own Google connection, so the Mac needs no
 * Google sign-in. It has the drive.file scope: it can only open files that
 * Arenix created (tournament folders, clips, interviews), never the rest of
 * the Drive. It lasts about an hour; ask again when it runs out.
 * Same protection as /api/story-export: the EXPORT_API_TOKEN bearer.
 */
import { handler, serviceClient, driveAccessToken, HttpError } from '../_lib/server.js'

export function checkExportToken(req, token = process.env.EXPORT_API_TOKEN) {
  const auth = req.headers?.authorization || ''
  if (!token || auth !== `Bearer ${token}`) throw new HttpError(401, 'Unauthorized')
}

export async function downloadToken(req, { getToken = (db) => driveAccessToken(db), db = null } = {}) {
  checkExportToken(req)
  const accessToken = await getToken(db || serviceClient())
  // Google access tokens last 3600 s; leave a margin so callers refresh early.
  return { accessToken, tokenType: 'Bearer', expiresIn: 3300, scope: 'drive.file' }
}

export default handler(['GET'], async (req, res) => {
  return res.status(200).json(await downloadToken(req))
})
