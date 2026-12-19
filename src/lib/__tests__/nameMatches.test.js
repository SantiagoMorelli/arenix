import { describe, it, expect } from 'vitest'
import { foldText, nameMatches } from '../utils'

describe('nameMatches', () => {
  it('ignores case and accents', () => {
    expect(nameMatches('José Pérez', 'jose')).toBe(true)
    expect(nameMatches('jose perez', 'PÉREZ')).toBe(true)
    expect(nameMatches('Mónica', 'moni')).toBe(true)
  })
  it('matches inside the name', () => {
    expect(nameMatches('Laura Gómez', 'gom')).toBe(true)
  })
  it('empty or blank query matches everyone', () => {
    expect(nameMatches('Ana', '')).toBe(true)
    expect(nameMatches('Ana', '   ')).toBe(true)
  })
  it('rejects names that do not contain the query', () => {
    expect(nameMatches('Ana', 'bea')).toBe(false)
  })
  it('handles missing names', () => {
    expect(nameMatches(null, 'a')).toBe(false)
    expect(foldText(undefined)).toBe('')
  })
})
