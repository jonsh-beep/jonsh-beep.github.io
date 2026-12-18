import { describe, it, expect } from 'vitest'
import { WORD_PAIRS, CATEGORIES } from './undercoverWords'
describe('word bank', () => {
  it('has 300+ distinct pairs across 6 categories', () => {
    expect(WORD_PAIRS.length).toBeGreaterThanOrEqual(300)
    expect(CATEGORIES.length).toBe(6)
    expect(new Set(WORD_PAIRS.map((p) => p.id)).size).toBe(WORD_PAIRS.length)
    const keys = WORD_PAIRS.map((p) => [p.a, p.b].sort().join('|'))
    expect(new Set(keys).size).toBe(keys.length)
    WORD_PAIRS.forEach((p) => { expect(p.a).toBeTruthy(); expect(p.b).toBeTruthy(); expect(p.a).not.toBe(p.b) })
  })
})
