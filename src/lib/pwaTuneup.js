// Small things that make the installed app behave better. Imported once from
// main.jsx for its side effects.

const RELOAD_KEY = 'arenix-chunk-reload'
const THEME = { light: '#F5F6F8', dark: '#0F1923' }

// 1. After a deploy, a phone still running the old version can ask for a
// screen file that no longer exists. Reload once to get the new version
// instead of showing an error. Live match state is already kept on the phone.
window.addEventListener('vite:preloadError', (event) => {
  let last = 0
  try { last = Number(sessionStorage.getItem(RELOAD_KEY)) || 0 } catch { /* private mode */ }
  if (Date.now() - last < 10000) return // already reloaded just now: let it fail
  try { sessionStorage.setItem(RELOAD_KEY, String(Date.now())) } catch { /* ignore */ }
  event.preventDefault()
  window.location.reload()
})

// 2. Ask the browser not to clear the offline copy and the referee's point
// backup when the phone runs low on space. Only for the installed app, where
// it is granted silently (Firefox would otherwise show a prompt in a tab).
const installed =
  window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
if (installed) navigator.storage?.persist?.().catch(() => {})

// 3. Keep the status bar colour in step with the light/dark toggle.
const meta = document.querySelector('meta[name="theme-color"]')
if (meta) {
  const sync = () => {
    const color = document.documentElement.classList.contains('dark') ? THEME.dark : THEME.light
    if (meta.getAttribute('content') !== color) meta.setAttribute('content', color)
  }
  sync()
  new MutationObserver(sync).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  })
}

// 4. The service worker asks open short-link pages whether they run a new
// copy of the app, and reloads the ones that don't answer: an old saved copy
// has no /l/ page and shows a blank screen (public/sw-old-copy-reload.js).
navigator.serviceWorker?.addEventListener('message', (event) => {
  if (event.data?.type === 'sandnet:are-you-new') event.ports?.[0]?.postMessage('yes')
})
