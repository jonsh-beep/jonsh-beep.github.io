import { describe, it, expect } from 'vitest'
import { createElement as h } from 'react'
import { renderToString } from 'react-dom/server'
import * as E from './engine'
import * as G from './index.jsx'

const ctx = (isHost = false) => ({ isHost, timer: () => {} })
const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + i)
const NS = 5, EW = 10, ALL = 15

// a fresh table with the turn player holding exactly the cards we want
function table(n = 4, cards = []) {
  const st = E.create(ids(n), {}, ctx())
  const me = st.turn
  st.hands[me] = cards.map((c, i) => ({ id: 100 + i, ...c }))
  return { st, me }
}
const path = (m, dead = false) => ({ k: 'path', m, dead })

describe('set-up', () => {
  it('deals roles and hands for every table size, always with both sides', () => {
    for (let n = 3; n <= 10; n++) for (let i = 0; i < 20; i++) {
      const st = E.create(ids(n), {}, ctx())
      const sabs = st.order.filter((p) => st.roles[p] === 'saboteur').length
      const [lo, hi] = E.sabRange(n)
      expect(sabs).toBeGreaterThanOrEqual(lo)
      expect(sabs).toBeLessThanOrEqual(hi)
      expect(n - sabs).toBeGreaterThan(0)
      expect(st.hands.p0.length).toBe(E.handSize(n))
      expect(st.deck.length).toBe(E.newDeck().length - n * E.handSize(n))
    }
  })
  it('public view hides roles, hands, deck and the gold', () => {
    const st = E.create(ids(5), {}, ctx())
    const u = E.pub(st)
    expect(u.result).toBe(null)
    expect(u.goals.every((g) => g.gold === null)).toBe(true)
    expect(u.roles || u.hands || u.gold || u.seen).toBeFalsy()
    expect(JSON.stringify(u)).not.toMatch(/"miner"|"saboteur"/)
    expect(E.priv(st, 'stranger')).toBe(null)
  })
})

describe('tunnel rules', () => {
  it('cards must join the start tunnel and match every neighbour', () => {
    const { st } = table()
    expect(E.canPlace(st, EW, 2, 3)).toBe(true)
    expect(E.canPlace(st, NS, 2, 3)).toBe(false) // wall against the start opening
    expect(E.canPlace(st, EW, 5, 3)).toBe(false) // floating
    expect(E.canPlace(st, EW, E.START.x, E.START.y)).toBe(false) // occupied
    expect(E.canPlace(st, EW, -1, 3)).toBe(false)
    expect(E.canPlace(st, EW, 2.5, 3)).toBe(false)
  })
  it('nothing continues through a dead end', () => {
    const { st } = table()
    st.board['2,3'] = { m: EW, dead: true }
    expect(E.canPlace(st, EW, 3, 3)).toBe(false)
  })
  it('flipping turns a card 180 degrees', () => {
    expect(E.flip180(3)).toBe(12)
    expect(E.flip180(7)).toBe(13)
    expect(E.flip180(EW)).toBe(EW)
    const { st, me } = table(4, [path(3)]) // north+east corner, flipped = south+west
    expect(E.handle(st, me, { a: 'path', c: 100, x: 2, y: 3 }, ctx())).toBeTruthy()
    expect(E.handle(st, me, { a: 'path', c: 100, x: 2, y: 3, flip: true }, ctx())).toBe(null)
    expect(st.board['2,3'].m).toBe(12)
  })
  it('a path to the gold door wins it for the miners', () => {
    const { st, me } = table(4, [path(EW)])
    st.gold = 1
    for (let x = 2; x <= 7; x++) st.board[`${x},3`] = { m: EW, dead: false }
    expect(E.handle(st, me, { a: 'path', c: 100, x: 8, y: 3 }, ctx())).toBe(null)
    expect(st.phase).toBe('roundend')
    expect(st.result.winner).toBe('miners')
    for (const p of st.order) expect(st.scores[p]).toBe(st.roles[p] === 'miner' ? (p === me ? 4 : 3) : 0)
    expect(E.pub(st).goals[1]).toMatchObject({ open: true, gold: true })
    E.onTimer(st, 't', ctx())
    expect(st.phase).toBe('play')
    expect(st.round).toBe(2)
  })
  it('an empty door opens and the digging goes on', () => {
    const { st, me } = table(4, [path(EW)])
    st.gold = 0
    for (let x = 2; x <= 7; x++) st.board[`${x},3`] = { m: EW, dead: false }
    E.handle(st, me, { a: 'path', c: 100, x: 8, y: 3 }, ctx())
    expect(st.phase).toBe('play')
    expect(st.revealed).toEqual([false, true, false])
    expect(E.canPlace(st, NS, 9, 2)).toBe(true) // continues above the opened crossroads, toward the top door
  })
  it('the saboteurs win when the cards run out', () => {
    const st = E.create(ids(3), { rounds: 1 }, ctx())
    for (let i = 0; i < 100 && st.phase === 'play'; i++) E.onTimer(st, 't', ctx())
    expect(st.phase).toBe('over')
    expect(st.result.winner).toBe('saboteurs')
    for (const p of st.order) expect(st.scores[p] > 0).toBe(st.roles[p] === 'saboteur')
  })
})

