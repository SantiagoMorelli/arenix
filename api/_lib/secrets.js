/* global Buffer */
/**
 * Encryption for the stored Google refresh token, and signed OAuth state.
 * Both use DRIVE_TOKEN_KEY: 32 random bytes, base64
 * (generate with: openssl rand -base64 32).
 */
import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

function keyFrom(b64) {
  const key = Buffer.from(b64 || '', 'base64')
  if (key.length !== 32) throw new Error('DRIVE_TOKEN_KEY must be 32 bytes, base64')
  return key
}

/** AES-256-GCM. Output: v1.<iv>.<tag>.<ciphertext>, all base64url. */
export function encrypt(plain, keyB64) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', keyFrom(keyB64), iv)
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return ['v1', iv, tag, enc].map((x, i) => (i === 0 ? x : x.toString('base64url'))).join('.')
}

export function decrypt(token, keyB64) {
  const [v, iv, tag, enc] = String(token).split('.')
  if (v !== 'v1' || !iv || !tag || !enc) throw new Error('Bad encrypted value')
  const decipher = createDecipheriv('aes-256-gcm', keyFrom(keyB64), Buffer.from(iv, 'base64url'))
  decipher.setAuthTag(Buffer.from(tag, 'base64url'))
  return Buffer.concat([decipher.update(Buffer.from(enc, 'base64url')), decipher.final()]).toString('utf8')
}

function sign(payload, keyB64) {
  return createHmac('sha256', keyFrom(keyB64)).update(payload).digest('base64url')
}

/** state = base64url(json).signature, valid for ttlSeconds. */
export function makeState(data, keyB64, ttlSeconds = 600, now = Date.now()) {
  const payload = Buffer.from(JSON.stringify({ ...data, exp: now + ttlSeconds * 1000, n: randomBytes(8).toString('hex') })).toString('base64url')
  return `${payload}.${sign(payload, keyB64)}`
}

export function readState(state, keyB64, now = Date.now()) {
  const [payload, sig] = String(state || '').split('.')
  if (!payload || !sig) return null
  const expected = Buffer.from(sign(payload, keyB64))
  const given = Buffer.from(sig)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    if (!data.exp || data.exp < now) return null
    return data
  } catch {
    return null
  }
}
