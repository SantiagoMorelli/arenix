/**
 * League image (logo): picked by an admin in league Settings, shown in the
 * league's circle wherever the league appears. The picture is cropped to a
 * centred square and shrunk to 256 px on the phone before upload, so it is
 * small to send and quick to show.
 *
 * Storage: bucket `league-logos`, one folder per league id. Each upload gets
 * a new file name, so phones never keep showing an old cached picture.
 */
import { supabase } from './supabase'

const BUCKET = 'league-logos'
const SIZE = 256

/** True when the database doesn't have the logo column or bucket yet. */
export function logoNotReady(error) {
  const text = `${error?.code || ''} ${error?.message || ''}`.toLowerCase()
  return /42703|pgrst204|logo_url|banner_url|banner_style|bucket not found/.test(text)
}

/** Centre-crops an image file to a square and returns it as a 256 px WebP (or JPEG) blob. */
export async function squareImage(file) {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = () => reject(new Error('That file is not an image we can read.'))
      i.src = url
    })
    const side = Math.min(img.naturalWidth, img.naturalHeight)
    const canvas = document.createElement('canvas')
    canvas.width = SIZE
    canvas.height = SIZE
    const ctx = canvas.getContext('2d')
    ctx.drawImage(
      img,
      (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side,
      0, 0, SIZE, SIZE,
    )
    const toBlob = type => new Promise(res => canvas.toBlob(res, type, 0.9))
    const webp = await toBlob('image/webp')
    if (webp && webp.type === 'image/webp') return { blob: webp, ext: 'webp', type: 'image/webp' }
    const jpeg = await toBlob('image/jpeg')
    if (!jpeg) throw new Error('Could not prepare the image.')
    return { blob: jpeg, ext: 'jpg', type: 'image/jpeg' }
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Path of a logo inside the bucket, from its public URL (null if not ours). */
function pathFromUrl(url) {
  const marker = `/object/public/${BUCKET}/`
  const at = url ? url.indexOf(marker) : -1
  if (at < 0) return null
  return decodeURIComponent(url.slice(at + marker.length).split('?')[0]) || null
}

/** Best effort: remove an old logo file. The league row is what the app shows. */
async function removeFile(url) {
  const path = pathFromUrl(url)
  if (path) await supabase.storage.from(BUCKET).remove([path])
}

/**
 * Uploads a new league image and saves it on the league. Returns the new
 * public URL. Throws on failure (check logoNotReady(err) for "not set up").
 */
export async function setLeagueLogo(leagueId, file, oldUrl) {
  const { blob, ext, type } = await squareImage(file)
  const path = `${leagueId}/logo-${Date.now()}.${ext}`
  const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: type, upsert: false })
  if (upErr) throw upErr
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
  const publicUrl = data.publicUrl
  const { error } = await supabase.from('leagues').update({ logo_url: publicUrl }).eq('id', leagueId)
  if (error) {
    await removeFile(publicUrl)
    throw error
  }
  if (oldUrl) await removeFile(oldUrl).catch(() => {})
  return publicUrl
}

/** Takes the image off the league (back to the coloured initial). */
export async function clearLeagueLogo(leagueId, oldUrl) {
  const { error } = await supabase.from('leagues').update({ logo_url: null }).eq('id', leagueId)
  if (error) throw error
  if (oldUrl) await removeFile(oldUrl).catch(() => {})
}

// ── Banner ───────────────────────────────────────────────────────────────────
// A wide picture shown across the top of the league screen. Kept in the same
// bucket and league folder as the logo (so the same admin rules apply), not
// cropped on the phone: only shrunk to at most 1600 px wide, since the screen
// crops it to fit phones and laptops differently.

const BANNER_MAX_W = 1600
const BANNER_MAX_H = 1200

/** Shrinks an image file to fit 1600 × 1200 and returns it as WebP (or JPEG). */
async function bannerImage(file) {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = () => reject(new Error('That file is not an image we can read.'))
      i.src = url
    })
    const scale = Math.min(1, BANNER_MAX_W / img.naturalWidth, BANNER_MAX_H / img.naturalHeight)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
    const toBlob = type => new Promise(res => canvas.toBlob(res, type, 0.85))
    const webp = await toBlob('image/webp')
    if (webp && webp.type === 'image/webp') return { blob: webp, ext: 'webp', type: 'image/webp' }
    const jpeg = await toBlob('image/jpeg')
    if (!jpeg) throw new Error('Could not prepare the image.')
    return { blob: jpeg, ext: 'jpg', type: 'image/jpeg' }
  } finally {
    URL.revokeObjectURL(url)
  }
}

/**
 * Uploads a new league banner and saves it on the league. Returns the new
 * public URL. Throws on failure (check logoNotReady(err) for "not set up").
 */
export async function setLeagueBanner(leagueId, file, oldUrl) {
  const { blob, ext, type } = await bannerImage(file)
  const path = `${leagueId}/banner-${Date.now()}.${ext}`
  const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: type, upsert: false })
  if (upErr) throw upErr
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
  const publicUrl = data.publicUrl
  const { error } = await supabase.from('leagues').update({ banner_url: publicUrl }).eq('id', leagueId)
  if (error) {
    await removeFile(publicUrl)
    throw error
  }
  if (oldUrl) await removeFile(oldUrl).catch(() => {})
  return publicUrl
}

/** Takes the banner off the league (back to the plain header). */
export async function clearLeagueBanner(leagueId, oldUrl) {
  const { error } = await supabase.from('leagues').update({ banner_url: null }).eq('id', leagueId)
  if (error) throw error
  if (oldUrl) await removeFile(oldUrl).catch(() => {})
}

/** Banner styles when scrolling: 'pinned' keeps logo + name under the back
 * button; 'compact' lets them go too and shows the name next to the back arrow. */
export const BANNER_STYLES = ['pinned', 'compact']

/** Saves how the league header behaves with a banner when you scroll. */
export async function setLeagueBannerStyle(leagueId, style) {
  if (!BANNER_STYLES.includes(style)) throw new Error('Unknown banner style')
  const { error } = await supabase.from('leagues').update({ banner_style: style }).eq('id', leagueId)
  if (error) throw error
}
