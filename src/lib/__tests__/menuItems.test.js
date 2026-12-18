import { describe, it, expect } from 'vitest'
import { visibleMenuItems } from '../menuItems'

describe('visibleMenuItems', () => {
  it('drops hidden items and keeps dividers', () => {
    const out = visibleMenuItems([{ label: 'A' }, { label: 'B', hidden: true }, '-', { label: 'C' }, null])
    expect(out.map(it => (it === '-' ? '-' : it.label))).toEqual(['A', '-', 'C'])
  })

  it('keeps only the visible children of a group', () => {
    const out = visibleMenuItems([{
      label: 'Download',
      children: [{ label: 'Elo audit', hidden: true }, { label: 'Story export' }],
    }])
    expect(out).toHaveLength(1)
    expect(out[0].children.map(c => c.label)).toEqual(['Story export'])
  })

  it('removes a group when none of its children is visible', () => {
    const out = visibleMenuItems([
      { label: 'Tie-break rule' },
      { label: 'Download', children: [{ label: 'Elo audit', hidden: true }, { label: 'Story export', hidden: true }] },
    ])
    expect(out.map(it => it.label)).toEqual(['Tie-break rule'])
  })

  it('removes a hidden group even with visible children', () => {
    const out = visibleMenuItems([{ label: 'Download', hidden: true, children: [{ label: 'Story export' }] }])
    expect(out).toEqual([])
  })
})
