/**
 * POST /api/drive/connect   (super admin only)
 * → { url }  The browser goes to that Google consent page; Google comes back
 *            to /api/drive/callback with the code.
 */
import { handler, serviceClient, requireUser, env, appUrl, HttpError } from '../_lib/server.js'
import { makeState } from '../_lib/secrets.js'
import { buildAuthUrl } from '../_lib/googleDrive.js'

export default handler(['POST'], async (req, res) => {
  const db = serviceClient()
  const { user, isSuperAdmin } = await requireUser(req, db)
  if (!isSuperAdmin) throw new HttpError(403, 'Only the platform admin can connect Google Drive')

  const clientId = env('GOOGLE_CLIENT_ID')
  const key = env('DRIVE_TOKEN_KEY')
  if (!clientId || !key || !env('GOOGLE_CLIENT_SECRET')) throw new HttpError(500, 'Server is missing Google settings')

  const state = makeState({ uid: user.id }, key)
  const url = buildAuthUrl({ clientId, redirectUri: `${appUrl()}/api/drive/callback`, state })
  return res.status(200).json({ url })
})
