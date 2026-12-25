import { describe, it, expect } from 'vitest'
import { createElement as h } from 'react'
import { renderToString } from 'react-dom/server'
import * as E from './engine'
import * as G from './index.jsx'

const ctx = (isHost = false) => ({ isHost, timer: () => {} })
const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + i)

// find a tile type by its edges and features
const T = (e, o = {}) => E.TILES.findIndex((d) => d.e === e && (o.temple === undefined || d.temple === o.temple) && (o.lantern === undefined || d.lantern === o.lantern) && (o.towns === undefined || d.towns.length === o.towns))
const CAP = T('tfff'), STRAIGHT = T('rfrf'), TEMPLE = T('ffff'), XROAD = T('rrrr'), BAND = T('ftft', { lantern: true })

function fresh() {
  const st = E.create(ids(2), {}, ctx())
  st.turn = 'p0'
  return st
}
// lay a specific tile for whoever's turn it is, optionally with a follower
function lay(st, t, x, y, rot, f = -1) {
  st.tile = t; st.phase = 'place'
  const who = st.turn
  expect(E.handle(st, who, { a: 'place', x, y, rot }, ctx())).toBe(null)
  if (st.phase === 'follow' && st.turn === who) expect(E.handle(st, who, { a: 'follow', f }, ctx())).toBe(null)
}
const feat = (t, type, side) => E.features(t).findIndex((q) => q.type === type && (side === undefined || q.sides.includes(side)))

describe('tile set', () => {
  it('every town or road side belongs to exactly one feature of that kind', () => {
    for (const d of E.TILES) {
      expect(d.e).toMatch(/^[trf]{4}$/)
      for (let s = 0; s < 4; s++) {
        expect(d.towns.filter((g) => g.includes(s)).length).toBe(d.e[s] === 't' ? 1 : 0)
        expect(d.roads.filter((g) => g.includes(s)).length).toBe(d.e[s] === 'r' ? 1 : 0)
      }
    }
    expect(E.TILES[E.START_TILE]).toMatchObject({ e: 'trfr' })
  })
})

describe('placing', () => {
  it('edges must match and tiles must touch', () => {
    const st = fresh()
    expect(E.fits(st, CAP, 0, -1, 2)).toBe(true) // town meets town
    expect(E.fits(st, CAP, 0, -1, 0)).toBe(false)
    expect(E.fits(st, STRAIGHT, 1, 0, 1)).toBe(true) // road meets road
    expect(E.fits(st, STRAIGHT, 1, 0, 0)).toBe(false)
    expect(E.fits(st, CAP, 5, 5, 0)).toBe(false)
    expect(E.fits(st, CAP, 0, 0, 0)).toBe(false)
    for (const s of E.spotsFor(st, CAP)) for (const r of s.rots) expect(E.fits(st, CAP, s.x, s.y, r)).toBe(true)
  })
  it('a finished two-tile town scores 4 and returns the follower', () => {
    const st = fresh()
    lay(st, CAP, 0, -1, 2, feat(CAP, 'town'))
    expect(st.scores.p0).toBe(4)
    expect(st.followers.length).toBe(0)
    expect(E.supply(st, 'p0')).toBe(7)
    expect(st.turn).toBe('p1')
  })
  it('lanterns add to a town and unfinished features score once at the end', () => {
    const st = fresh()
    lay(st, BAND, 0, -1, 1, 0) // lantern band turned upright, joins the opening town
    expect(st.followers.length).toBe(1)
    expect(E.component(st, 0, -1, 0)).toMatchObject({ tiles: 2, lanterns: 1, open: true })
    st.deck = []
    lay(st, STRAIGHT, 1, 0, 1, -1)
    expect(st.phase).toBe('over')
    expect(st.scores.p0).toBe(3) // 2 tiles + 1 lantern
    expect(st.tally.p0.town).toBe(3)
    expect(st.followers.length).toBe(0)
  })
  it('a claimed road cannot be claimed again, and it scores one per tile when closed', () => {
    const st = fresh()
    lay(st, STRAIGHT, 1, 0, 1, feat(STRAIGHT, 'road'))
    st.tile = STRAIGHT; st.phase = 'place'
    E.handle(st, 'p1', { a: 'place', x: 2, y: 0, rot: 1 }, ctx())
    expect(E.options(st)).toEqual([])
    expect(st.turn).toBe('p0') // nothing to claim, so the turn moves straight on
    lay(st, XROAD, 3, 0, 0) // closes the east end
    lay(st, XROAD, -1, 0, 0) // closes the west end
    expect(st.scores.p0).toBe(5)
    expect(st.followers.length).toBe(0)
  })
  it('a surrounded temple scores 9', () => {
    const st = fresh()
    st.board = {}
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) if (x !== 1 || y !== 1) st.board[E.key(x, y)] = { x, y, t: TEMPLE, rot: 0 }
    delete st.board['0,0']
    lay(st, TEMPLE, 0, 0, 0, 0)
    expect(st.scores.p0).toBe(0)
    lay(st, TEMPLE, 1, 1, 0)
    expect(st.scores.p0).toBe(9)
  })
  it('a shared feature pays every tied player', () => {
    const st = fresh()
    st.board['2,0'] = { x: 2, y: 0, t: STRAIGHT, rot: 1 }
    st.followers = [{ pid: 'p0', x: 2, y: 0, f: 0 }, { pid: 'p1', x: 0, y: 0, f: feat(E.START_TILE, 'road') }]
    lay(st, STRAIGHT, 1, 0, 1) // joins the two stretches
    lay(st, XROAD, 3, 0, 0)
    lay(st, XROAD, -1, 0, 0)
    expect(st.scores).toEqual({ p0: 5, p1: 5 })
  })
  it('rejects wrong turns and garbage without throwing; only the host skips', () => {
    const st = E.create(ids(3), {}, ctx()), me = st.turn
    const other = st.order.find((p) => p !== me)
    const s = E.spotsFor(st, st.tile)[0]
    expect(E.handle(st, other, { a: 'place', x: s.x, y: s.y, rot: s.rots[0] }, ctx())).toBeTruthy()
    for (const m of [null, undefined, 3, {}, { a: '__proto__' }, { a: 'place' }, { a: 'place', x: '0', y: 1, rot: 0 }, { a: 'place', x: 1e12, y: 0, rot: 9 }, { a: 'place', x: s.x, y: s.y, rot: -1 }, { a: 'follow', f: 'x' }, { a: 'follow', f: 99 }]) {
      expect(() => { E.handle(st, me, m, ctx()); E.handle(st, 'ghost', m, ctx()) }).not.toThrow()
    }
    E.handle(st, other, { a: 'next' }, ctx())
    expect(Object.keys(st.board).length).toBe(1)
    E.handle(st, 'ghost', { a: 'next' }, ctx(true))
    expect(Object.keys(st.board).length).toBe(2)
    expect(E.priv(st, 'ghost')).toBe(null)
    expect(E.pub(st).deck).toBeUndefined()
  })
  it('timeouts alone finish a game', () => {
    const st = E.create(ids(2), { tiles: 30 }, ctx())
    for (let i = 0; i < 200 && st.phase !== 'over'; i++) E.onTimer(st, 't', ctx())
    expect(st.phase).toBe('over')
  })
})

