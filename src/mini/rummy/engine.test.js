import { describe, it, expect } from 'vitest'
import { createElement as h } from 'react'
import { renderToString } from 'react-dom/server'
import * as E from './engine'
import * as G from './index.jsx'

const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + i)
const ctx = (isHost = false) => ({ isHost, timer: () => {} })
const R = 0, B = 1, Y = 2, K = 3
const T = (color, ...nums) => nums.map((n) => E.tileId(color, n))
const J = 104, J2 = 105
const rest = (used) => Array.from({ length: E.TILES }, (_, i) => i).filter((t) => !used.includes(t))
function setup(racks, table = [], melded = false) {
  const st = E.create(ids(racks.length), {}, ctx())
  st.turn = 'p0'; st.table = table
  racks.forEach((r, i) => { st.racks['p' + i] = r })
  st.pool = rest([...racks.flat(), ...table.flat()])
  st.melded.p0 = melded
  return st
}

describe('sets', () => {
  it('deals 14 of 106 tiles', () => {
    const st = E.create(ids(4), {}, ctx())
    expect(Object.values(st.racks).map((r) => r.length)).toEqual([14, 14, 14, 14])
    expect(new Set([...st.pool, ...Object.values(st.racks).flat()]).size).toBe(106)
  })
  it('reads runs and groups, with jokers', () => {
    expect(E.analyze(T(R, 3, 4, 5))).toMatchObject({ type: 'run', value: 12 })
    expect(E.analyze(T(R, 5, 3, 4)).tiles).toEqual(T(R, 3, 4, 5))
    expect(E.analyze([...T(R, 7), ...T(B, 7), ...T(K, 7)])).toMatchObject({ type: 'group', value: 21 })
    expect(E.analyze([...T(R, 7), ...T(B, 7), E.tileId(R, 7, 1)])).toBe(null) // same colour twice
    expect(E.analyze(T(R, 12, 13, 1))).toBe(null) // no wrapping
    expect(E.analyze(T(R, 3, 4))).toBe(null)
    expect(E.analyze([...T(R, 3, 5), J]).tiles).toEqual([...T(R, 3), J, ...T(R, 5)])
    expect(E.analyze([...T(R, 12, 13), J]).tiles).toEqual([J, ...T(R, 12, 13)])
    expect(E.analyze([...T(R, 10), J, J2])).toMatchObject({ value: 33 })
    expect(E.analyze([...T(R, 3), ...T(B, 4), J])).toBe(null)
    expect(E.analyze([...T(R, 9), ...T(B, 9), ...T(Y, 9), ...T(K, 9), J])).toBe(null) // no fifth colour
  })
})

describe('turns', () => {
  it('opening needs 30 points from your own tiles', () => {
    const low = T(R, 1, 2, 3), high = T(B, 9, 10, 11), table = [T(K, 4, 5, 6)]
    const st = setup([[...low, ...high, ...T(K, 7)], T(Y, 1)], table)
    expect(E.handle(st, 'p0', { a: 'play', table: [...table, low] }, ctx())).toMatch(/30/)
    expect(E.handle(st, 'p0', { a: 'play', table: [[...table[0], ...T(K, 7)], high] }, ctx())).toBeTruthy()
    expect(E.handle(st, 'p0', { a: 'play', table: [...table, high] }, ctx())).toBe(null)
    expect(st.melded.p0).toBe(true)
    expect(st.turn).toBe('p1')
    expect(st.racks.p0.length).toBe(4)
  })
  it('after opening the table can be rearranged, but must stay valid and complete', () => {
    const table = [T(R, 3, 4, 5, 6, 7)]
    const five = E.tileId(R, 5, 1)
    const st = setup([[five, ...T(B, 1)], T(Y, 1)], table, true)
    const split = [T(R, 3, 4, 5), [five, ...T(R, 6, 7)]]
    expect(E.handle(st, 'p0', { a: 'play', table: [T(R, 3, 4, 5)] }, ctx())).toBeTruthy() // dropped tiles
    expect(E.handle(st, 'p0', { a: 'play', table }, ctx())).toBeTruthy() // nothing played
    expect(E.handle(st, 'p0', { a: 'play', table: [...table, [five]] }, ctx())).toBeTruthy() // invalid set
    expect(E.handle(st, 'p0', { a: 'play', table: [...table, T(Y, 1, 2, 3)] }, ctx())).toBeTruthy() // not my tiles
    expect(E.handle(st, 'p0', { a: 'play', table: split }, ctx())).toBe(null)
    expect(st.table.length).toBe(2)
  })
  it('drawing takes a tile and passes the turn; the timer draws too', () => {
    const st = E.create(ids(3), {}, ctx())
    const first = st.turn
    expect(E.handle(st, st.order.find((p) => p !== first), { a: 'draw' }, ctx())).toBeTruthy()
    E.handle(st, first, { a: 'draw' }, ctx())
    expect(st.racks[first].length).toBe(15)
    const second = st.turn
    E.onTimer(st, 't', ctx())
    expect(st.racks[second].length).toBe(15)
    E.handle(st, 'p0', { a: 'next' }, ctx(true))
    expect(st.pool.length).toBe(106 - 42 - 3)
  })
  it('going out wins the sum of the leftovers', () => {
    const st = setup([T(R, 10, 11, 12), [...T(B, 5), J], T(Y, 2, 3)])
    expect(E.handle(st, 'p0', { a: 'play', table: [T(R, 10, 11, 12)] }, ctx())).toBe(null)
    expect(st.phase).toBe('over')
    expect(st.scores).toEqual({ p0: 40, p1: -35, p2: -5 })
    expect(E.pub(st).racks).toBeTruthy()
  })
  it('a blocked game goes to the lightest rack', () => {
    const st = setup([T(R, 13), T(B, 2)])
    st.pool = []
    E.handle(st, 'p0', { a: 'draw' }, ctx()); E.handle(st, 'p1', { a: 'draw' }, ctx())
    expect(st.result).toMatchObject({ winner: 'p1', blocked: true })
    expect(st.scores).toEqual({ p0: -11, p1: 11 })
  })
  it('keeps racks private and survives garbage', () => {
    const st = E.create(ids(3), {}, ctx())
    expect(E.pub(st).racks).toBe(null)
    expect(E.priv(st, 'ghost')).toBe(null)
    const bad = [null, undefined, 7, 'x', {}, { a: 'play' }, { a: 'play', table: 5 }, { a: 'play', table: [5] }, { a: 'play', table: [['a', 'b', 'c']] }, { a: 'play', table: [[1e12]] }, { a: 'play', table: [[-1, 0, 1]] }, { a: 'play', table: Array(10000).fill([0]) }, { a: 'play', table: [Array(1e5).fill(1)] }, { a: 'play', table: [[null]] }]
    for (const m of bad) for (const p of [...ids(3), 'ghost']) expect(() => E.handle(st, p, m, ctx())).not.toThrow()
    expect(st.turnNo).toBe(1)
  })
})

