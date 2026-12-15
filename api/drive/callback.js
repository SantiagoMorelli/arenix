/**
 * GET /api/drive/callback?code=…&state=…   (Google redirects here)
 * Stores the encrypted refresh token, then sends the browser back to
 * /settings?drive=connected (or ?drive=error).
 */
import { handler, serviceClient, env, appUrl } from '../_lib/server.js'
import { readState, encrypt } from '../_lib/secrets.js'
import { exchangeCode, emailFromIdToken } from '../_lib/googleDrive.js'

export default handler(['GET'], async (req, res) => {
  const back = (status) => res.redirect(302, `${appUrl()}/settings?drive=${status}`)
  const key = env('DRIVE_TOKEN_KEY')
  const state = readState(req.query.state, key)
  if (!state?.uid || req.query.error || !req.query.code) return back('error')

  const db = serviceClient()
  const { data: profile } = await db.from('profiles').select('is_super_admin').eq('id', state.uid).maybeSingle()
  if (!profile?.is_super_admin) return back('error')

  let tokens
  try {
    tokens = await exchangeCode({
      code: req.query.code,
      clientId: env('GOOGLE_CLIENT_ID'),
      clientSecret: env('GOOGLE_CLIENT_SECRET'),
      redirectUri: `${appUrl()}/api/drive/callback`,
    })
  } catch (err) {
    console.error('drive callback: token exchange failed', err?.message)
    return back('error')
  }
  if (!tokens.refresh_token) return back('error')
  if (!String(tokens.scope || '').includes('drive.file')) return back('noscope')

  const { error } = await db.from('drive_connection').upsert({
    id: 1,
    google_email: emailFromIdToken(tokens.id_token),
    refresh_token_enc: encrypt(tokens.refresh_token, key),
    scope: tokens.scope,
    connected_by: state.uid,
    connected_at: new Date().toISOString(),
  }, { onConflict: 'id' })
  if (error) {
    console.error('drive callback: save failed', error)
    return back('error')
  }
  return back('connected')
})
