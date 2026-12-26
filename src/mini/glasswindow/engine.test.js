import { describe, it, expect } from 'vitest'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import * as E from './engine'
import * as G from './index.jsx'

const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + i)
const ctx = (isHost = false) => ({ isHost, timer: () => {} })
const die = (c, v) => ({ c, v })
const blank = () => Array(E.CELLS).fill(null)
// both players past the window choice, on a known board
function drafting(n = 2) {
  const st = E.create(ids(n), {}, ctx())
  for (const p of ids(n)) E.handle(st, p, { a: 'choose', i: 0 }, ctx())
  return st
}
function playOut(n, check) {
  const st = E.create(ids(n), {}, ctx())
  let steps = 0
  for (; steps < 1000 && st.phase !== 'over'; steps++) {
    const pid = st.order.find((p) => E.botMove(st, p))
    expect(pid).toBeTruthy()
    const m = E.botMove(st, pid)
    expect(E.handle(st, pid, { type: 'mg', ...m }, ctx())).toBe(null)
    check?.(st)
  }
  expect(st.phase).toBe('over')
  return { st, steps }
}

// a full legal window for a pattern, by backtracking: proves the pattern can be completed
function solve(key) {
  const w = blank(), need = E.PATTERNS[key].cells
  const fill = (i) => {
    if (i === E.CELLS) return true
    for (const c of E.COLOUR_KEYS) for (let v = 1; v <= 6; v++) {
      if (typeof need[i] === 'string' && need[i] !== c) continue
      if (typeof need[i] === 'number' && need[i] !== v) continue
      if (E.SIDE[i].some((j) => w[j] && (w[j].c === c || w[j].v === v))) continue
      w[i] = die(c, v)
      if (fill(i + 1)) return true
      w[i] = null
    }
    return false
  }
  return fill(0) ? w : null
}

describe('windows', () => {
  it('has 12 equally demanding patterns, every one completable by the real placement rules', () => {
    expect(E.PATTERN_KEYS).toHaveLength(12)
    for (const k of E.PATTERN_KEYS) {
      const need = E.PATTERNS[k].cells
      expect(need).toHaveLength(20)
      expect(need.filter((x) => typeof x === 'string')).toHaveLength(4)
      expect(need.filter((x) => typeof x === 'number')).toHaveLength(5)
      const full = solve(k)
      expect(full, k).toBeTruthy()
      // set the solution die by die, row after row: edge first, always touching
      const w = blank()
      full.forEach((d, i) => { expect(E.faults(w, k, d, i), `${k} cell ${i}`).toEqual([]); w[i] = d })
    }
  })
  it('enforces edge, touching, neighbours and pane demands', () => {
    const w = blank(), k = 'dew' // GP4.. / ..1.. / Y.6.. / 2..6B
    expect(E.why(w, k, die('r', 3), 6)).toBe('edge')
    expect(E.why(w, k, die('r', 3), 0)).toBe('needColour')
    expect(E.why(w, k, die('g', 3), 2)).toBe('needNumber')
    expect(E.why(w, k, die('g', 3), 0)).toBe(null)
    w[0] = die('g', 3)
    expect(E.why(w, k, die('r', 5), 0)).toBe('taken')
    expect(E.why(w, k, die('r', 5), 9)).toBe('touch')
    expect(E.why(w, k, die('r', 3), 5)).toBe('sameNumber')
    expect(E.why(w, k, die('g', 5), 5)).toBe('sameColour')
    expect(E.why(w, k, die('g', 3), 6)).toBe(null) // diagonals may repeat
  })
})

describe('scoring', () => {
  const fill = (rows) => rows.join(' ').split(' ').map((x) => (x === '..' ? null : die(x[0], Number(x[1]))))
  it('counts each public goal', () => {
    const w = fill(['r1 y2 g3 b4 p5', 'g4 r3 y5 p1 b6', 'r2 .. .. .. ..', 'y6 .. .. .. ..'])
    expect(E.goalPoints(w, 'goalrow')).toBe(10)
    expect(E.goalPoints(w, 'goalcol')).toBe(4) // only the first column is full: 1,4,2,6
    // numbers: 1x2 2x2 3x2 4x2 5x2 6x2 -> 6 pairs
    expect(E.goalPoints(w, 'goalpair')).toBe(12)
    // colours: r3 y3 g2 b2 p2 -> 2 sets
    expect(E.goalPoints(w, 'goalrainbow')).toBe(8)
    expect(E.goalPoints(fill(['r1 .. .. .. ..', '.. r2 .. .. ..', '.. .. .. .. ..', '.. .. .. .. ..']), 'goaldiag')).toBe(2)
    expect(E.secretSum(w, 'r')).toBe(6)
  })
  it('totals goals, secret colour, tokens and empty panes', () => {
    const st = drafting(2)
    st.goals = ['goalrow', 'goalpair', 'goaldiag']
    st.colour = { p0: 'b', p1: 'r' }; st.tokens.p0 = 2
    st.win.p0 = fill(['r1 y2 g3 b4 p5', '.. .. .. .. ..', '.. .. .. .. ..', '.. .. .. .. ..'])
    expect(E.finalScore(st, 'p0')).toMatchObject({ secret: 4, tokens: 2, empty: 15, total: 5 + 4 + 0 + 4 + 2 - 15 })
  })
  it('evens things up when six players must share a secret colour', () => {
    const st = drafting(6)
    const held = st.order.map((p) => st.colour[p])
    expect(new Set(held).size).toBe(5)
    const sharers = st.order.filter((p) => held.filter((c) => c === st.colour[p]).length > 1)
    expect(sharers).toHaveLength(2)
    for (const p of st.order) expect(E.finalScore(st, p).bonus).toBe(sharers.includes(p) ? E.SHARE_BONUS : 0)
    const five = drafting(5)
    for (const p of five.order) expect(E.finalScore(five, p).bonus).toBe(0)
  })
})

