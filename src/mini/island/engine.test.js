import { describe, it, expect } from 'vitest'
import { createElement as h } from 'react'
import { renderToString } from 'react-dom/server'
import * as E from './engine'
import * as G from './index.jsx'

const ctx = (isHost = false) => ({ isHost, timer: () => {} })
const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + i)
const step = (st) => {
  for (const p of st.order) {
    const m = E.botMove(st, p)
    if (m) { expect(E.handle(st, p, m, ctx()), JSON.stringify(m)).toBe(null); return true }
  }
  return false
}
const setupAll = (st) => { while (st.phase === 'setup') step(st); return st }
const res = (o = {}) => ({ bamboo: 0, stone: 0, lotus: 0, clay: 0, wheat: 0, ...o })
const mainPhase = (n = 3) => { const st = setupAll(E.create(ids(n), {}, ctx())); st.phase = 'main'; return st }

describe('island geometry and setup', () => {
  it('has 19 tiles, 54 corners, 72 sides', () => {
    expect([E.HEXES.length, E.VERTS.length, E.EDGES.length]).toEqual([19, 54, 72])
  })
  it('lays out the right tiles with no touching 6s and 8s', () => {
    for (let k = 0; k < 20; k++) {
      const st = E.create(ids(3), {}, ctx())
      const count = (r) => st.hexes.filter((x) => x.res === r).length
      expect(E.RES.map(count)).toEqual([4, 3, 4, 3, 4])
      expect(count('barren')).toBe(1)
      expect(st.hexes[st.fox].res).toBe('barren')
      const red = st.hexes.map((x, i) => (x.num === 6 || x.num === 8 ? i : -1)).filter((i) => i >= 0)
      for (const a of red) for (const b of red) if (a !== b) expect(E.HEXES[a].e.some((e) => E.HEXES[b].e.includes(e))).toBe(false)
    }
  })
  it('places in snake order and pays for the second village', () => {
    const st = E.create(ids(3), {}, ctx())
    const turns = []
    while (st.phase === 'setup') { if (st.setup.step === 'village') turns.push(st.turn); step(st) }
    expect(turns).toEqual(['p0', 'p1', 'p2', 'p2', 'p1', 'p0'])
    expect(st.phase).toBe('roll')
    expect(st.turn).toBe('p0')
    expect(Object.keys(st.buildings).length).toBe(6)
    expect(Object.keys(st.roads).length).toBe(6)
    expect(st.order.some((p) => E.total(st.res[p]) > 0)).toBe(true)
  })
  it('keeps villages a corner apart and refuses spots out of turn', () => {
    const st = E.create(ids(2), {}, ctx())
    expect(E.handle(st, 'p1', { a: 'build', kind: 'village', id: 0 }, ctx())).toBeTruthy()
    expect(E.handle(st, 'p0', { a: 'build', kind: 'road', id: 0 }, ctx())).toBeTruthy()
    expect(E.handle(st, 'p0', { a: 'build', kind: 'village', id: 0 }, ctx())).toBe(null)
    for (const e of E.VERTS[0].edges) if (!st.roads[e]) { expect(E.handle(st, 'p0', { a: 'build', kind: 'road', id: e }, ctx())).toBe(null); break }
    expect(E.handle(st, 'p1', { a: 'build', kind: 'village', id: E.VERTS[0].adj[0] }, ctx())).toBeTruthy()
  })
  it('timeouts place setup pieces automatically', () => {
    const st = E.create(ids(4), {}, ctx())
    for (let i = 0; i < 16; i++) E.onTimer(st, 't', ctx())
    expect(st.phase).toBe('roll')
  })
})

