/**
 * Pending league invite: an invite link someone opened before they were
 * signed in. ProtectedRoute saves its code when it sends them to log in;
 * after they log in, sign up (also after confirming the email) or reset
 * their password, PendingInviteRedirect takes them back to /join/<code>,
 * whichever way they came back. JoinLeague clears it once it shows.
 *
 * Kept on the phone (localStorage) for a few days, so a confirmation email
 * opened later in the same browser still lands on the invite.
 */
const KEY = 'sandnet.pendingInvite'
export const PENDING_INVITE_MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000

const CODE_RE = /^[A-Za-z0-9_-]{1,64}$/

function store(storage) {
  if (storage) return storage
  try { return typeof localStorage !== 'undefined' ? localStorage : null } catch { return null }
}

/** The invite screen for a code ("/join/AB12CD"), or null for an odd code. */
export function invitePath(code) {
  return CODE_RE.test(code || '') ? `/join/${encodeURIComponent(code)}` : null
}

/**
 * Where a league link (/league/view/<code>) goes once the league is known.
 * A private league is an invite for anyone outside it, so they go to the
 * invite screen: a guest logs in or signs up with next=/join/<code>, which
 * rides in the confirmation email's link and works in any browser (the
 * invite is also kept on the phone). A member, or a public league, goes
 * straight to the league.
 *   → { to, saveInvite }
 */
export function leagueLinkTarget({ code, leagueId, visibility, signedIn, isMember }) {
  const join = invitePath(code)
  if (visibility === 'public' || !join) return { to: `/league/${leagueId}`, saveInvite: false }
  if (!signedIn) return { to: `/login?next=${encodeURIComponent(join)}`, saveInvite: true }
  if (isMember) return { to: `/league/${leagueId}`, saveInvite: false }
  return { to: join, saveInvite: false }
}

/** The invite code in a path like /join/AB12CD, or null. */
export function inviteCodeFromPath(path) {
  const m = /^\/join\/([^/?#]+)/.exec(path || '')
  if (!m) return null
  let code
  try { code = decodeURIComponent(m[1]) } catch { return null }
  return CODE_RE.test(code) ? code : null
}

export function savePendingInvite(code, { storage, now = Date.now() } = {}) {
  const s = store(storage)
  if (!s || !CODE_RE.test(code || '')) return
  try { s.setItem(KEY, JSON.stringify({ code, savedAt: now })) } catch { /* storage full or blocked */ }
}

/** The saved code if it is still fresh, else null (a stale one is removed). */
export function getPendingInvite({ storage, now = Date.now() } = {}) {
  const s = store(storage)
  if (!s) return null
  let raw
  try { raw = s.getItem(KEY) } catch { return null }
  if (!raw) return null
  try {
    const { code, savedAt } = JSON.parse(raw)
    if (CODE_RE.test(code || '') && typeof savedAt === 'number' && now - savedAt <= PENDING_INVITE_MAX_AGE_MS && now >= savedAt) {
      return code
    }
  } catch { /* fall through */ }
  clearPendingInvite({ storage: s })
  return null
}

export function clearPendingInvite({ storage } = {}) {
  const s = store(storage)
  try { s?.removeItem(KEY) } catch { /* ignore */ }
}

/**
 * A safe place to go after logging in: only a path inside this app
 * ("/league/1", "/join/AB12"), never another site ("//evil.com",
 * "https://…", "/\\evil.com"). Anything else becomes "/".
 */
export function safeNextPath(next) {
  if (typeof next !== 'string' || !next.startsWith('/')) return '/'
  if (next.startsWith('//') || next.startsWith('/\\')) return '/'
  for (let i = 0; i < next.length; i++) if (next.charCodeAt(i) < 32) return '/'
  return next
}
