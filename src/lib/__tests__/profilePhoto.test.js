import { describe, it, expect } from 'vitest'
import { profilePhotoUrl } from '../profilePhoto'

describe('profilePhotoUrl', () => {
  it('keeps a saved storage URL', () => {
    const url = 'https://example.supabase.co/storage/v1/object/public/avatars/u1.jpg'
    expect(profilePhotoUrl(url)).toBe(url)
  })
  it('accepts http too and trims spaces', () => {
    expect(profilePhotoUrl('  http://a.b/c.png ')).toBe('http://a.b/c.png')
  })
  it('falls back to initials when there is no photo', () => {
    expect(profilePhotoUrl(null)).toBeNull()
    expect(profilePhotoUrl(undefined)).toBeNull()
    expect(profilePhotoUrl('')).toBeNull()
    expect(profilePhotoUrl('avatars/u1.jpg')).toBeNull()
    expect(profilePhotoUrl('blob:abc')).toBeNull()
  })
})