describe('turns', () => {
  it('draws 2N+1 dice and drafts in snake order, rotating the first player', () => {
    const st = drafting(3)
    expect(st.phase).toBe('draft')
    expect(st.pool).toHaveLength(7)
    expect(st.picks).toEqual(['p0', 'p1', 'p2', 'p2', 'p1', 'p0'])
    for (let i = 0; i < 6; i++) E.handle(st, st.turn, { a: 'pass' }, ctx())
    expect(st.round).toBe(2)
    expect(st.picks[0]).toBe('p1')
    // unused dice went back into the bag
    expect(Object.values(st.bag).reduce((a, b) => a + b, 0) + st.pool.length).toBe(90)
  })
  it('nudge and re-roll cost a token; numbers do not wrap', () => {
    const st = drafting(2)
    const pid = st.turn
    st.win[pid] = blank()
    st.pattern[pid] = 'dew'
    st.pool = [{ id: 900, c: 'r', v: 6 }, { id: 901, c: 'r', v: 2 }, { id: 902, c: 'y', v: 1 }]
    expect(E.handle(st, pid, { a: 'place', die: 900, cell: 3, d: 1 }, ctx())).toBeTruthy()
    expect(E.handle(st, pid, { a: 'place', die: 902, cell: 3, d: -1 }, ctx())).toBeTruthy()
    expect(st.tokens[pid]).toBe(3)
    expect(E.handle(st, pid, { a: 'reroll', die: 900 }, ctx())).toBe(null)
    expect(st.tokens[pid]).toBe(2)
    expect(st.turn).toBe(pid) // still their pick
    expect(E.handle(st, pid, { a: 'place', die: 901, cell: 3, d: 1 }, ctx())).toBe(null)
    expect(st.win[pid][3]).toEqual({ c: 'r', v: 3 })
    expect(st.tokens[pid]).toBe(1)
    expect(E.priv(st, pid).history.map((e) => e.k)).toEqual(['reroll', 'place'])
  })
  it('rejects the wrong player and survives garbage', () => {
    const st = drafting(3)
    const other = st.order.find((p) => p !== st.turn)
    expect(E.handle(st, other, { a: 'pass' }, ctx())).toBeTruthy()
    const junk = [null, undefined, 5, 'x', {}, { a: 'place' }, { a: 'place', die: 1, cell: -1 }, { a: 'place', die: st.pool[0].id, cell: 1e9 }, { a: 'place', die: st.pool[0].id, cell: 0, d: 7 }, { a: 'place', die: st.pool[0].id, cell: '__proto__' }, { a: 'reroll', die: {} }, { a: 'choose', i: 'x' }, { a: '__proto__' }, { a: [1] }]
    const before = JSON.stringify(st.win)
    for (const m of junk) for (const p of [...st.order, 'ghost']) expect(() => E.handle(st, p, m, ctx())).not.toThrow()
    expect(JSON.stringify(st.win)).toBe(before)
  })
  it('never stalls: timeouts alone finish the game and still fill windows', () => {
    const st = E.create(ids(4), {}, ctx())
    let i = 0
    for (; i < 300 && st.phase !== 'over'; i++) E.onTimer(st, 't', ctx())
    expect(st.phase).toBe('over')
    for (const p of st.order) {
      expect(st.win[p].filter(Boolean).length).toBeGreaterThan(10)
      expect(st.tokens[p]).toBe(E.TOKENS) // the clock never spends a token
    }
  })
  it('a timed-out player gets a short clock until they act again', () => {
    const st = drafting(2)
    const times = []
    const c = { timer: (n, ms) => times.push(ms) }
    const slow = st.turn
    E.onTimer(st, 't', c)
    while (st.turn !== slow) E.handle(st, st.turn, { a: 'pass' }, c)
    expect(times.at(-1)).toBe(E.T.away)
    E.handle(st, slow, { a: 'pass' }, c)
    expect(st.away[slow]).toBe(false)
  })
  it('the host can skip to the end', () => {
    const st = E.create(ids(2), {}, ctx())
    for (let i = 0; i < 200 && st.phase !== 'over'; i++) E.handle(st, 'p0', { a: 'next' }, ctx(true))
    expect(st.phase).toBe('over')
    expect(st.order).toContain(st.winner)
  })
})

