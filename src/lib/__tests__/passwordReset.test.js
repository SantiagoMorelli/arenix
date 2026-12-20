import { describe, it, expect } from 'vitest'
import { resetRedirectUrl, recoveryLinkProblem, newPasswordProblem, friendlyResetError, MIN_PASSWORD_LENGTH } from '../passwordReset'

describe('resetRedirectUrl', () => {
  it('points at /reset-password on the same address', () => {
    expect(resetRedirectUrl('https://sandnet.app')).toBe('https://sandnet.app/reset-password')
    expect(resetRedirectUrl('https://sandnet.app/')).toBe('https://sandnet.app/reset-password')
  })
  it('carries where they were headed (an invite) as ?next=', () => {
    expect(resetRedirectUrl('https://sandnet.app', '/join/AB12')).toBe('https://sandnet.app/reset-password?next=%2Fjoin%2FAB12')
  })
  it('leaves next out when it is home or not a path', () => {
    expect(resetRedirectUrl('https://sandnet.app', '/')).toBe('https://sandnet.app/reset-password')
    expect(resetRedirectUrl('https://sandnet.app', undefined)).toBe('https://sandnet.app/reset-password')
    expect(resetRedirectUrl('https://sandnet.app', 'https://evil.com')).toBe('https://sandnet.app/reset-password')
  })
})

describe('recoveryLinkProblem', () => {
  it('is null for a good link', () => {
    expect(recoveryLinkProblem('#access_token=abc&type=recovery')).toBe(null)
    expect(recoveryLinkProblem('')).toBe(null)
  })
  it('spots an expired or used link', () => {
    expect(recoveryLinkProblem('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired')).toBe('expired')
  })
  it('flags other errors', () => {
    expect(recoveryLinkProblem('#error=server_error&error_description=boom')).toBe('error')
  })
})

describe('newPasswordProblem', () => {
  it('asks for the minimum length', () => {
    expect(newPasswordProblem('short', 'short')).toMatch(String(MIN_PASSWORD_LENGTH))
  })
  it('asks for both to match', () => {
    expect(newPasswordProblem('longenough1', 'longenough2')).toMatch(/match/)
  })
  it('is empty when fine', () => {
    expect(newPasswordProblem('longenough1', 'longenough1')).toBe('')
  })
})

describe('friendlyResetError', () => {
  it('words the common Supabase errors', () => {
    expect(friendlyResetError('email rate limit exceeded')).toMatch(/Wait a minute/)
    expect(friendlyResetError('For security purposes, you can only request this after 38 seconds.')).toMatch(/Wait a minute/)
    expect(friendlyResetError('New password should be different from the old password.')).toMatch(/different/)
    expect(friendlyResetError('Auth session missing!')).toMatch(/expired/)
  })
  it('keeps unknown messages', () => {
    expect(friendlyResetError('Something odd')).toBe('Something odd')
  })
})