describe('computer players', () => {
  it('finish games at every player count without losing tiles', () => {
    let wentOut = 0
    for (const n of [2, 3, 4]) for (let g = 0; g < 8; g++) {
      const st = E.create(ids(n), {}, ctx())
      for (let i = 0; i <= E.CAP && st.phase !== 'over'; i++) {
        const m = E.botMove(st, st.turn)
        expect(E.handle(st, st.turn, { type: 'mg', ...m }, ctx())).toBe(null)
      }
      expect(st.phase).toBe('over')
      expect(new Set([...st.pool, ...st.table.flat(), ...Object.values(st.racks).flat()]).size).toBe(106)
      expect(Math.max(...Object.values(st.scores))).toBe(st.scores[st.result.winner])
      if (!st.result.blocked) wentOut++
    }
    expect(wentOut).toBeGreaterThan(18) // they rearrange the table, so most games end with an empty rack
  })
  const move = (rack, table) => {
    const st = setup([rack, T(B, 5), T(Y, 2)], table, true)
    expect(E.handle(st, 'p0', { type: 'mg', ...E.botMove(st, 'p0') }, ctx())).toBe(null)
    return st
  }
  it('cuts a run in two to fit a tile inside it', () => {
    const st = move(T(R, 6), [T(R, 3, 4, 5, 6, 7, 8, 9).map((x, i) => (i === 3 ? x + 52 : x))])
    expect([st.phase, st.result.winner, st.result.blocked, st.table.length]).toEqual(['over', 'p0', false, 2])
  })
  it('borrows a spare tile from the table to build a new set', () => {
    const st = move([...T(B, 6), ...T(Y, 6)], [T(R, 3, 4, 5, 6)])
    expect([st.phase, st.result.winner]).toEqual(['over', 'p0'])
    expect(st.table.map((s) => s.length).sort()).toEqual([3, 3])
  })
})

describe('screens', () => {
  const t = (zh) => zh, name = (p) => p
  it('render TV, phones and rules', () => {
    const players = ids(4).map((p) => ({ id: p, name: 'N' + p, avatar: '🐇', connected: true }))
    const st = setup([[...T(R, 10, 11, 12), J], T(B, 5), T(Y, 2), T(K, 9)], [T(K, 4, 5, 6)])
    const show = () => {
      const u = E.pub(st)
      expect(renderToString(h(G.TV, { v: { players, mg: u }, t, name })).length).toBeGreaterThan(200)
      for (const p of [...ids(4), 'ghost']) renderToString(h(G.Phone, { pub: { players, mg: u, hostId: 'p0' }, me: { pid: p, mg: E.priv(st, p) }, send: () => {}, t }))
    }
    show()
    st.melded.p0 = true; st.events.push({ seq: 99, k: 'open', pid: 'p0', n: 3 }); show()
    E.handle(st, 'p0', { a: 'play', table: [...st.table, [...T(R, 10, 11, 12), J]] }, ctx())
    expect(st.phase).toBe('over'); show()
    expect(renderToString(h(G.Rules, { big: true })).length).toBeGreaterThan(50)
    renderToString(h(G.Settings, { settings: {}, set: () => {} }))
  })
})
