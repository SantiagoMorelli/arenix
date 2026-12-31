/* global process */
/**
 * GET /sitemap.xml (rewritten here in vercel.json)
 *
 * The list of pages search engines should crawl: the home page, the free
 * tournament maker, Explore, sign up, and every public league and its tournaments. Built from the
 * database on each request (cached for an hour), so a new league or
 * tournament shows up without a deploy.
 *
 * Reads with the public (anon) key, so row-level security applies and only
 * what a guest can already see is listed. If the database can't be reached,
 * the fixed pages are still returned.
 *
 * Vercel env vars: VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (the same
 * ones the app is built with).
 */
const SITE = 'https://sandnet.app'

const clean = (v) => (typeof v === 'string' ? v.trim().replace(/^(['"])(.*)\1$/, '$2') : v)

async function rest(base, key, path) {
  const res = await fetch(`${base}/rest/v1/${path}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  })
  if (!res.ok) throw new Error(`Supabase ${res.status}`)
  return res.json()
}

const day = (v) => (v ? String(v).slice(0, 10) : null)

function xmlEscape(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function urlEntry({ loc, lastmod, changefreq, priority }) {
  return [
    '  <url>',
    `    <loc>${xmlEscape(SITE + loc)}</loc>`,
    lastmod ? `    <lastmod>${lastmod}</lastmod>` : null,
    changefreq ? `    <changefreq>${changefreq}</changefreq>` : null,
    priority ? `    <priority>${priority}</priority>` : null,
    '  </url>',
  ].filter(Boolean).join('\n')
}

async function publicPages() {
  const base = clean(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL)
  const key = clean(process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY)
  if (!base || !key) return []

  const leagues = await rest(base, key, 'leagues?select=id,created_at&visibility=eq.public&order=created_at.asc')
  if (!leagues.length) return []
  const ids = leagues.map((l) => l.id).join(',')
  const tournaments = await rest(
    base, key,
    `tournaments?select=id,league_id,date,status,created_at&league_id=in.(${ids})&order=created_at.asc`,
  )

  const pages = []
  for (const l of leagues) {
    const own = tournaments.filter((t) => t.league_id === l.id)
    const latest = own.map((t) => day(t.date) || day(t.created_at)).filter(Boolean).sort().at(-1)
    pages.push({ loc: `/league/${l.id}`, lastmod: latest || day(l.created_at), changefreq: 'weekly', priority: '0.8' })
    for (const t of own) {
      pages.push({
        loc: `/league/${l.id}/tournament/${t.id}`,
        lastmod: day(t.date) || day(t.created_at),
        changefreq: t.status === 'completed' ? 'monthly' : 'daily',
        priority: '0.6',
      })
    }
  }
  return pages
}

export default async function handler(req, res) {
  const pages = [
    { loc: '/', changefreq: 'weekly', priority: '1.0' },
    { loc: '/volleyball-tournament-maker', lastmod: '2026-12-31', changefreq: 'monthly', priority: '0.9' },
    { loc: '/explore', changefreq: 'daily', priority: '0.9' },
    { loc: '/signup', changefreq: 'yearly', priority: '0.3' },
  ]
  try {
    pages.push(...(await publicPages()))
  } catch (err) {
    console.error('[sitemap]', err)
  }

  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...pages.map(urlEntry),
    '</urlset>',
    '',
  ].join('\n')

  res.setHeader('Content-Type', 'application/xml; charset=utf-8')
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400')
  res.status(200).send(body)
}