describe('turn rules', () => {
  it('a roll pays villages once and pavilions twice, but not the fox tile', () => {
    const st = setupAll(E.create(ids(2), {}, ctx()))
    const i = st.hexes.findIndex((x, k) => x.num && k !== st.fox && x.num !== 7)
    const hex = st.hexes[i], v = E.HEXES[i].v[0]
    st.hexes = st.hexes.map((x, k) => (k !== i && x.num === hex.num ? { ...x, num: null } : x))
    st.buildings = { [v]: { p: 'p0', city: true } }
    st.res.p0 = res()
    const real = Math.random
    const d1 = Math.min(6, hex.num - 1), d2 = hex.num - d1
    let q = [(d1 - 1) / 6 + 0.01, (d2 - 1) / 6 + 0.01]
    Math.random = () => q.shift()
    E.handle(st, 'p0', { a: 'roll' }, ctx())
    Math.random = real
    expect(st.res.p0[hex.res]).toBe(2)
    expect(st.phase).toBe('main')
  })
  it('a seven makes big hands discard half, then the fox moves and steals', () => {
    const st = setupAll(E.create(ids(3), {}, ctx()))
    st.res.p1 = res({ wheat: 9 }); st.res.p0 = res(); st.res.p2 = res()
    const real = Math.random
    let q = [0.01, 0.99]
    Math.random = () => q.shift()
    E.handle(st, 'p0', { a: 'roll' }, ctx())
    Math.random = real
    expect(st.phase).toBe('discard')
    expect(st.need).toEqual({ p1: 4 })
    expect(E.handle(st, 'p1', { a: 'discard', res: { wheat: 3 } }, ctx())).toBeTruthy()
    expect(E.handle(st, 'p1', { a: 'discard', res: { wheat: 4 } }, ctx())).toBe(null)
    expect(st.phase).toBe('fox')
    const hex = E.HEXES.findIndex((x, i) => i !== st.fox && x.v.some((v) => st.buildings[v]?.p === 'p1'))
    expect(E.handle(st, 'p0', { a: 'fox', hex: st.fox }, ctx())).toBeTruthy()
    expect(E.handle(st, 'p0', { a: 'fox', hex, victim: 'p1' }, ctx())).toBe(null)
    expect(st.res.p0.wheat).toBe(1)
    expect(st.res.p1.wheat).toBe(4)
    expect(st.phase).toBe('main')
    expect(E.priv(st, 'p0').stolen.res).toBe('wheat')
    expect(E.priv(st, 'p2').stolen).toBe(null)
    expect(JSON.stringify(E.pub(st))).not.toContain('"res":"wheat","from"')
  })
  it('building costs resources; bank swaps 4 for 1', () => {
    const st = mainPhase()
    st.res.p0 = res({ bamboo: 1, clay: 1, stone: 4 })
    const e = E.roadSpots(st, 'p0')[0]
    expect(E.handle(st, 'p0', { a: 'build', kind: 'road', id: e }, ctx())).toBe(null)
    expect(st.res.p0).toEqual(res({ stone: 4 }))
    expect(E.handle(st, 'p0', { a: 'bank', give: 'stone', get: 'wheat' }, ctx())).toBe(null)
    expect(st.res.p0).toEqual(res({ wheat: 1 }))
    expect(E.handle(st, 'p0', { a: 'bank', give: 'wheat', get: 'stone' }, ctx())).toBeTruthy()
    const v = E.citySpots(st, 'p0')[0]
    st.res.p0 = res({ wheat: 2, stone: 3 })
    expect(E.handle(st, 'p0', { a: 'build', kind: 'city', id: v }, ctx())).toBe(null)
    expect(E.points(st, 'p0')).toBe(3)
  })
  it('trade offers: decline, accept, and nobody can pay what they lack', () => {
    const st = mainPhase()
    st.res.p0 = res({ wheat: 2 }); st.res.p1 = res(); st.res.p2 = res({ stone: 1 })
    expect(E.handle(st, 'p0', { a: 'offer', give: { wheat: 1 }, want: { wheat: 1 } }, ctx())).toBeTruthy()
    expect(E.handle(st, 'p0', { a: 'offer', give: { wheat: 1 }, want: { stone: 1 } }, ctx())).toBe(null)
    expect(E.handle(st, 'p0', { a: 'reply', yes: true }, ctx())).toBeTruthy()
    expect(E.handle(st, 'p1', { a: 'reply', yes: true }, ctx())).toBeTruthy()
    expect(E.handle(st, 'p1', { a: 'reply', yes: false }, ctx())).toBe(null)
    expect(E.handle(st, 'p2', { a: 'reply', yes: true }, ctx())).toBe(null)
    expect(st.res.p0).toEqual(res({ wheat: 1, stone: 1 }))
    expect(st.res.p2).toEqual(res({ wheat: 1 }))
    expect(st.offer).toBe(null)
  })
  it('scrolls stay private and cannot be played the turn they are bought', () => {
    const st = mainPhase()
    st.turnNo = 3
    st.res.p0 = res({ lotus: 1, wheat: 1, stone: 1 })
    st.deck.push('bounty')
    expect(E.handle(st, 'p0', { a: 'buy' }, ctx())).toBe(null)
    expect(E.handle(st, 'p0', { a: 'play', k: 'bounty', res: ['wheat', 'wheat'] }, ctx())).toBeTruthy()
    expect(JSON.stringify(E.pub(st))).not.toContain('bounty')
    st.turnNo++
    expect(E.handle(st, 'p0', { a: 'play', k: 'bounty', res: ['wheat', 'wheat'] }, ctx())).toBe(null)
    expect(st.res.p0.wheat).toBe(2)
  })
  it('gather takes a whole resource; three guards earn the bonus', () => {
    const st = mainPhase()
    st.turnNo = 9
    st.res.p0 = res(); st.res.p1 = res({ clay: 3 }); st.res.p2 = res({ clay: 2 })
    st.scrolls.p0 = [{ k: 'gather', turn: 1 }]
    E.handle(st, 'p0', { a: 'play', k: 'gather', res: 'clay' }, ctx())
    expect(st.res.p0.clay).toBe(5)
    st.guards.p0 = 2; st.played = false; st.scrolls.p0 = [{ k: 'guard', turn: 1 }]
    E.handle(st, 'p0', { a: 'play', k: 'guard' }, ctx())
    expect(st.largest).toBe('p0')
    expect(st.phase).toBe('fox')
  })
  it('longest road needs 5 and is broken by a rival village', () => {
    const st = E.create(ids(2), {}, ctx())
    const h0 = E.HEXES[9]
    st.roads = Object.fromEntries(h0.e.slice(0, 5).map((e) => [e, 'p0']))
    expect(E.roadLength(st, 'p0')).toBe(5)
    st.buildings = { [h0.v[2]]: { p: 'p1', city: false } }
    expect(E.roadLength(st, 'p0')).toBe(3)
  })
  it('reaching the target on your turn wins, and hidden merits are revealed', () => {
    const st = mainPhase()
    st.target = 4
    st.scrolls.p0 = [{ k: 'merit', turn: 1 }]
    expect(E.pub(st).scores.p0).toBe(2)
    st.res.p0 = res({ wheat: 2, stone: 3 })
    E.handle(st, 'p0', { a: 'build', kind: 'city', id: E.citySpots(st, 'p0')[0] }, ctx())
    expect(st.phase).toBe('over')
    expect(E.pub(st).scores.p0).toBe(4)
    expect(st.winner).toBe('p0')
  })
})

