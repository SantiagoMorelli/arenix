// A random id for this phone/browser, kept in localStorage. It tells two
// phones of the same account apart when a match moves from one to the other
// ("Resume here"), so the phone that gave the match up stops scoring.

const KEY = 'arenix_device_id'

export function getDeviceId() {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved) return saved
    const bytes = new Uint8Array(12)
    crypto.getRandomValues(bytes)
    const id = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
    localStorage.setItem(KEY, id)
    return id
  } catch {
    return null
  }
}