describe('action cards', () => {
  it('a broken tool stops digging until someone repairs it', () => {
    const { st, me } = table(4, [{ k: 'break', tool: 'lamp' }])
    const victim = st.order[(st.order.indexOf(me) + 1) % 4]
    st.hands[victim] = [{ id: 200, ...path(EW) }, { id: 201, k: 'repair', tools: ['pick', 'lamp'] }]
    expect(E.handle(st, me, { a: 'break', c: 100, to: me }, ctx())).toBeTruthy()
    expect(E.handle(st, me, { a: 'break', c: 100, to: victim }, ctx())).toBe(null)
    expect(st.broken[victim].lamp).toBe(true)
    expect(st.turn).toBe(victim)
    expect(E.priv(st, victim).legal).toEqual({})
    expect(E.handle(st, victim, { a: 'path', c: 200, x: 2, y: 3 }, ctx())).toBeTruthy()
    expect(E.handle(st, victim, { a: 'repair', c: 201, to: victim, tool: 'cart' }, ctx())).toBeTruthy()
    expect(E.handle(st, victim, { a: 'repair', c: 201, to: victim }, ctx())).toBe(null)
    expect(st.broken[victim].lamp).toBe(false)
  })
  it('rockfall removes a tunnel but never the start or a door', () => {
    const { st, me } = table(4, [{ k: 'rock' }])
    st.board['2,3'] = { m: EW, dead: false }
    expect(E.handle(st, me, { a: 'rock', c: 100, x: 1, y: 3 }, ctx())).toBeTruthy()
    expect(E.handle(st, me, { a: 'rock', c: 100, x: 9, y: 3 }, ctx())).toBeTruthy()
    expect(E.handle(st, me, { a: 'rock', c: 100, x: 2, y: 3 }, ctx())).toBe(null)
    expect(st.board['2,3']).toBeUndefined()
  })
  it('the map is for your eyes only', () => {
    const { st, me } = table(4, [{ k: 'map' }])
    st.gold = 2
    expect(E.handle(st, me, { a: 'map', c: 100, goal: 2 }, ctx())).toBe(null)
    expect(E.priv(st, me).seen).toEqual({ 2: true })
    expect(E.pub(st).goals[2].gold).toBe(null)
    expect(E.priv(st, st.turn).seen).toEqual({})
  })
  it('every other card kind can be discarded, and you only act on your turn', () => {
    const { st, me } = table(4, [path(ALL)])
    const other = st.order.find((p) => p !== me)
    expect(E.handle(st, other, { a: 'discard', c: st.hands[other][0].id }, ctx())).toBeTruthy()
    expect(E.handle(st, me, { a: 'discard', c: 100 }, ctx())).toBe(null)
    expect(st.turn).not.toBe(me)
  })
  it('garbage never throws; only the host can skip', () => {
    const st = E.create(ids(4), {}, ctx()), me = st.turn
    const junk = [null, undefined, 5, 'x', {}, { a: null }, { a: '__proto__' }, { a: 'path', c: 'x', x: 1e9, y: -1 }, { a: 'break', c: st.hands[me][0].id, to: '__proto__' },
      ...st.hands[me].flatMap((c) => ['path', 'rock', 'map', 'break', 'repair'].map((a) => ({ a, c: c.id, to: 'constructor', tool: {}, x: '2', y: [], goal: 1e12 })))]
    for (const m of junk) expect(() => { E.handle(st, me, m, ctx()); E.handle(st, 'ghost', m, ctx()) }).not.toThrow()
    E.handle(st, 'p1', { a: 'next' }, ctx())
    expect(st.turn).toBe(me)
    E.handle(st, 'ghost', { a: 'next' }, ctx(true))
    expect(st.turn).not.toBe(me)
  })
})

describe('computer players', () => {
  it('finish full games at every table size and both sides get to win', () => {
    const wins = { miners: 0, saboteurs: 0 }
    for (let n = 3; n <= 10; n++) for (let game = 0; game < 6; game++) {
      const st = E.create(ids(n), {}, ctx())
      let round = 0
      for (let i = 0; i < 2000 && st.phase !== 'over'; i++) {
        if (st.phase === 'roundend') { E.onTimer(st, 't', ctx()); continue }
        expect(st.order.filter((p) => p !== st.turn).every((p) => E.botMove(st, p) === null)).toBe(true)
        const p = st.turn, m = E.botMove(st, p)
        expect(E.handle(st, p, m, ctx())).toBe(null)
        if (st.result && st.round !== round) { round = st.round; wins[st.result.winner]++ }
      }
      expect(st.phase).toBe('over')
      expect(st.round).toBe(3)
    }
    expect(wins.miners).toBeGreaterThan(5)
    expect(wins.saboteurs).toBeGreaterThan(5)
  }, 120000)
})

describe('screens render', () => {
  it('TV, phone, rules and settings in several states', () => {
    const list = ids(10), players = list.map((p) => ({ id: p, name: 'N' + p, avatar: '🐲', connected: true }))
    const t = (zh) => zh, name = (p) => 'N' + p
    const st = E.create(list, { rounds: 1 }, ctx())
    const draw = () => {
      const mg = E.pub(st)
      let html = renderToString(h(G.TV, { v: { players, mg }, t, name }))
      for (const p of [...list, 'ghost']) html += renderToString(h(G.Phone, { pub: { players, mg, hostId: 'p0' }, me: { pid: p, mg: E.priv(st, p) }, send() {}, t }))
      expect(html.length).toBeGreaterThan(1000)
      return html
    }
    draw()
    st.broken.p0.pick = true
    st.seen.p1 = { 0: true, 2: false }
    for (let i = 0; i < 400 && st.phase === 'play'; i++) {
      E.handle(st, st.turn, E.botMove(st, st.turn), ctx())
      if (i % 7 === 0) draw()
    }
    expect(st.phase).toBe('over')
    expect(draw()).toContain('胜利')
    expect(renderToString(h(G.Rules, { big: true }))).toContain('身份')
    renderToString(h(G.Settings, { settings: {}, set() {} }))
  })
})
