/*
 * Loaded by the service worker (vite.config.js, workbox.importScripts).
 *
 * A phone that saved Sandnet before the short league links existed opens
 * /l/<name> with that old saved copy, which has no such page, so it shows a
 * blank screen. Opening the page also makes the phone fetch this newer
 * service worker, which takes over as soon as it is installed. When it does,
 * it asks every open short-link page whether it is a new copy of the app
 * (src/main.jsx answers). A page that doesn't answer is an old copy: it is
 * reloaded, so the new version opens the league with no tap from the user.
 *
 * Only /l/ pages are touched: reloading other pages could interrupt a
 * referee in the middle of a match.
 */
const SHORT_LINK = /^\/l\/[^/]+\/?$/

function answersAsNewCopy(client) {
  return new Promise((resolve) => {
    const channel = new MessageChannel()
    const timer = setTimeout(() => resolve(false), 1500)
    channel.port1.onmessage = () => { clearTimeout(timer); resolve(true) }
    try {
      client.postMessage({ type: 'sandnet:are-you-new' }, [channel.port2])
    } catch {
      clearTimeout(timer)
      resolve(false)
    }
  })
}

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await self.clients.claim()
    const pages = await self.clients.matchAll({ type: 'window' })
    await Promise.all(pages.map(async (client) => {
      let path
      try { path = new URL(client.url).pathname } catch { return }
      if (!SHORT_LINK.test(path)) return
      if (await answersAsNewCopy(client)) return
      try { await client.navigate(client.url) } catch { /* page closed */ }
    }))
  })())
})
