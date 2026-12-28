import { describe, it, expect } from 'vitest'
import { createElement as h } from 'react'
import { renderToString } from 'react-dom/server'
import * as E from './engine'
import * as G from './index.jsx'

const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + i)
const ctx = (isHost = false) => ({ isHost, timer: () => {} })
const game = (n = 2, board = 'cloud') => E.create(ids(n), { board }, ctx())
// a tile showing `up`, with `back` behind it
const tile = (up, back = up === 'rower' ? 'cook' : 'rower') => ({ t: E.TILES.findIndex(([a, b]) => a === up && b === back), up: 0 })
const hold = (st, up, back) => { st.hand = { ...tile(up, back), flipped: false }; st.phase = 'place' }
const put = (st, up, c) => { const p = st.turn; hold(st, up); E.handle(st, p, { a: 'place', c }, ctx()); return p }

describe('tiles and ships', () => {
  it('has 72 two-faced tiles, each crew on 16 of them, and 15 places on every ship', () => {
    expect(E.TILES).toHaveLength(72)
    for (const k of E.KEYS) expect(E.TILES.flat().filter((x) => x === k)).toHaveLength(16)
    expect(E.TILES.every(([a, b]) => a !== b)).toBe(true)
    for (const b of Object.values(E.BOARDS)) expect(b.cols.reduce((a, [, h]) => a + h, 0)).toBe(15)
  })
  it('flips once, and never tells what is on the back', () => {
    const st = game()
    hold(st, 'cook', 'firework')
    expect(E.pub(st).hand).toEqual({ face: 'cook', flipped: false })
    expect(JSON.stringify([E.pub(st).hand, E.priv(st, 'p0')])).not.toContain('firework')
    expect(E.handle(st, 'p1', { a: 'flip' }, ctx())).toBeTruthy()
    E.handle(st, 'p0', { a: 'flip' }, ctx())
    expect(E.pub(st).hand).toEqual({ face: 'firework', flipped: true })
    expect(E.handle(st, 'p0', { a: 'flip' }, ctx())).toBeTruthy()
  })
})

describe('crew', () => {
  it('cook counts the row, gaps and all', () => {
    const st = game()
    st.ships.p0[3] = [tile('lookout')] // level 2 on the cloud ship
    st.ships.p0[1] = [tile('rower'), tile('rower')]
    put(st, 'cook', 1) // third place of column 2, level 2
    expect(st.coins.p0).toBe(2 + 1) // two in the row, and filling column 2 takes the map which pays 1
    expect(st.map).toBe('p0')
  })
  it('mapmaker takes the map and the stargazer counts mapmakers', () => {
    const st = game()
    st.map = 'p1'
    put(st, 'mapper', 0)
    expect([st.map, st.coins.p0, st.turn]).toEqual(['p0', 1, 'p1'])
    st.turn = 'p0'
    put(st, 'stargazer', 2)
    expect(st.coins.p0).toBe(1 + 2 + 1)
  })
  it('fox pays one, then must flip a neighbour, whose new face acts', () => {
    const st = game()
    st.ships.p0[0] = [tile('rower', 'firework')]
    put(st, 'fox', 1)
    expect([st.phase, st.turn, st.coins.p0]).toEqual(['fox', 'p0', 1])
    expect(E.priv(st, 'p0').targets).toEqual([{ c: 0, i: 0 }])
    expect(E.handle(st, 'p0', { a: 'turn', c: 2, i: 0 }, ctx())).toBeTruthy()
    E.handle(st, 'p0', { a: 'turn', c: 0, i: 0 }, ctx())
    expect([E.pub(st).ships.p0[0], st.coins.p0, st.turn]).toEqual([['firework'], 6, 'p1'])
  })
  it('crane draws again in the same turn, and the map pays only once', () => {
    const st = game()
    st.map = 'p0'
    put(st, 'crane', 0)
    expect([st.turn, st.phase, !!st.hand, st.coins.p0]).toEqual(['p0', 'place', true, 0])
    put(st, 'rower', 2)
    expect([st.turn, st.coins.p0]).toEqual(['p1', 1])
  })
})

