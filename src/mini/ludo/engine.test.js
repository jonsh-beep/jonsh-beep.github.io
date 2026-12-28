import { describe, it, expect } from 'vitest'
import { createElement as h } from 'react'
import { renderToString } from 'react-dom/server'
import * as E from './engine'
import * as G from './index.jsx'
import { spotOf, parkOf } from './Board'

const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + i)
const ctx = (isHost = false) => ({ isHost, timer: () => {} })
const game = (n = 2, settings = {}) => { const st = E.create(ids(n), settings, ctx()); st.turn = 'p0'; return st }
// roll a given value and move token i
const step = (st, d, i) => { E.applyRoll(st, d, ctx()); return i === undefined ? null : E.handle(st, st.turn, { a: 'move', i }, ctx()) }

describe('flying chess rules', () => {
  it('takes off on 5 or 6, or only 6', () => {
    const st = game()
    E.applyRoll(st, 4, ctx())
    expect(st.phase).toBe('wait')
    E.onTimer(st, 't', ctx())
    expect(st.turn).toBe('p1')
    step(st, 5, 0)
    expect(st.tokens.p1[0]).toBe(0)
    expect(st.turn).toBe('p0')
    const strict = game(2, { takeoff: '6' })
    E.applyRoll(strict, 5, ctx())
    expect(strict.note).toBe('none')
  })
  it('a six rolls again', () => {
    const st = game()
    step(st, 6, 0)
    expect(st.turn).toBe('p0')
    expect(st.phase).toBe('roll')
  })
  it('hops on its own colour', () => {
    const st = game()
    st.tokens.p0[0] = 0
    step(st, 2, 0)
    expect(st.tokens.p0[0]).toBe(6)
    expect(st.last.path).toEqual([1, 2, 6])
  })
  it('flies the shortcut, directly or after a hop', () => {
    const st = game()
    expect(E.plan({ ...st, tokens: { ...st.tokens, p0: [15, -1, -1, -1] } }, 'p0', 0, 3).to).toBe(34) // 18 → fly 30 → hop 34
    expect(E.plan({ ...st, tokens: { ...st.tokens, p0: [11, -1, -1, -1] } }, 'p0', 0, 3).to).toBe(30) // 14 → hop 18 → fly 30
    expect(E.plan({ ...st, tokens: { ...st.tokens, p0: [45, -1, -1, -1] } }, 'p0', 0, 1).to).toBe(50) // last hop stops at the turn-in
    expect(E.plan({ ...st, tokens: { ...st.tokens, p0: [49, -1, -1, -1] } }, 'p0', 0, 1).to).toBe(50)
  })
  it('knocks opponents back, also at the hop destination', () => {
    const st = game()
    const at = (p) => (E.loopAt(0, p) - 13 * st.color.p1 + 52) % 52 // p1's progress on p0's square p
    st.tokens.p0[0] = 0
    st.tokens.p1[1] = at(2)
    st.tokens.p1[2] = at(6)
    step(st, 2, 0)
    expect(st.tokens.p1).toEqual([-1, -1, -1, -1])
    expect(st.last.knocked.length).toBe(2)
  })
  it('does not knock tokens on the take-off spot or in the home lane', () => {
    const st = game()
    st.tokens.p0[0] = 30; st.tokens.p1 = [0, 53, -1, -1]
    step(st, 3, 0)
    expect(st.tokens.p1).toEqual([0, 53, -1, -1])
  })
  it('needs an exact count for home and bounces otherwise', () => {
    const st = game()
    st.tokens.p0[0] = 54
    step(st, 4, 0)
    expect(st.tokens.p0[0]).toBe(54)
    st.turn = 'p0'
    step(st, 2, 0)
    expect(st.tokens.p0[0]).toBe(56)
    expect(E.pub(st).scores.p0).toBe(1)
    expect(st.phase).not.toBe('over')
    st.turn = 'p0'; st.tokens.p0[1] = 53
    step(st, 3, 1)
    expect(st.phase).toBe('over')
    expect(st.winner).toBe('p0')
  })
  it('three sixes send the moved tokens back', () => {
    const st = game()
    st.tokens.p0[3] = 20
    step(st, 6, 0)
    step(st, 6, 3)
    expect(st.tokens.p0).toEqual([0, -1, -1, 30]) // 26 is its own colour: hop to 30
    step(st, 6)
    expect(st.tokens.p0).toEqual([-1, -1, -1, -1])
    expect(st.note).toBe('triple')
    E.onTimer(st, 't', ctx())
    expect(st.turn).toBe('p1')
    expect(st.streak).toBe(0)
  })
  it('keeps every board position on the board', () => {
    for (let c = 0; c < 4; c++) for (let p = -1; p <= 56; p++) for (let i = 0; i < 4; i++) for (const v of spotOf(c, p, i)) { expect(v).toBeGreaterThan(0); expect(v).toBeLessThan(600) }
  })
  it('seats two players opposite each other', () => {
    expect(Object.values(game(2).color)).toEqual([0, 2])
    expect(Object.values(game(4).color)).toEqual([0, 1, 2, 3])
  })
  it('never throws on garbage', () => {
    const st = game(3)
    const junk = [null, undefined, 7, 'x', {}, { a: 'move' }, { a: 'move', i: 1e12 }, { a: 'move', i: '0' }, { a: 'move', i: -1 }, { a: 'move', i: {} }, { a: '__proto__' }, { a: ['roll'] }, { a: 'next' }]
    for (const m of junk) for (const pid of ['p0', 'p1', 'ghost', '__proto__']) expect(() => E.handle(st, pid, m, ctx())).not.toThrow()
    expect(st.phase).toBe('roll')
    expect(E.handle(st, 'p1', { a: 'roll' }, ctx())).toMatch(/turn/)
    expect(E.priv(st, 'ghost')).toBe(null)
  })
  it('bots finish complete games at every player count and setting', () => {
    for (let n = 2; n <= 4; n++) for (const settings of [{ goal: 2 }, { goal: 4 }, { goal: 4, takeoff: '6' }]) {
      for (let g = 0; g < 5; g++) {
        const st = E.create(ids(n), settings, ctx())
        let steps = 0
        for (; steps < 20000 && st.phase !== 'over'; steps++) {
          let acted = false
          for (const p of st.order) { const m = E.botMove(st, p); if (m) { expect(E.handle(st, p, m, ctx())).toBe(null); acted = true; break } }
          if (!acted) E.onTimer(st, 't', ctx())
        }
        expect(st.phase).toBe('over')
        expect(E.pub(st).scores[st.winner]).toBe(st.rules.goal)
        for (const p of st.order) if (p !== st.winner) expect(E.pub(st).scores[p]).toBeLessThan(st.rules.goal)
      }
    }
  }, 30000)
  it('timers alone finish a game', () => {
    const st = E.create(ids(4), {}, ctx())
    for (let i = 0; i < 20000 && st.phase !== 'over'; i++) E.onTimer(st, 't', ctx())
    expect(st.phase).toBe('over')
  })
})

