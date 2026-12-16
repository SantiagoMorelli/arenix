/**
 * App-wide queue of clip and interview uploads.
 *
 * It lives outside React, so uploads keep going when the clips sheet is
 * closed or the user moves to another screen. Only closing or reloading
 * Arenix stops them (the ClipUploadIndicator warns before that).
 *
 * Files go one at a time (phones on beach Wi-Fi do better that way). A dropped
 * connection doesn't lose the clip: the item waits for signal, then carries on
 * from the last piece Google confirmed. After several tries with no progress
 * it stops as 'failed' and the user can tap Retry, which resumes too.
 *
 * Item: { key, target, targetKey, label, name, kind, tags, size, status,
 *         progress, error, clipId, uploadUrl, offset, driveFileId }
 *   target: { match } or { tournament }; targetKey: 'm:<id>' / 't:<id>'
 * status: 'queued' | 'uploading' | 'waiting' (lost signal, will retry)
 *       | 'failed' (needs a tap on Retry) | 'done'
 */
import { startClipUpload, finishClipUpload, failClipUpload } from '../services/driveService'
import { uploadFromOffset, queryUploadOffset, UploadError } from './resumableUpload'

const RETRY_DELAYS_S = [2, 5, 10, 20, 30, 60]

let items = []
let openSheets = 0
const listeners = new Set()
const files = new Map() // key → File (kept out of the snapshot)
let running = false
let nextKey = 1

function emit() {
  for (const fn of listeners) fn()
}

function patch(key, p) {
  items = items.map(it => (it.key === key ? { ...it, ...p } : it))
  emit()
}

function get(key) {
  return items.find(it => it.key === key)
}

// ── Subscriptions (useSyncExternalStore) ────────────────────────────────────

export function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function getSnapshot() {
  return items
}

export function getOpenSheets() {
  return openSheets
}

/** Clips sheets call this while open, so the floating indicator steps aside. */
export function registerOpenSheet() {
  openSheets += 1
  emit()
  return () => { openSheets -= 1; emit() }
}

export const isActive = (it) => it.status === 'queued' || it.status === 'uploading' || it.status === 'waiting'

// ── Actions ─────────────────────────────────────────────────────────────────

/** 'm:<match id>' or 't:<tournament id>': which sheet an upload belongs to. */
export const targetKeyOf = (target) => (target.match ? `m:${target.match}` : `t:${target.tournament}`)

/**
 * Adds files to the queue and starts uploading.
 *   target: { match } or { tournament }
 *   kind:   'clip' | 'interview'
 *   label:  names the match or tournament in the app-wide uploads list
 *   tags:   { clipType, players } applied to every file of this batch
 */
export function addFiles(target, fileList, kind = 'clip', label = '', tags = {}) {
  const added = Array.from(fileList || []).map(file => {
    const key = `u${nextKey++}`
    files.set(key, file)
    return {
      key, target, targetKey: targetKeyOf(target), label, kind, tags,
      name: file.name, size: file.size,
      status: 'queued', progress: 0, error: null,
      clipId: null, uploadUrl: null, offset: 0, driveFileId: null,
    }
  })
  if (!added.length) return
  items = [...items, ...added]
  emit()
  run()
}

/** Puts a failed item back in the queue; it resumes where it stopped. */
export function retry(key) {
  const it = get(key)
  if (!it || it.status !== 'failed') return
  patch(key, { status: 'queued', error: null })
  run()
}

/** Removes a failed or finished item. A failed one is marked failed in Arenix too. */
export function remove(key) {
  const it = get(key)
  if (!it || isActive(it)) return
  if (it.status === 'failed' && it.clipId) failClipUpload(it.clipId)
  files.delete(key)
  items = items.filter(x => x.key !== key)
  emit()
}

/** Drops finished items of one sheet (or all): they show in the saved list instead. */
export function clearDone(targetKey) {
  const before = items.length
  items = items.filter(it => !(it.status === 'done' && (!targetKey || it.targetKey === targetKey)))
  if (items.length !== before) emit()
}

