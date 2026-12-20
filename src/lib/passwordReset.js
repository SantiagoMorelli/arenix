// Plain helpers for the forgot-password flow (ForgotPassword + ResetPassword
// pages). Kept free of React and Supabase so they can be tested.

export const MIN_PASSWORD_LENGTH = 8

/**
 * Where the reset email sends people back to, on the current address. Where
 * they were headed (an invite, "/join/AB12") rides along as ?next=, so the
 * link takes them there even when it opens in another browser.
 */
export function resetRedirectUrl(origin, next) {
  const base = `${String(origin || '').replace(/\/+$/, '')}/reset-password`
  return typeof next === 'string' && next.startsWith('/') && next !== '/'
    ? `${base}?next=${encodeURIComponent(next)}`
    : base
}

/**
 * Supabase puts a failed link's reason in the URL hash, e.g.
 * #error=access_denied&error_code=otp_expired&error_description=...
 * Returns 'expired' for a used or expired link, 'error' for anything else,
 * or null when the hash holds no error.
 */
export function recoveryLinkProblem(hash) {
  const params = new URLSearchParams(String(hash || '').replace(/^#/, ''))
  const code = params.get('error_code')
  const error = params.get('error')
  if (!code && !error) return null
  if (code === 'otp_expired' || /expired|invalid/i.test(params.get('error_description') || '')) return 'expired'
  return 'error'
}

/** Checks the new password and its repeat. Returns a message, or '' when fine. */
export function newPasswordProblem(password, repeat) {
  if (!password || password.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters.`
  if (password !== repeat) return "The two passwords don't match."
  return ''
}

/** Supabase errors from sending the email or saving the password, in plain words. */
export function friendlyResetError(message) {
  const m = String(message || '')
  if (/rate limit|too many|security purposes/i.test(m)) return 'Too many tries. Wait a minute and try again.'
  if (/different from the old password|same password/i.test(m)) return 'Pick a password different from your current one.'
  if (/weak|at least/i.test(m)) return `Use a stronger password, at least ${MIN_PASSWORD_LENGTH} characters.`
  if (/session|jwt|not authenticated/i.test(m)) return 'This link has expired. Ask for a new one.'
  return m || 'Something went wrong. Try again.'
}