describe('computer players', () => {
  it('finish full games at every table size', () => {
    for (let n = 2; n <= 5; n++) for (const tiles of [30, E.DECK_SIZE]) {
      const st = E.create(ids(n), { tiles }, ctx())
      for (let i = 0; i < 400 && st.phase !== 'over'; i++) {
        expect(st.order.filter((p) => p !== st.turn).every((p) => E.botMove(st, p) === null)).toBe(true)
        const p = st.turn
        expect(E.handle(st, p, E.botMove(st, p), ctx())).toBe(null)
        for (const q of st.order) expect(E.supply(st, q)).toBeGreaterThanOrEqual(0)
      }
      expect(st.phase).toBe('over')
      expect(st.followers.length).toBe(0)
      expect(st.order.reduce((s, p) => s + st.scores[p], 0)).toBeGreaterThan(0)
      for (const p of st.order) expect(Object.values(st.tally[p]).reduce((a, b) => a + b, 0)).toBe(st.scores[p])
    }
  }, 120000)
})

describe('screens render', () => {
  it('every tile at every rotation, and TV / phone through a game', () => {
    for (let t = 0; t < E.TILES.length; t++) for (let r = 0; r < 4; r++) expect(renderToString(h(G.TilePic, { t, rot: r }))).not.toContain('NaN')
    const list = ids(5), players = list.map((p) => ({ id: p, name: 'N' + p, avatar: '🐲', connected: true }))
    const t = (zh) => zh, name = (p) => 'N' + p
    const st = E.create(list, { tiles: 30 }, ctx())
    const seen = new Set()
    const draw = () => {
      const mg = E.pub(st)
      let html = renderToString(h(G.TV, { v: { players, mg }, t, name }))
      for (const p of [...list, 'ghost']) html += renderToString(h(G.Phone, { pub: { players, mg, hostId: 'p0' }, me: { pid: p, mg: E.priv(st, p) }, send() {}, t }))
      expect(html).not.toContain('NaN')
      expect(html).not.toContain('🐲<')
      seen.add(st.phase)
      return html
    }
    for (let i = 0; i < 200 && st.phase !== 'over'; i++) {
      draw()
      E.handle(st, st.turn, E.botMove(st, st.turn), ctx())
    }
    expect(draw()).toContain('地图拼好啦')
    expect([...seen].sort()).toEqual(['follow', 'over', 'place'])
    expect(renderToString(h(G.Rules, { big: true }))).toContain('随从')
    renderToString(h(G.Settings, { settings: {}, set() {} }))
  })
})