// ── Worker ──────────────────────────────────────────────────────────────────

const sleep = (ms) => new Promise(r => setTimeout(r, ms))

/** Resolves once the phone has signal and Arenix is on screen. */
function untilReady() {
  const ready = () => navigator.onLine !== false && document.visibilityState !== 'hidden'
  if (ready()) return Promise.resolve()
  return new Promise(resolve => {
    const check = () => {
      if (!ready()) return
      window.removeEventListener('online', check)
      document.removeEventListener('visibilitychange', check)
      clearInterval(timer)
      resolve()
    }
    window.addEventListener('online', check)
    document.addEventListener('visibilitychange', check)
    const timer = setInterval(check, 5_000)
  })
}

function isRetryable(err) {
  if (err instanceof UploadError) return err.retryable
  // fetch to our own API: network failure (TypeError) or a server hiccup
  return !err?.status || err.status === 408 || err.status === 429 || err.status >= 500
}

/** One pass at an item: open (or resume) the Drive session, send, save. */
async function attempt(key) {
  const file = files.get(key)
  let it = get(key)
  if (!file) throw new UploadError('The file is no longer available, pick it again')

  if (!it.driveFileId) {
    let offset = it.offset
    if (it.uploadUrl) {
      // Resuming: ask Google how much it already has.
      const q = await queryUploadOffset({ url: it.uploadUrl, total: file.size })
      if (q.file) {
        patch(key, { driveFileId: q.file.id, progress: 1 })
      } else if (q.offset != null) {
        offset = q.offset
      }
    } else {
      const { clip, uploadUrl } = await startClipUpload(it.target, file, it.kind, it.tags)
      patch(key, { clipId: clip.id, uploadUrl, offset: 0 })
      offset = 0
    }
    it = get(key)
    if (!it.driveFileId) {
      const driveFile = await uploadFromOffset({
        url: it.uploadUrl,
        file,
        offset,
        onProgress: (progress) => patch(key, { progress }),
        onOffset: (o) => patch(key, { offset: o }),
      })
      patch(key, { driveFileId: driveFile.id, progress: 1 })
    }
  }
  await finishClipUpload(get(key).clipId, get(key).driveFileId)
}

async function uploadItem(key) {
  let tries = 0
  let lastOffset = get(key).offset
  for (;;) {
    await untilReady()
    patch(key, { status: 'uploading', error: null })
    try {
      await attempt(key)
      files.delete(key)
      patch(key, { status: 'done', progress: 1, error: null })
      return
    } catch (err) {
      const it = get(key)
      if (err instanceof UploadError && err.sessionGone && it.clipId) {
        // Google dropped the session: start a fresh one from zero.
        failClipUpload(it.clipId)
        patch(key, { clipId: null, uploadUrl: null, offset: 0, progress: 0 })
      }
      if (get(key).offset > lastOffset) { tries = 0; lastOffset = get(key).offset }
      if (!isRetryable(err) || tries >= RETRY_DELAYS_S.length) {
        patch(key, { status: 'failed', error: err.message || 'Upload failed' })
        return
      }
      patch(key, { status: 'waiting', error: null })
      // Time spent without signal or with Arenix in the background doesn't count.
      await untilReady()
      await sleep(RETRY_DELAYS_S[tries] * 1000)
      tries += 1
    }
  }
}

async function run() {
  if (running) return
  running = true
  try {
    for (;;) {
      const next = items.find(it => it.status === 'queued')
      if (!next) break
      await uploadItem(next.key)
    }
  } finally {
    running = false
  }
}

/**
 * Called when Arenix is closing: marks the unfinished uploads as failed so
 * they don't show as "Uploading" on other phones. If the page comes back
 * instead, the upload carries on and 'finish' marks it ready as usual.
 */
export function abandonActive() {
  for (const it of items) if (isActive(it) && it.clipId) failClipUpload(it.clipId)
}
