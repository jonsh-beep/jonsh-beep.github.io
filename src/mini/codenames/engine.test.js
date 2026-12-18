import { describe, it, expect } from 'vitest'
import * as E from './engine'
const ctx = { isHost: false }
const ids = ['a', 'b', 'c', 'd', 'e', 'f']
const idx = (st, color, n = 0) => st.colors.map((c, i) => (c === color ? i : -1)).filter((i) => i >= 0)[n]
describe('codenames', () => {
  it('board has 9/8/7/1 and only spymasters get the key', () => {
    const st = E.create(ids)
    const count = (c) => st.colors.filter((x) => x === c).length
    expect(count(st.first)).toBe(9); expect(count(E.other(st.first))).toBe(8); expect(count('neutral')).toBe(7); expect(count('assassin')).toBe(1)
    expect(new Set(st.words).size).toBe(25)
    ids.forEach((id) => { const p = E.priv(st, id); expect(!!p.colors).toBe(p.spy) })
    expect(E.pub(st).colors.every((c) => c === null)).toBe(true)
  })
  it('turn flow: clue, own cards keep turn, wrong card ends it', () => {
    const st = E.create(ids); const t = st.turn
    expect(E.handle(st, E.other(t) === 'red' ? st.spy.red : st.spy.blue, { a: 'clue', word: 'x', num: 2 }, ctx)).toBe('not your turn')
    expect(E.handle(st, st.spy[t], { a: 'clue', word: st.words[0], num: 1 }, ctx)).toMatch(/board/)
    expect(E.handle(st, st.spy[t], { a: 'clue', word: '提示', num: 2 }, ctx)).toBe(null)
    const op = st.teams[t].find((p) => p !== st.spy[t])
    E.handle(st, op, { a: 'pick', i: idx(st, t, 0) }, ctx)
    expect(st.turn).toBe(t)
    E.handle(st, op, { a: 'pick', i: idx(st, 'neutral') }, ctx)
    expect(st.turn).toBe(E.other(t)); expect(st.phase).toBe('clue')
  })
  it('assassin loses the game; clearing all cards wins', () => {
    const st = E.create(ids); const t = st.turn; const op = st.teams[t].find((p) => p !== st.spy[t])
    E.handle(st, st.spy[t], { a: 'clue', word: '提示', num: 9 }, ctx)
    E.handle(st, op, { a: 'pick', i: idx(st, 'assassin') }, ctx)
    expect(st.winner).toBe(E.other(t)); expect(E.pub(st).colors.every((c) => c)).toBe(true)
    const s2 = E.create(ids); const t2 = s2.turn; const op2 = s2.teams[t2].find((p) => p !== s2.spy[t2])
    for (let k = 0; k < 9; k++) { if (s2.phase === 'clue') E.handle(s2, s2.spy[t2], { a: 'clue', word: '提示' + k, num: 9 }, ctx); E.handle(s2, op2, { a: 'pick', i: s2.colors.findIndex((c, j) => c === t2 && !s2.revealed[j]) }, ctx) }
    expect(s2.winner).toBe(t2)
  })
  it('spymaster cannot pick; operatives can end turn', () => {
    const st = E.create(ids); const t = st.turn
    E.handle(st, st.spy[t], { a: 'clue', word: '提示', num: 1 }, ctx)
    expect(E.handle(st, st.spy[t], { a: 'pick', i: 0 }, ctx)).toBe('not allowed')
    E.handle(st, st.teams[t].find((p) => p !== st.spy[t]), { a: 'end' }, ctx)
    expect(st.turn).toBe(E.other(t))
  })
})