describe('robustness', () => {
  it('never throws on garbage', () => {
    const junk = [null, undefined, 5, 'x', [], {}, { a: null }, { a: 'build' }, { a: 'build', kind: '__proto__', id: 1 }, { a: 'build', kind: 'road', id: 1e12 }, { a: 'build', kind: 'road', id: '3' },
      { a: 'fox', hex: 999 }, { a: 'fox', hex: -1, victim: {} }, { a: 'discard', res: null }, { a: 'discard', res: { wheat: 1e9 } }, { a: 'play', k: 'toString' }, { a: 'play', k: 'bounty', res: 5 },
      { a: 'bank', give: {}, get: [] }, { a: 'offer', give: 'x', want: null }, { a: 'offer', give: { wheat: -1 }, want: { clay: NaN } }, { a: 'reply' }, { a: 'roll' }, { a: 'buy' }, { a: 'end' }, { a: 'cancel' }, { a: 'next' }]
    const st = E.create(ids(3), {}, ctx())
    for (let i = 0; i < 1500 && st.phase !== 'over'; i++) {
      for (const m of junk) for (const p of ['p0', 'ghost']) if (!(m && (m.a === 'end' || m.a === 'roll' || m.a === 'buy' || m.a === 'cancel'))) E.handle(st, p, m, ctx())
      E.handle(st, st.order[i % 3], junk[i % junk.length], ctx())
      if (!step(st)) E.onTimer(st, 't', ctx())
      for (const p of st.order) for (const r of E.RES) expect(st.res[p][r]).toBeGreaterThanOrEqual(0)
    }
    expect(st.phase).toBe('over')
  }, 60000)
  it('computer players finish games at every size', () => {
    let capped = 0
    for (const n of [2, 3, 4, 5, 6]) for (const target of [7, 10]) for (let g = 0; g < 12; g++) {
      const st = E.create(ids(n), { target }, ctx())
      for (let i = 0; i < 20000 && st.phase !== 'over'; i++) if (!step(st)) E.onTimer(st, 't', ctx())
      expect(st.phase).toBe('over')
      if (st.turnNo > E.MAX_TURNS) capped++
      else expect(E.points(st, st.winner)).toBeGreaterThanOrEqual(target)
    }
    expect(capped).toBeLessThanOrEqual(3)
  }, 90000)
  it('host skips alone reach the end', () => {
    const st = E.create(ids(2), {}, ctx())
    for (let i = 0; i < 20000 && st.phase !== 'over'; i++) E.handle(st, 'host', { a: 'next' }, ctx(true))
    expect(st.phase).toBe('over')
  })
})

