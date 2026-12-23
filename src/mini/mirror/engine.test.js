import { describe, it, expect } from 'vitest'
import { LEVELS, W, H, loadLevel, trace, solve } from './engine'

describe('mirror maze levels', () => {
  LEVELS.forEach((L, i) => {
    it(`level ${i + 1} is well formed and not pre-solved`, () => {
      expect(L.map.length).toBe(H)
      L.map.forEach((r) => expect(r.length).toBe(W))
      expect(L.spawn.length).toBe(4)
      L.spawn.forEach(([x, y]) => expect(L.map[y][x]).toBe('.'))
      expect(trace(loadLevel(i, 2)).hit).toBe(false)
    })
    it(`level ${i + 1} can be solved by two players`, () => { expect(solve(i, 2)).toBeGreaterThan(0) })
  })
  it('levels after the tutorial need two players', () => { for (let i = 1; i < LEVELS.length; i++) expect(solve(i, 1), `level ${i + 1}`).toBe(-1) })
})