describe('flying chess screens', () => {
  const t = (zh) => zh
  it('renders TV and phones in every phase', () => {
    const st = G.create(ids(4), { ...G.defaults }, ctx())
    const players = st.order.map((p) => ({ id: p, name: 'N' + p, avatar: '🧣' }))
    const render = () => {
      const mg = G.pub(st)
      expect(renderToString(h(G.TV, { v: { players, mg }, t, name: (p) => 'N' + p }))).toContain('<svg')
      for (const pid of [...st.order, 'ghost']) {
        expect(renderToString(h(G.Phone, { pub: { players, mg, hostId: st.order[0] }, me: { pid, mg: G.priv(st, pid) }, send: () => {}, t }))).not.toContain('>🧣<')
      }
    }
    render() // roll
    st.tokens[st.turn][0] = 15
    E.applyRoll(st, 3, ctx()); render() // move, with previews
    G.handle(st, st.turn, { a: 'move', i: 0 }, ctx()); render() // after a move
    E.applyRoll(st, 2, ctx()); render() // wait
    st.note = 'triple'; render()
    st.phase = 'over'; st.winner = st.order[1]; st.deadline = null; render()
    renderToString(h(G.Rules, { big: true }))
    renderToString(h(G.Settings, { settings: {}, set: () => {} }))
  })
})

