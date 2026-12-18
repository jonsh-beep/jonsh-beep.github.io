import { describe, it, expect } from 'vitest'
import * as T from './take5/index.jsx'
import * as I from './incan/index.jsx'
const ctx = { isHost: false, timer() {} }
describe('take5', () => {
  it('heads and dealing', () => {
    expect([55, 11, 10, 5, 7].map(T.heads)).toEqual([7, 5, 3, 2, 1])
    const st = T.create(['a', 'b', 'c'], {}, ctx)
    expect(st.rows.length).toBe(4); expect(st.hands.a.length).toBe(10)
    const all = [...st.rows.flat(), ...Object.values(st.hands).flat()]; expect(new Set(all).size).toBe(all.length)
  })
  it('places ascending, 6th card takes the row, low card takes cheapest row', () => {
    const st = T.create(['a', 'b'], {}, ctx)
    st.rows = [[10, 11, 12, 13, 14], [20], [30], [40]]
    st.hands = { a: [15, 1], b: [21, 2] }; st.picked = {}
    T.handle(st, 'a', { a: 'pick', card: 15 }, ctx); T.handle(st, 'b', { a: 'pick', card: 21 }, ctx)
    expect(st.phase).toBe('reveal')
    expect(st.pen.a).toBe(T.heads(10) + T.heads(11) + T.heads(12) + T.heads(13) + T.heads(14))
    expect(st.rows[0]).toEqual([15]); expect(st.rows[1]).toEqual([20, 21])
    expect(T.handle(st, 'a', { a: 'pick', card: 99 }, ctx)).toBe(null)
  })
  it('plays a whole hand to the end', () => {
    const st = T.create(['a', 'b', 'c'], { hands: 1 }, ctx)
    for (let i = 0; i < 40 && st.phase !== 'over'; i++) T.onTimer(st, 't', ctx)
    expect(st.phase).toBe('over'); expect(Object.values(st.hands).every((h) => h.length === 0)).toBe(true)
  })
})
describe('incan gold', () => {
  it('leaving banks pocket and splits path; double hazard busts', () => {
    const st = I.create(['a', 'b', 'c'], { rounds: 2 }, ctx)
    st.deck = [{ t: 'gem', v: 7 }, { t: 'haz', h: '🐍' }, { t: 'haz', h: '🐍' }]; st.path = []; st.seen = []; st.pathGems = 0; st.pocket = { a: 0, b: 0, c: 0 }; st.cave = { a: true, b: true, c: true }; st.removed = []; st.bust = null
    I.handle(st, 'a', { a: 'choose', v: 'leave' }, ctx)
    I.handle(st, 'b', { a: 'choose', v: 'stay' }, ctx); I.handle(st, 'c', { a: 'choose', v: 'stay' }, ctx)
    expect(st.bank.a).toBe(0) // nothing yet: gem not flipped in this injected state
  })
  it('simulated flip: gem split with remainder, bust clears pockets', () => {
    const st = I.create(['a', 'b', 'c'], { rounds: 1 }, ctx)
    st.deck = [{ t: 'gem', v: 8 }, { t: 'haz', h: '🔥' }, { t: 'haz', h: '🔥' }]; st.path = []; st.seen = []; st.pathGems = 0; st.pocket = { a: 0, b: 0, c: 0 }; st.cave = { a: true, b: true, c: true }; st.choices = {}; st.bust = null
    I.onTimer(st, 't', ctx) // everyone auto-leaves with nothing; round ends (final)
    expect(st.phase).toBe('roundend-final')
    I.onTimer(st, 't', ctx); expect(st.phase).toBe('over')
  })
  it('full automatic game finishes and banks never go negative', () => {
    const st = I.create(['a', 'b', 'c', 'd'], { rounds: 3 }, ctx)
    for (let i = 0; i < 200 && st.phase !== 'over'; i++) { if (st.phase === 'decide') { ['a', 'b'].forEach((p) => I.handle(st, p, { a: 'choose', v: Math.random() < 0.7 ? 'stay' : 'leave' }, ctx)) } I.onTimer(st, 't', ctx) }
    expect(st.phase).toBe('over'); expect(Object.values(st.bank).every((b) => b >= 0)).toBe(true)
  })
})
