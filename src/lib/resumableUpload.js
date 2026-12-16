/**
 * Chunked upload to a Google Drive resumable session, able to pick up where
 * it stopped. The server opens the session (POST /api/drive/clips 'start');
 * the phone sends the file to its URL in 8 MB pieces. When the signal drops,
 * the next attempt asks Google how many bytes it already has and sends only
 * the rest, instead of starting the clip again from zero.
 *
 * Google replies 308 after each piece it kept (Range: bytes=0-N) and 200/201
 * with the file's JSON after the last one. A session lives about a week; after
 * that Google answers 404/410 and the upload has to start over.
 */

// Pieces must be a multiple of 256 KiB (except the last one).
export const CHUNK_BYTES = 8 * 1024 * 1024
// No progress at all for this long means the connection is stuck.
const STALL_MS = 45_000

export class UploadError extends Error {
  /** retryable: try again later from the saved point. sessionGone: start a new session. */
  constructor(message, { status = 0, retryable = false, sessionGone = false } = {}) {
    super(message)
    this.name = 'UploadError'
    this.status = status
    this.retryable = retryable
    this.sessionGone = sessionGone
  }
}

/** "bytes=0-1234" → 1235 (next byte to send). null when absent. */
export function nextOffsetFromRange(range) {
  const m = /bytes=\d+-(\d+)/.exec(range || '')
  return m ? Number(m[1]) + 1 : null
}

function httpError(status) {
  if (status === 404 || status === 410) {
    return new UploadError('The upload expired, starting it again', { status, sessionGone: true, retryable: true })
  }
  if (status === 408 || status === 429 || status >= 500) {
    return new UploadError(`Google Drive is busy (${status})`, { status, retryable: true })
  }
  return new UploadError(`Upload failed (${status})`, { status })
}

function parseFile(text) {
  try { return JSON.parse(text) } catch { throw new UploadError('Unexpected upload response') }
}

/**
 * One PUT with XMLHttpRequest (fetch can't report upload progress).
 * Resolves { status, range, text }; rejects with a retryable UploadError when
 * the network fails or nothing moves for STALL_MS.
 */
export function xhrSend({ url, body, headers = {}, onProgress }) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    let last = Date.now()
    const watchdog = setInterval(() => {
      if (Date.now() - last > STALL_MS) xhr.abort()
    }, 5_000)
    const done = (fn) => (arg) => { clearInterval(watchdog); fn(arg) }
    xhr.open('PUT', url)
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v)
    xhr.upload.onprogress = (e) => { last = Date.now(); if (e.lengthComputable) onProgress?.(e.loaded) }
    xhr.onload = done(() => resolve({ status: xhr.status, range: xhr.getResponseHeader('Range'), text: xhr.responseText }))
    const lost = done(() => reject(new UploadError('Connection lost', { retryable: true })))
    xhr.onerror = lost
    xhr.onabort = lost
    xhr.ontimeout = lost
    xhr.send(body)
  })
}

/**
 * Asks Google how much of the file it already has.
 * → { file } when the upload is already complete, else { offset }
 *   (offset null when Google didn't say; the caller keeps its own count).
 */
export async function queryUploadOffset({ url, total, send = xhrSend }) {
  const res = await send({ url, body: null, headers: { 'Content-Range': `bytes */${total}` } })
  if (res.status === 200 || res.status === 201) return { file: parseFile(res.text) }
  if (res.status === 308) return { offset: nextOffsetFromRange(res.range) ?? (res.range === null ? null : 0) }
  throw httpError(res.status)
}

/**
 * Sends `file` from `offset` to the end, piece by piece.
 *   onProgress(0..1)  overall progress
 *   onOffset(n)       bytes Google has confirmed, to resume from later
 * Resolves the Drive file JSON ({ id, name, size }).
 */
export async function uploadFromOffset({ url, file, offset = 0, chunkSize = CHUNK_BYTES, send = xhrSend, onProgress, onOffset }) {
  const total = file.size
  if (total === 0) {
    const res = await send({ url, body: file, headers: {} })
    if (res.status === 200 || res.status === 201) return parseFile(res.text)
    throw httpError(res.status)
  }
  let pos = offset
  for (;;) {
    const end = Math.min(pos + chunkSize, total)
    const from = pos
    const res = await send({
      url,
      body: file.slice(from, end),
      headers: { 'Content-Range': `bytes ${from}-${end - 1}/${total}` },
      onProgress: (loaded) => onProgress?.(Math.min(1, (from + loaded) / total)),
    })
    if (res.status === 200 || res.status === 201) {
      onProgress?.(1)
      return parseFile(res.text)
    }
    if (res.status !== 308) throw httpError(res.status)
    // Google says what it kept; if the header can't be read, the whole piece was taken.
    const next = nextOffsetFromRange(res.range) ?? end
    if (next <= from && end > from && res.range) {
      // Google kept nothing of this piece: treat as a dropped connection.
      throw new UploadError('Connection lost', { retryable: true })
    }
    pos = Math.min(next, total)
    onOffset?.(pos)
    onProgress?.(pos / total)
    if (pos >= total) {
      // Everything is there but Google hasn't sent the file yet: ask once.
      const q = await queryUploadOffset({ url, total, send })
      if (q.file) return q.file
      throw new UploadError('Upload did not complete', { retryable: true })
    }
  }
}
