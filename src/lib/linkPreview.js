/**
 * linkPreview — what WhatsApp, Instagram, iMessage & co. show for a league or
 * tournament link.
 *
 * Those apps read the page's HTML without running the app, so they'd only
 * see the generic Sandnet tags in index.html. middleware.js sends their
 * crawlers (and only them) to api/link-preview.js, which uses these helpers
 * to answer with the league's own name, place and picture (logo, else
 * banner, else Sandnet's).
 *
 * Only public leagues are described; anything else gets the Sandnet card.
 */
import { leagueMeta, tournamentMeta } from './seo.js'

export const SITE = 'https://sandnet.app'
export const DEFAULT_IMAGE = `${SITE}/og-image.png`
const DEFAULT_TITLE = 'Sandnet · Beach volleyball tournaments, scored live'
const DEFAULT_DESCRIPTION =
  'Run beach volleyball tournaments and leagues from your phone: team draw, groups and finals, live scoring, standings, stats and a league ranking. Free.'

// Link-preview fetchers, not search engines: Google and Bing run the app and
// read its own tags, so they keep getting the real page.
const PREVIEW_BOTS = /facebookexternalhit|facebot|meta-externalagent|whatsapp|twitterbot|slackbot|telegrambot|discordbot|linkedinbot|pinterest|redditbot|skypeuripreview|vkshare|embedly|iframely|snapchat|viber|line-poker|kakaotalk|mastodon|bluesky|cardyb/i

export function isPreviewBot(userAgent) {
  return typeof userAgent === 'string' && PREVIEW_BOTS.test(userAgent)
}

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
const PATH_RE = new RegExp(`^/league/(${UUID})(?:/tournament/(${UUID}))?/?$`, 'i')
// The older view link with the invite code: /league/view/<code>
const VIEW_RE = /^\/league\/view\/([A-Za-z0-9_-]{1,64})\/?$/
// The short league link that "Copy view link" shares: /l/<slug>
const SLUG_RE = /^\/l\/([A-Za-z0-9-]{1,64})\/?$/

/**
 * "/league/<id>", "/league/<id>/tournament/<tid>", "/league/view/<code>" or
 * "/l/<slug>" → { leagueId, tournamentId, inviteCode, slug } (the ones it
 * has, the rest null), else null.
 */
export function parsePreviewPath(path) {
  const p = typeof path === 'string' ? path : ''
  const none = { leagueId: null, tournamentId: null, inviteCode: null, slug: null }
  const short = SLUG_RE.exec(p)
  if (short) return { ...none, slug: short[1].toLowerCase() }
  const view = VIEW_RE.exec(p)
  if (view) return { ...none, inviteCode: view[1].toUpperCase() }
  const m = PATH_RE.exec(p)
  if (!m) return null
  return { ...none, leagueId: m[1].toLowerCase(), tournamentId: m[2] ? m[2].toLowerCase() : null }
}

/** Only https pictures are passed on; anything else falls back to Sandnet's. */
function httpsUrl(v) {
  if (typeof v !== 'string') return null
  try {
    const u = new URL(v)
    return u.protocol === 'https:' ? u.toString() : null
  } catch {
    return null
  }
}

/**
 * The preview for one page.
 *   league: { id, name, location, visibility, logo_url, banner_url,
 *             tournaments: [{ id, name, date, status }], players: [...] } | null
 *   tournamentId: the tournament's id, or null for the league page
 * → { title, description, url, image, wideImage }
 */
export function previewFor(league, tournamentId) {
  const fallback = { title: DEFAULT_TITLE, description: DEFAULT_DESCRIPTION, url: SITE + '/', image: DEFAULT_IMAGE, wideImage: true }
  if (!league || league.visibility !== 'public') return fallback

  const tournament = tournamentId ? (league.tournaments || []).find(t => t.id === tournamentId) : null
  if (tournamentId && !tournament) return fallback

  const meta = tournament ? tournamentMeta(league, tournament) : leagueMeta(league)
  if (!meta) return fallback

  // Logo first (Santi's pick): WhatsApp shows the picture as a small square
  // beside the text, where a logo reads well and a wide banner doesn't.
  const logo = httpsUrl(league.logo_url)
  const banner = httpsUrl(league.banner_url)
  return {
    title: meta.title,
    description: meta.description,
    url: SITE + meta.path,
    image: logo || banner || DEFAULT_IMAGE,
    wideImage: !logo,
  }
}

function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

/** A small HTML page with only the preview tags and a link to the page. */
export function previewHtml(p) {
  const title = esc(p.title)
  const description = esc(p.description)
  const url = esc(p.url)
  const image = esc(p.image)
  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    `<title>${title}</title>`,
    `<meta name="description" content="${description}">`,
    `<link rel="canonical" href="${url}">`,
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="Sandnet">',
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:image" content="${image}">`,
    p.image === DEFAULT_IMAGE ? '<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">' : null,
    `<meta property="og:image:alt" content="${title}">`,
    '<meta property="og:locale" content="en_AU">',
    `<meta name="twitter:card" content="${p.wideImage ? 'summary_large_image' : 'summary'}">`,
    `<meta name="twitter:title" content="${title}">`,
    `<meta name="twitter:description" content="${description}">`,
    `<meta name="twitter:image" content="${image}">`,
    '</head>',
    '<body>',
    `<h1>${title}</h1>`,
    `<p>${description}</p>`,
    `<p><a href="${url}">Open on Sandnet</a></p>`,
    '</body>',
    '</html>',
    '',
  ].filter(Boolean).join('\n')
}
