/**
 * The profile photo to show for an account, or null when it has none.
 * Only full http(s) addresses count (that's what EditProfile saves after an
 * upload); anything else falls back to the initials circle.
 */
export function profilePhotoUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url.trim()) ? url.trim() : null
}
