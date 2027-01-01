import { describe, it, expect } from 'vitest'
import { isPreviewBot, parsePreviewPath, previewFor, previewHtml, DEFAULT_IMAGE } from '../linkPreview'

const L = '167b6f0f-af08-4acd-97d5-625125b9ca3f'
const T = '0920a40b-9de0-4acb-903d-bcbbc7363951'

const league = (over = {}) => ({
  id: L, name: 'Good Vibes Only', location: 'Bondi Beach, NSW', visibility: 'public',
  logo_url: 'https://x.supabase.co/storage/v1/object/public/league-logos/a/logo.png',
  banner_url: null,
  tournaments: [{ id: T, name: 'Good Vibes #3', date: '2026-11-21', status: 'completed' }],
  players: [{ id: 'p1' }, { id: 'p2' }],
  ...over,
})

describe('isPreviewBot', () => {
  it('knows the link-preview fetchers', () => {
    expect(isPreviewBot('WhatsApp/2.23.20.0 A')).toBe(true)
    expect(isPreviewBot('facebookexternalhit/1.1 Facebot Twitterbot/1.0')).toBe(true) // iMessage
    expect(isPreviewBot('facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)')).toBe(true)
    expect(isPreviewBot('TelegramBot (like TwitterBot)')).toBe(true)
    expect(isPreviewBot('Slackbot-LinkExpanding 1.0')).toBe(true)
  })
  it('leaves people and search engines alone', () => {
    expect(isPreviewBot('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1')).toBe(false)
    expect(isPreviewBot('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')).toBe(false)
    expect(isPreviewBot('Mozilla/5.0 (compatible; bingbot/2.0)')).toBe(false)
    expect(isPreviewBot(null)).toBe(false)
  })
})

describe('parsePreviewPath', () => {
  it('reads league and tournament links', () => {
    expect(parsePreviewPath(`/league/${L}`)).toEqual({ leagueId: L, tournamentId: null, inviteCode: null, slug: null })
    expect(parsePreviewPath(`/league/${L}/`)).toEqual({ leagueId: L, tournamentId: null, inviteCode: null, slug: null })
    expect(parsePreviewPath(`/league/${L}/tournament/${T}`)).toEqual({ leagueId: L, tournamentId: T, inviteCode: null, slug: null })
  })
  it('reads the view link', () => {
    expect(parsePreviewPath('/league/view/a2c3f4e9')).toEqual({ leagueId: null, tournamentId: null, inviteCode: 'A2C3F4E9', slug: null })
    expect(parsePreviewPath('/league/view/A2C3F4E9/')).toEqual({ leagueId: null, tournamentId: null, inviteCode: 'A2C3F4E9', slug: null })
    expect(parsePreviewPath('/league/view/A2C3;drop')).toBe(null)
  })
  it('reads the short link', () => {
    expect(parsePreviewPath('/l/good-vibes-only')).toEqual({ leagueId: null, tournamentId: null, inviteCode: null, slug: 'good-vibes-only' })
    expect(parsePreviewPath('/l/Good-Vibes-Only/')).toEqual({ leagueId: null, tournamentId: null, inviteCode: null, slug: 'good-vibes-only' })
    expect(parsePreviewPath('/l/good vibes')).toBe(null)
    expect(parsePreviewPath('/l/a/b')).toBe(null)
  })
  it('ignores everything else', () => {
    expect(parsePreviewPath(`/league/${L}/tournament/new`)).toBe(null)
    expect(parsePreviewPath(`/league/${L}/me`)).toBe(null)
    expect(parsePreviewPath('/league/1; drop table')).toBe(null)
    expect(parsePreviewPath(undefined)).toBe(null)
  })
})

describe('previewFor', () => {
  it('describes a public league with its logo', () => {
    const p = previewFor(league(), null)
    expect(p.title).toBe('Good Vibes Only')
    expect(p.description).toContain('Bondi Beach, NSW')
    expect(p.url).toBe(`https://sandnet.app/league/${L}`)
    expect(p.image).toContain('logo.png')
    expect(p.wideImage).toBe(false)
  })
  it('prefers the logo, then the banner', () => {
    const both = previewFor(league({ banner_url: 'https://x.supabase.co/b.jpg' }), null)
    expect(both.image).toContain('logo.png')
    expect(both.wideImage).toBe(false)
    const bannerOnly = previewFor(league({ logo_url: null, banner_url: 'https://x.supabase.co/b.jpg' }), null)
    expect(bannerOnly.image).toBe('https://x.supabase.co/b.jpg')
    expect(bannerOnly.wideImage).toBe(true)
  })
  it('falls back to the Sandnet picture, and never uses a non-https one', () => {
    expect(previewFor(league({ logo_url: null }), null).image).toBe(DEFAULT_IMAGE)
    expect(previewFor(league({ logo_url: 'javascript:alert(1)' }), null).image).toBe(DEFAULT_IMAGE)
  })
  it('describes a tournament of the league', () => {
    const p = previewFor(league(), T)
    expect(p.title).toBe('Good Vibes #3 · Good Vibes Only')
    expect(p.url).toBe(`https://sandnet.app/league/${L}/tournament/${T}`)
  })
  it('gives the Sandnet card for private, missing or unknown pages', () => {
    const generic = previewFor(null, null)
    expect(generic.image).toBe(DEFAULT_IMAGE)
    expect(previewFor(league({ visibility: 'private' }), null)).toEqual(generic)
    expect(previewFor(league(), 'ffffffff-ffff-ffff-ffff-ffffffffffff')).toEqual(generic)
  })
})

describe('previewHtml', () => {
  it('escapes what people typed', () => {
    const html = previewHtml(previewFor(league({ name: 'A "<b>" & Co' }), null))
    expect(html).toContain('A &quot;&lt;b&gt;&quot; &amp; Co')
    expect(html).not.toContain('<b>')
    expect(html).toContain('property="og:image"')
    expect(html).toContain('twitter:card" content="summary"')
  })
})
