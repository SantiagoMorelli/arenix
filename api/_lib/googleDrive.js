/* global Buffer */
/**
 * Small Google OAuth + Drive v3 client for the /api/drive/* functions.
 * Plain fetch, no SDK. Every function takes `fetchImpl` last so tests can
 * pass a fake.
 *
 * Scope is drive.file: Arenix only sees the folders and files it creates.
 * It cannot see or touch anything else in the Drive.
 */

export const SCOPES = ['https://www.googleapis.com/auth/drive.file', 'openid', 'email']
const FOLDER_MIME = 'application/vnd.google-apps.folder'
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const FILES_URL = 'https://www.googleapis.com/drive/v3/files'
const UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files'

export class DriveError extends Error {
  constructor(message, status, body) {
    super(message)
    this.name = 'DriveError'
    this.status = status
    this.body = body
  }
}

async function asJson(res, what) {
  const text = await res.text()
  let body
  try { body = text ? JSON.parse(text) : {} } catch { body = { raw: text } }
  if (!res.ok) {
    const msg = body?.error?.message || body?.error_description || body?.error || res.statusText
    throw new DriveError(`${what} failed (${res.status}): ${msg}`, res.status, body)
  }
  return body
}

// ── OAuth ────────────────────────────────────────────────────────────────────

export function buildAuthUrl({ clientId, redirectUri, state }) {
  const p = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: SCOPES.join(' '),
    access_type: 'offline',     // we need a refresh token
    prompt: 'consent',          // and Google only re-sends it with consent
    include_granted_scopes: 'true',
    state,
  })
  return `${AUTH_URL}?${p}`
}

export async function exchangeCode({ code, clientId, clientSecret, redirectUri }, fetchImpl = fetch) {
  const res = await fetchImpl(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code, client_id: clientId, client_secret: clientSecret,
      redirect_uri: redirectUri, grant_type: 'authorization_code',
    }),
  })
  return asJson(res, 'Token exchange')
}

export async function refreshAccessToken({ refreshToken, clientId, clientSecret }, fetchImpl = fetch) {
  const res = await fetchImpl(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      refresh_token: refreshToken, client_id: clientId, client_secret: clientSecret,
      grant_type: 'refresh_token',
    }),
  })
  const body = await asJson(res, 'Token refresh')
  return body.access_token
}

/** Email inside the id_token Google returns with the openid+email scopes. */
export function emailFromIdToken(idToken) {
  if (!idToken) return null
  try {
    const payload = idToken.split('.')[1]
    const json = Buffer.from(payload.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')
    return JSON.parse(json).email ?? null
  } catch {
    return null
  }
}

// ── Drive ────────────────────────────────────────────────────────────────────

function auth(token) {
  return { Authorization: `Bearer ${token}` }
}

export async function createFolder(token, { name, parentId }, fetchImpl = fetch) {
  const res = await fetchImpl(`${FILES_URL}?fields=id,name`, {
    method: 'POST',
    headers: { ...auth(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, mimeType: FOLDER_MIME, ...(parentId ? { parents: [parentId] } : {}) }),
  })
  return asJson(res, `Create folder "${name}"`)
}

/** Returns the file, or null if it is gone, trashed or not visible to the app. */
export async function getFile(token, fileId, fields = 'id,name,trashed,parents,appProperties,size,mimeType', fetchImpl = fetch) {
  if (!fileId) return null
  const res = await fetchImpl(`${FILES_URL}/${encodeURIComponent(fileId)}?fields=${encodeURIComponent(fields)}`, {
    headers: auth(token),
  })
  if (res.status === 404) return null
  const file = await asJson(res, 'Get file')
  return file.trashed ? null : file
}

export async function renameFile(token, fileId, name, fetchImpl = fetch) {
  const res = await fetchImpl(`${FILES_URL}/${encodeURIComponent(fileId)}?fields=id,name`, {
    method: 'PATCH',
    headers: { ...auth(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  })
  return asJson(res, 'Rename')
}

/**
 * Starts a resumable upload and returns the session URL. The browser then PUTs
 * the file bytes straight to that URL, so big videos never pass through Vercel
 * (whose request bodies are capped at 4.5 MB). Passing the browser's Origin
 * here is what makes Google answer the browser's PUT with CORS headers.
 */
export async function startResumableUpload(token, { name, parentId, mimeType, size, modifiedTime, appProperties, origin }, fetchImpl = fetch) {
  const headers = {
    ...auth(token),
    'Content-Type': 'application/json; charset=UTF-8',
    'X-Upload-Content-Type': mimeType || 'application/octet-stream',
  }
  if (size) headers['X-Upload-Content-Length'] = String(size)
  if (origin) headers.Origin = origin
  const meta = { name, parents: [parentId], ...(mimeType ? { mimeType } : {}), ...(appProperties ? { appProperties } : {}) }
  if (modifiedTime) meta.modifiedTime = modifiedTime
  const res = await fetchImpl(`${UPLOAD_URL}?uploadType=resumable&fields=id,name,size`, {
    method: 'POST',
    headers,
    body: JSON.stringify(meta),
  })
  if (!res.ok) await asJson(res, 'Start upload')
  const location = res.headers.get('location')
  if (!location) throw new DriveError('Start upload returned no session URL', res.status)
  return location
}