describe('boards', () => {
  it('whale pays more for being first', () => {
    const st = game(2, 'whale')
    st.ships.p0[0] = [tile('rower')]
    put(st, 'rower', 0)
    st.ships.p1[0] = [tile('rower')]
    put(st, 'rower', 0)
    expect([st.coins.p0, st.coins.p1, st.claimed[0]]).toEqual([1, 0, 'p0'])
  })
  it('isle charges to enter column 5 and counts full columns and kinds', () => {
    const st = game(2, 'isle')
    expect(E.legal(st, 'p0')).not.toContain(4)
    st.coins.p0 = 1
    st.ships.p0[0] = [tile('rower'), tile('rower')]
    put(st, 'rower', 0)
    expect(st.coins.p0).toBe(4)
    st.turn = 'p0'
    put(st, 'rower', 4)
    expect(st.coins.p0).toBe(3)
    st.turn = 'p0'
    st.ships.p0[1] = [tile('rower'), tile('rower'), tile('rower')]
    put(st, 'rower', 1)
    expect(st.coins.p0).toBe(3 + 2 * 3) // columns 1, 5 and 2 are full
  })
})

describe('the end', () => {
  it('finishes the round after four columns are full', () => {
    const st = game(3)
    const fill = (p, c) => { st.ships[p][c] = Array.from({ length: E.BOARDS.cloud.cols[c][1] }, () => tile('rower')) }
    st.turn = 'p1'
    ;[0, 1, 2].forEach((c) => fill('p1', c))
    st.ships.p1[3] = [tile('rower')]
    put(st, 'rower', 3)
    expect([st.final, st.phase, st.turn]).toEqual([true, 'place', 'p2'])
    put(st, 'rower', 0)
    expect(st.phase).toBe('over')
    expect(st.winner).toEqual(['p1'])
  })
  it('counts rowers, carpenters, lookouts and cranes, and sinks a ship with three fireworks', () => {
    const st = game(2)
    st.coins = { p0: 10, p1: 99 }
    st.ships.p0 = [[tile('rower'), tile('carpenter')], [tile('rower')], [tile('firework')], [tile('lookout')], [tile('crane')]]
    // the carpenter is on level 1: nothing but air shares its row, and no firework is in column 1
    expect(E.tally(st, 'p0')).toMatchObject({ coins: 10, rowers: 4, carpenter: 3, lookout: 4, crane: -1, total: 20, out: false })
    st.ships.p1 = [[tile('firework'), tile('firework')], [tile('firework')], [], [], []]
    expect(E.tally(st, 'p1').out).toBe(true)
    st.bag = []
    put(st, 'rower', 4)
    expect(st.winner).toEqual(['p0'])
    expect(E.pub(st).scores.p1).toBe(0)
  })
  it('gives a tie to the map holder, and shares it without one', () => {
    for (const [map, winner] of [['p1', ['p1']], [null, ['p0', 'p1']]]) {
      const st = game(2)
      st.bag = []
      st.coins = { p0: 4, p1: 7 }
      st.map = map
      hold(st, 'carpenter')
      E.handle(st, 'p0', { a: 'place', c: 0 }, ctx()) // 4 + 3 for the carpenter
      expect([st.phase, st.winner]).toEqual(['over', winner])
    }
  })
})

describe('computer players and screens', () => {
  const t = (zh) => zh, name = (p) => p
  const players = ids(5).map((p) => ({ id: p, name: 'N' + p, avatar: '🐇', connected: true }))
  it('finish games on every ship at every player count, and every screen renders on the way', () => {
    for (const board of Object.keys(E.BOARDS)) for (let n = 2; n <= 5; n++) {
      const st = game(n, board)
      const show = () => {
        const u = E.pub(st)
        renderToString(h(G.TV, { v: { players, mg: u }, t, name }))
        for (const p of [...ids(n), 'ghost']) renderToString(h(G.Phone, { pub: { players, mg: u }, me: { pid: p, mg: E.priv(st, p) }, send: () => {}, t }))
      }
      for (let step = 0; step < 400 && st.phase !== 'over'; step++) {
        if (step % 9 === 0) show()
        const move = E.botMove(st, st.turn)
        expect(E.handle(st, st.turn, move, ctx()), JSON.stringify(move)).toBeNull()
      }
      expect(st.phase, `${board} ${n}`).toBe('over')
      show()
    }
    renderToString(h(G.Rules, { big: true })); renderToString(h(G.Rules, {}))
    renderToString(h(G.Settings, { settings: {}, set: () => {} }))
  })
  it('plays itself out on the clock, and survives garbage', () => {
    const st = game(3)
    for (const junk of [null, 'x', {}, { a: 'place', c: 99 }, { a: 'turn' }, { a: 'nope' }]) E.handle(st, 'p0', junk, ctx())
    for (let i = 0; i < 300 && st.phase !== 'over'; i++) E.onTimer(st, 't', ctx())
    expect(st.phase).toBe('over')
  })
})
