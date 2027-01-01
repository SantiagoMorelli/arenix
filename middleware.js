/**
 * Vercel Routing Middleware, for "/" and league links.
 *
 * "/": new visitors (and search engines) get the landing page that explains
 * what Sandnet is: public/landing.html, plain HTML that crawlers can read
 * without running the app. Browsers that have opened the app before carry
 * the `sn_app` cookie (set in src/main.jsx) and get the app as always, with
 * its startup shortcut to their league or a live tournament.
 *
 * League, tournament, view and short (/l/<slug>) links: link-preview crawlers (WhatsApp, Instagram,
 * iMessage…) get api/link-preview, a small page with that league's name,
 * place and picture, so the shared link shows the league. Everyone else,
 * search engines included, gets the app as always.
 *
 * The installed app (Add to Home Screen) is served by its service worker and
 * never reaches this code, so it always opens the app.
 */
import { isPreviewBot, parsePreviewPath } from './src/lib/linkPreview.js'

export const config = {
  matcher: ['/', '/league/:path*', '/l/:path*'],
}

// Same as `rewrite()` from @vercel/functions, without the dependency: the
// browser stays on its URL, the response comes from `to`.
function rewrite(request, to) {
  return new Response(null, {
    headers: { 'x-middleware-rewrite': new URL(to, request.url).toString() },
  })
}

export default function middleware(request) {
  const url = new URL(request.url)

  if (url.pathname !== '/') {
    if (!isPreviewBot(request.headers.get('user-agent'))) return // the app
    if (!parsePreviewPath(url.pathname)) return
    return rewrite(request, `/api/link-preview?path=${encodeURIComponent(url.pathname)}`)
  }

  const cookies = request.headers.get('cookie') || ''
  if (/(?:^|;\s*)sn_app=1(?:;|$)/.test(cookies)) return // the app's index.html
  return rewrite(request, '/landing.html')
}