describe('flying chess at big tables', () => {
  const at = (st, q, colorSquare, color) => (colorSquare + 13 * (color - st.color[q]) + 52) % 52 // q's progress on that square
  const finish = (st) => {
    for (let i = 0; i < 40000 && st.phase !== 'over'; i++) {
      const m = E.botMove(st, st.turn)
      if (m) expect(E.handle(st, st.turn, m, ctx())).toBe(null)
      else E.onTimer(st, 't', ctx())
    }
    return st
  }
  it('takes up to 10 players and keeps 2-4 as they were', () => {
    expect(E.create(ids(11), {}, ctx()).error).toBeTruthy()
    for (let n = 2; n <= 4; n++) for (const goal of [2, 4]) {
      const st = E.create(ids(n), { goal }, ctx())
      expect(st.rules.goal).toBe(goal)
      expect(st.order.every((p) => st.tokens[p].length === 4)).toBe(true)
    }
  })
  for (const [n, planes, short] of [[5, 3, 2], [10, 2, 1]]) {
    it(`shares the four corners between ${n} players with ${planes} planes each`, () => {
      const st = E.create(ids(n), {}, ctx())
      expect(st.order.map((p) => st.color[p])).toEqual(st.order.map((_, i) => i % 4))
      expect(st.order.every((p) => st.tokens[p].length === planes)).toBe(true)
      expect(st.rules.goal).toBe(short)
      expect(E.create(ids(n), { goal: 4 }, ctx()).rules.goal).toBe(planes)
    })
    it(`finishes whole games with ${n} players`, () => {
      for (const goal of [2, 4]) for (let g = 0; g < 5; g++) {
        const st = finish(E.create(ids(n), { goal }, ctx()))
        expect(st.phase).toBe('over')
        expect(E.pub(st).scores[st.winner]).toBe(st.rules.goal)
      }
    })
    it(`only offers the planes that exist with ${n} players`, () => {
      const st = game(n)
      E.applyRoll(st, 6, ctx())
      expect(st.movable).toEqual(Array.from({ length: planes }, (_, i) => i))
      expect(E.handle(st, 'p0', { a: 'move', i: planes }, ctx())).toBeTruthy()
    })
  }
  it('knocks a rival of the same colour, but never your own planes', () => {
    const st = game(5)
    expect(st.color.p4).toBe(st.color.p0)
    st.tokens.p0 = [1, 3, -1]
    st.tokens.p4 = [at(st, 'p4', 3, 0), -1, -1]
    step(st, 2, 0)
    expect(st.tokens.p0).toEqual([3, 3, -1])
    expect(st.tokens.p4).toEqual([-1, -1, -1])
  })
  it('leaves a same-colour rival alone on the take-off spot and in the home lane', () => {
    const st = game(5)
    st.tokens.p0 = [48, -1, -1]; st.tokens.p4 = [0, 52, -1]
    step(st, 4, 0)
    expect(st.tokens.p4).toEqual([0, 52, -1])
  })
})

describe('flying chess big-table screens', () => {
  const t = (zh) => zh
  for (const n of [5, 10]) it(`renders TV and phones for ${n}`, () => {
    const st = G.create(ids(n), { ...G.defaults }, ctx())
    const players = st.order.map((p) => ({ id: p, name: 'N' + p, avatar: '🧣' }))
    for (const p of st.order) st.tokens[p][0] = 0
    E.applyRoll(st, 6, ctx())
    const mg = G.pub(st)
    expect(renderToString(h(G.TV, { v: { players, mg }, t, name: (p) => 'N' + p }))).toContain('下一位')
    for (const pid of st.order) expect(renderToString(h(G.Phone, { pub: { players, mg, hostId: st.order[0] }, me: { pid, mg: G.priv(st, pid) }, send: () => {}, t }))).toContain('金圈')
  })
  it('gives every parked plane its own place on the board', () => {
    const seen = new Set()
    for (let c = 0; c < 4; c++) for (let row = 0; row < 3; row++) for (let i = 0; i < 3; i++) {
      const [x, y] = parkOf(c, row, 3, i, 3)
      expect(x > 0 && x < 600 && y > 0 && y < 600).toBe(true)
      seen.add(`${Math.round(x)},${Math.round(y)}`)
    }
    expect(seen.size).toBe(36)
  })
})

describe('head start where the corners fill unevenly', () => {
  it('puts one plane out for the weaker seats at 3, 5 and 6, and nobody else', () => {
    const out = (n) => { const st = E.create(ids(n), {}, ctx()); return st.order.map((p) => st.tokens[p].find((at) => at >= 0) ?? -1) }
    expect(out(3)).toEqual([-1, -1, 0])
    expect(out(5)).toEqual([8, 4, 4, -1, 8])
    expect(out(6)).toEqual([3, 8, 3, -1, 3, 8])
    for (const n of [2, 4, 7, 8, 9, 10]) expect(out(n)).toEqual(Array(n).fill(-1))
  })
})
