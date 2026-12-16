/**
 * When was this video filmed? Reads the creation time stored inside an
 * MP4 / MOV file (QuickTime 'mvhd' box, seconds since 1904, UTC), without
 * reading the whole file: only the box headers and the 'moov' box.
 *
 * iPhone pickers give a File whose date is when it was picked, not filmed,
 * so the file's own lastModified is only a fallback. A WhatsApp copy is
 * re-encoded and carries the time it was sent instead.
 *
 * readRecordedAt(file) → { recordedAt: ISO string | null, source: 'video' | 'file' | null }
 */

const MAC_EPOCH_OFFSET = 2082844800 // seconds from 1904-01-01 to 1970-01-01
const MAX_MOOV_BYTES = 32 * 1024 * 1024
const MIN_VALID = Date.UTC(2005, 0, 1)

async function read(file, start, length) {
  const buf = await file.slice(start, start + length).arrayBuffer()
  return new DataView(buf)
}

function type(view, at) {
  return String.fromCharCode(view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2), view.getUint8(at + 3))
}

/** Box size, handling 64-bit sizes and "to end of file". */
function boxSize(view, at, remaining) {
  const size = view.getUint32(at)
  if (size === 1) return { size: Number(view.getBigUint64(at + 8)), header: 16 }
  if (size === 0) return { size: remaining, header: 8 }
  return { size, header: 8 }
}

/** Finds the creation time inside a moov box (a DataView over the whole box). */
export function creationTimeFromMoov(view) {
  // mvhd is a direct child of moov; walk the children
  let at = 8
  while (at + 8 <= view.byteLength) {
    const { size, header } = boxSize(view, at, view.byteLength - at)
    if (size < 8) break
    if (type(view, at + 4) === 'mvhd') {
      const body = at + header
      const version = view.getUint8(body)
      const secs = version === 1
        ? Number(view.getBigUint64(body + 4))
        : view.getUint32(body + 4)
      if (!secs) return null
      const ms = (secs - MAC_EPOCH_OFFSET) * 1000
      return ms >= MIN_VALID && ms <= Date.now() + 86_400_000 ? new Date(ms).toISOString() : null
    }
    at += size
  }
  return null
}

async function videoCreationTime(file) {
  let at = 0
  for (let i = 0; i < 64 && at + 8 <= file.size; i++) {
    const head = await read(file, at, 16)
    if (head.byteLength < 8) return null
    const { size } = boxSize(head, 0, file.size - at)
    if (size < 8) return null
    if (type(head, 4) === 'moov') {
      if (size > MAX_MOOV_BYTES) return null
      return creationTimeFromMoov(await read(file, at, size))
    }
    at += size
  }
  return null
}

export async function readRecordedAt(file) {
  const looksLikeVideo = /^video\//.test(file.type || '') || /\.(mov|mp4|m4v)$/i.test(file.name || '')
  if (looksLikeVideo) {
    try {
      const recordedAt = await videoCreationTime(file)
      if (recordedAt) return { recordedAt, source: 'video' }
    } catch {
      // unreadable box structure: fall back to the file date
    }
  }
  // A file date from the last few minutes is just when it was picked.
  if (file.lastModified && file.lastModified < Date.now() - 5 * 60_000) {
    return { recordedAt: new Date(file.lastModified).toISOString(), source: 'file' }
  }
  return { recordedAt: null, source: null }
}
