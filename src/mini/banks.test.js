// The question banks stay large, without doubles, and are used up before anything repeats.
import { describe, it, expect } from 'vitest'
import { fresh } from './fresh'
import { FACTS } from '../data/triviaFacts'
import { QS as LIKELY, create as likely } from './likely/index.jsx'
import { PROMPTS as QUIPS, create as quips } from './quiplash/index.jsx'
import { QS as NUMBERS, create as wits } from './wits/index.jsx'
import { SPECTRA, create as spectra } from './wavelength/engine'
import { create as justone } from './justone/index.jsx'
import { create as trivia } from './trivia/engine'

const ctx = { isHost: false, timer() {} }
const ids = (n) => Array.from({ length: n }, (_, i) => `p${i}`)

describe('question banks', () => {
  it('are large and hold no question twice', () => {
    for (const [bank, keys, least] of [['trivia', FACTS.map((f) => f[0]), 200], ['quips', QUIPS, 150], ['likely', LIKELY, 140], ['numbers', NUMBERS.map((q) => q[0]), 90], ['spectra', SPECTRA.map((s) => [...s].sort().join('|')), 90]]) {
      expect(keys.filter((k, i) => keys.indexOf(k) !== i), bank).toEqual([])
      expect(keys.length, bank).toBeGreaterThanOrEqual(least)
    }
  })
  it('come round only after everything else has been asked', () => {
    const bank = ['a', 'b', 'c', 'd', 'e']
    const first = fresh('test-bank', bank, 2), second = fresh('test-bank', bank, 2)
    expect(new Set([...first, ...second]).size).toBe(4)
    const third = fresh('test-bank', bank, 2) // one left, then it starts over
    expect(new Set([...first, ...second, third[0]]).size).toBe(5)
    expect(third[1]).not.toBe(third[0])
  })
  it('give two games in a row different questions, and enough rounds', () => {
    const two = (make, of) => { const x = of(make()), y = of(make()); expect(x.filter((q) => y.includes(q))).toEqual([]); return x.length }
    expect(two(() => likely(ids(4), {}, ctx), (s) => s.qs)).toBe(12)
    expect(two(() => wits(ids(4), {}, ctx), (s) => s.qs)).toBe(8)
    expect(two(() => trivia(ids(4), {}, ctx), (s) => s.facts)).toBe(8)
    expect(two(() => quips(ids(10), { rounds: 5 }, ctx), (s) => s.prompts)).toBe(50)
    for (const n of [2, 3, 4, 8, 10]) {
      expect(spectra(ids(n), {}, ctx).rounds).toBeGreaterThanOrEqual(8)
      expect(justone(ids(n), {}, ctx).rounds).toBeGreaterThanOrEqual(8)
    }
  })
})
