/**
 * usePageMeta — the page's title, description and share/search tags.
 *
 * index.html is the same file for every route, so each public screen sets
 * its own <title>, meta description, canonical URL and Open Graph tags here.
 * Google renders the app's JavaScript and reads these; link previews
 * (WhatsApp, iMessage) only see the defaults in index.html.
 *
 *   usePageMeta({
 *     title: 'Good Vibes #4',          // "Good Vibes #4 · Sandnet"
 *     description: 'Live scores…',
 *     path: '/league/abc',             // canonical, on SITE_URL
 *     noindex: false,                  // true → robots "noindex"
 *     jsonLd: { '@type': 'SportsEvent', … },
 *   })
 *
 * Pass `null` (or skip a field) while data is loading: nothing changes until
 * there is something to say. On unmount the defaults come back, so a page
 * without the hook never shows the previous page's title.
 */
import { useEffect } from 'react'

export const SITE_URL = 'https://sandnet.app'
const DEFAULT_TITLE = 'Sandnet · Beach volleyball tournaments, scored live'
const DEFAULT_DESCRIPTION =
  'Run beach volleyball tournaments and leagues from your phone: team draw, groups and finals, live scoring, standings, stats and a league ranking. Free.'

function setMeta(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`)
  if (content == null) {
    el?.remove()
    return
  }
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function setCanonical(href) {
  let el = document.head.querySelector('link[rel="canonical"]')
  if (!href) {
    el?.remove()
    return
  }
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', 'canonical')
    document.head.appendChild(el)
  }
  el.setAttribute('href', href)
}

function setJsonLd(data) {
  let el = document.getElementById('page-jsonld')
  if (!data) {
    el?.remove()
    return
  }
  if (!el) {
    el = document.createElement('script')
    el.type = 'application/ld+json'
    el.id = 'page-jsonld'
    document.head.appendChild(el)
  }
  el.textContent = JSON.stringify({ '@context': 'https://schema.org', ...data })
}

function apply({ title, description, path, noindex, jsonLd }) {
  const fullTitle = title ? `${title} · Sandnet` : DEFAULT_TITLE
  const desc = description || DEFAULT_DESCRIPTION
  const url = path ? `${SITE_URL}${path}` : null
  document.title = fullTitle
  setMeta('name', 'description', desc)
  setMeta('property', 'og:title', fullTitle)
  setMeta('property', 'og:description', desc)
  setMeta('property', 'og:url', url)
  setMeta('name', 'twitter:title', fullTitle)
  setMeta('name', 'twitter:description', desc)
  setMeta('name', 'robots', noindex ? 'noindex' : null)
  setCanonical(url)
  setJsonLd(jsonLd)
}

export function usePageMeta(meta) {
  // One string key, so a new object with the same content doesn't re-run.
  const key = meta ? JSON.stringify(meta) : null
  useEffect(() => {
    if (!key) return
    apply(JSON.parse(key))
    return () => apply({})
  }, [key])
}
