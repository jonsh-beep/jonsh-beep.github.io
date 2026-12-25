import { describe, it, expect } from 'vitest'
import { layout } from './index.jsx'

describe('叠房子 phone view', () => {
  it('shows the whole short house on its pedestal', () => {
    const l = layout(345, 540, 3)
    expect([l.start, l.base]).toEqual([1, l.ped])
  })
  it('keeps at least five floors of a tall house, leaving room for the swinging one', () => {
    const n = 30, l = layout(345, 540, n), shown = n - l.start
    expect(shown).toBeGreaterThanOrEqual(5)
    expect(shown * l.fh + l.fh).toBeLessThanOrEqual(540)
  })
})
