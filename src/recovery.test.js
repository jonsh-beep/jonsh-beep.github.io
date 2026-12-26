import { describe, it, expect } from 'vitest'
import { planRecovery, dropSavedGame, WINDOW_MS } from './recovery'

describe('crash recovery', () => {
  it('reloads, then goes back to the lobby, then stops', () => {
    const a = planRecovery([], 1000), b = planRecovery(a.times, 5000), c = planRecovery(b.times, 9000)
    expect([a.step, b.step, c.step]).toEqual(['reload', 'lobby', 'stop'])
  })
  it('starts over once a crash is old', () => {
    expect(planRecovery([1000], 1000 + WINDOW_MS).step).toBe('reload')
  })
  it('puts the game away but keeps the room and its players', () => {
    let kept = JSON.stringify({ room: 'ABCD', stage: 'game', game: 'market', mg: { order: [] }, uc: {}, tr: {}, order: ['p1'] })
    dropSavedGame({ getItem: () => kept, setItem: (k, v) => { kept = v } })
    expect(JSON.parse(kept)).toEqual({ room: 'ABCD', stage: 'lobby', game: 'market', mg: null, uc: null, tr: null, order: ['p1'] })
  })
})
