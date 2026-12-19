import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { loopDelay, SUNSET_MS, SPIN_MS } from '../splashTiming'

describe('loopDelay', () => {
  it('starts at the beginning of the loop when the page just opened', () => {
    expect(loopDelay(0, SUNSET_MS)).toBe('-0ms')
  })

  it('keeps the phase of the page clock', () => {
    expect(loopDelay(400, SUNSET_MS)).toBe('-400ms')
    expect(loopDelay(SUNSET_MS * 3 + 250, SUNSET_MS)).toBe('-250ms')
    expect(loopDelay(SPIN_MS + 100.4, SPIN_MS)).toBe('-100ms')
  })

  it('treats a missing or negative clock as zero', () => {
    expect(loopDelay(undefined, SUNSET_MS)).toBe('-0ms')
    expect(loopDelay(-50, SUNSET_MS)).toBe('-0ms')
  })
})

describe('splash markup', () => {
  const html = readFileSync(new URL('../../../index.html', import.meta.url), 'utf8')
  const jsx = readFileSync(new URL('../../components/SplashScreen.jsx', import.meta.url), 'utf8')

  it('uses the same sunset parts in index.html and SplashScreen', () => {
    for (const part of ['splash__glow', 'splash__sky', 'splash__ball', 'splash__net', 'splash__glint--3', 'SANDNET']) {
      expect(html).toContain(part)
      expect(jsx).toContain(part)
    }
  })

  it('matches the animation lengths in index.html', () => {
    expect(html).toContain(`sp-rise ${SUNSET_MS / 1000}s`)
    expect(html).toContain(`sp-spin ${SPIN_MS / 1000}s`)
  })
})
