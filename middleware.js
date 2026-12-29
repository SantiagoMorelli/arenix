/**
 * Vercel Routing Middleware, only for "/".
 *
 * New visitors (and search engines) get the landing page that explains what
 * Sandnet is: public/landing.html, plain HTML that crawlers can read without
 * running the app. Browsers that have opened the app before carry the
 * `sn_app` cookie (set in src/main.jsx) and get the app as always, with its
 * startup shortcut to their league or a live tournament.
 *
 * The installed app (Add to Home Screen) is served by its service worker and
 * never reaches this code, so it always opens the app.
 */
export const config = {
  matcher: '/',
}

export default function middleware(request) {
  const cookies = request.headers.get('cookie') || ''
  if (/(?:^|;\s*)sn_app=1(?:;|$)/.test(cookies)) return // the app's index.html

  // Same as `rewrite()` from @vercel/functions, without the dependency: the
  // browser stays on "/", the response is landing.html.
  return new Response(null, {
    headers: { 'x-middleware-rewrite': new URL('/landing.html', request.url).toString() },
  })
}