describe('secrets', () => {
  it('keeps colours, offers and history off the shared view', () => {
    const st = E.create(ids(3), {}, ctx())
    const u = E.pub(st)
    expect(u.colour).toBeUndefined()
    expect(u.offers).toBeUndefined()
    expect(Object.values(u.pattern)).toEqual([null, null, null])
    expect(E.priv(st, 'p0').offers).toHaveLength(2)
    expect(new Set(st.order.flatMap((p) => st.offers[p])).size).toBe(6)
    E.handle(st, 'p0', { a: 'choose', i: 1 }, ctx())
    for (const p of ['p1', 'p2']) E.handle(st, p, { a: 'choose', i: 0 }, ctx())
    for (let i = 0; i < 8; i++) E.handle(st, st.turn, E.botMove(st, st.turn), ctx())
    const s = JSON.stringify(E.pub(st))
    for (const word of ['"colour"', '"secret"', '"hist"', '"offers"']) expect(s).not.toContain(word)
  })
})

describe('computer players', () => {
  it('finish legal games at every player count, never running the bag dry', () => {
    for (let n = 2; n <= 6; n++) for (let g = 0; g < 3; g++) {
      let shortTray = false
      const { st } = playOut(n, (s) => { if (s.phase === 'draft' && s.pickIdx === 0 && s.pool.length !== 2 * s.order.length + 1) shortTray = true })
      expect(shortTray).toBe(false)
      expect(st.round).toBe(E.ROUNDS)
      expect(JSON.parse(JSON.stringify(st))).toEqual(st)
      for (const p of st.order) {
        expect(E.botMove(st, p)).toBe(null)
        const w = st.win[p]
        w.forEach((d, i) => {
          if (!d) return
          const need = E.PATTERNS[st.pattern[p]].cells[i]
          if (typeof need === 'string') expect(d.c).toBe(need)
          if (typeof need === 'number') expect(d.v).toBe(need)
          for (const j of E.SIDE[i]) if (w[j]) { expect(w[j].c).not.toBe(d.c); expect(w[j].v).not.toBe(d.v) }
        })
        expect(w.filter(Boolean).length).toBeGreaterThan(12)
      }
    }
  }, 120000)
})

describe('screens', () => {
  it('render TV, phones and rules in every phase, at 2 to 6 players', () => {
    const t = (zh) => zh, name = (p) => p
    for (const n of [2, 3, 4, 6]) {
      const players = ids(n).map((p) => ({ id: p, name: 'N' + p, avatar: '🐇', connected: true }))
      const st = E.create(ids(n), {}, ctx())
      const show = () => {
        const u = E.pub(st)
        expect(renderToStaticMarkup(h(G.TV, { v: { players, mg: u }, t, name })).length).toBeGreaterThan(500)
        for (const p of [...ids(n), 'ghost']) renderToStaticMarkup(h(G.Phone, { pub: { players, mg: u, hostId: 'p0' }, me: { pid: p, mg: E.priv(st, p) }, send: () => {}, t }))
      }
      show()
      E.handle(st, 'p0', { a: 'choose', i: 0 }, ctx()); show()
      for (let i = 1; i < n; i++) E.handle(st, 'p' + i, { a: 'choose', i: 1 }, ctx())
      show()
      E.handle(st, st.turn, { a: 'reroll', die: st.pool[0].id }, ctx()); show()
      for (let i = 0; i < 3 * n; i++) { E.handle(st, st.turn, E.botMove(st, st.turn), ctx()); show() }
      E.handle(st, st.turn, { a: 'pass' }, ctx()); show()
      for (let i = 0; i < 500 && st.phase !== 'over'; i++) E.handle(st, st.turn, E.botMove(st, st.turn), ctx())
      show()
    }
    expect(renderToStaticMarkup(h(G.Rules, { big: true })).length).toBeGreaterThan(500)
    const full = renderToStaticMarkup(h(G.Rules))
    for (const k of E.PATTERN_KEYS) expect(full).toContain(E.PATTERNS[k].zh)
    for (const k of E.GOAL_KEYS) expect(full).toContain(E.GOALS[k].zh)
  }, 120000)
})
