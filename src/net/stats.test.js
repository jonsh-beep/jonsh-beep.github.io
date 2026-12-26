import { describe, it, expect } from 'vitest'
import { countPlay, ranking } from './stats'

describe('play ranking', () => {
  it('ranks by people who played, then by rounds, and ignores computer-only rounds', () => {
    let s = {}
    s = countPlay(s, 'market', 2)
    s = countPlay(s, 'beacon', 5)
    s = countPlay(s, 'market', 2)
    s = countPlay(s, 'poker', 0)
    expect(ranking(s).map((r) => r.id)).toEqual(['beacon', 'market'])
    expect(s.market).toEqual({ n: 2, p: 4 })
    expect(s.poker).toBeUndefined()
  })
})
