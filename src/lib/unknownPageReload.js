/**
 * When the app doesn't know a path, the copy in this browser is probably an
 * old one (the service worker served it) from before that page existed, like
 * the short league links /l/<name>. Reloading once loads the new version.
 * Remembered per path for this tab, so a page that really doesn't exist shows
 * "Page not found" instead of reloading forever.
 */
const KEY = 'sn_unknown_reload'

export function shouldReloadFor(path, storage) {
  try {
    const done = JSON.parse(storage.getItem(KEY) || '[]')
    if (Array.isArray(done) && done.includes(path)) return false
    storage.setItem(KEY, JSON.stringify([...(Array.isArray(done) ? done : []), path].slice(-20)))
    return true
  } catch {
    return false
  }
}