describe('screens render', () => {
  const players = ids(4).map((i) => ({ id: i, name: 'N' + i, avatar: '🐇' }))
  const t = (zh) => zh
  const draw = (st) => {
    const mg = E.pub(st)
    const out = [renderToString(h(G.TV, { v: { players, mg }, t, name: (i) => 'N' + i }))]
    for (const p of [...st.order, 'ghost']) out.push(renderToString(h(G.Phone, { pub: { players, mg, hostId: 'p0' }, me: { pid: p, mg: E.priv(st, p) }, send: () => {}, t })))
    return out
  }
  it('renders setup, roll, discard, fox, main with an offer, and the end', () => {
    const st = E.create(ids(4), {}, ctx())
    expect(draw(st)[1]).toContain('data-spot')
    setupAll(st)
    expect(draw(st)[1]).toContain('掷骰子')
    st.phase = 'discard'; st.need = { p1: 4 }; st.res.p1 = res({ wheat: 9 }); st.dice = [3, 4]
    expect(draw(st)[2]).toContain('弃掉')
    st.phase = 'fox'; st.back = 'main'
    expect(draw(st)[1]).toContain('data-spot')
    st.phase = 'main'; st.res.p0 = res({ wheat: 5, stone: 5, bamboo: 2, clay: 2, lotus: 2 })
    st.gain = { p0: { wheat: 1 } }; st.stolen = { by: 'p0', from: 'p1', res: 'clay' }
    st.scrolls.p0 = Object.keys(E.SCROLLS).map((k) => ({ k, turn: 0 }))
    E.handle(st, 'p0', { a: 'offer', give: { wheat: 1 }, want: { clay: 1 } }, ctx())
    expect(draw(st)[1]).toContain('发起交易')
    st.freeRoads = 2
    draw(st)
    st.buildings[Object.keys(st.buildings)[0]].city = true
    st.phase = 'over'; st.winner = 'p0'
    expect(draw(st)[0]).toContain('Np0')
    expect(renderToString(h(G.Rules, { big: true }))).toContain('目标')
    expect(renderToString(h(G.Settings, { settings: {}, set: () => {} }))).toContain('10')
  })
  it('never prints raw avatars as text', () => {
    const st = setupAll(E.create(ids(4), {}, ctx()))
    for (const html of draw(st)) expect(html.replace(/<[^>]*>/g, '')).not.toContain('🐇')
  })
})
