import { describe, it, expect } from 'vitest'
import { FACTS } from '../../data/triviaFacts'
import { pickFacts } from './engine'

describe('trivia question bank', () => {
  it('has unique, well-formed questions', () => {
    expect(new Set(FACTS.map((f) => f[0])).size).toBe(FACTS.length)
    FACTS.forEach(([q, a, alts]) => { expect(q).toContain('____'); expect(a).toBeTruthy(); expect(Array.isArray(alts)).toBe(true) })
  })
  it('does not repeat until the whole bank is used', () => {
    const seen = new Set()
    for (let g = 0; g < Math.floor(FACTS.length / 8); g++) pickFacts(8).forEach((i) => { expect(seen.has(i)).toBe(false); seen.add(i) })
    expect(pickFacts(8).length).toBe(8)
  })
})
