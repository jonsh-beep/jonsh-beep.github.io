import { describe, it, expect } from 'vitest'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import * as E from './engine'
import * as G from './index.jsx'

const ids = (n) => Array.from({ length: n }, (_, i) => 'bot-' + (i + 1))
const ctx = (isHost = false) => ({ isHost, timer: () => {} })
// a fresh game with a known first player (the draw is random)
function fresh(n = 3) {
  const r = Math.random; Math.random = () => 0
  try { return E.create(ids(n), {}, ctx()) } finally { Math.random = r }
}
const [A, B, C] = ids(3)
// set the dice the next throws show, in order
function rig(faces, run) {
  const r = Math.random
  let i = 0
  Math.random = () => (E.FACES.indexOf(faces[i++ % faces.length]) + 0.5) / E.FACES.length
  try { return run() } finally { Math.random = r }
}
const send = (st, pid, msg) => E.handle(st, pid, msg, ctx())
const toBuild = (st) => { st.phase = 'build' }
const rich = (st, pid, x) => Object.assign(st.goods[pid], x)

function play(n) {
  const st = E.create(ids(n), {}, ctx())
  for (let i = 0; i < 20000 && st.phase !== 'over'; i++) {
    let acted = false
    for (const p of ids(n)) {
      const m = E.botMove(st, p)
      if (!m) continue
      expect(send(st, p, m), JSON.stringify(m)).toBe(null)
      acted = true
    }
    if (!acted) E.onTimer(st, 't', ctx())
    for (const p of st.order) {
      expect(E.total(st.goods[p])).toBeLessThanOrEqual(E.STORE)
      expect(Math.min(...Object.values(st.goods[p]))).toBeGreaterThanOrEqual(0)
    }
    expect(E.bridgesLeft(st)).toBeGreaterThanOrEqual(0)
  }
  return st
}

describe('whole games', () => {
  for (const n of [2, 3, 4, 5]) {
    it(`${n} bots finish, with equal turns and a sensible winner`, () => {
      for (let k = 0; k < 15; k++) {
        const st = play(n)
        expect(st.phase).toBe('over')
        expect(st.round).toBeLessThanOrEqual(E.ROUND_CAP)
        expect(st.turnNo).toBe(st.round * n)
        const top = Math.max(...st.order.map((p) => E.points(st, p)))
        expect(E.points(st, st.winner)).toBe(top)
        if (st.round < E.ROUND_CAP) expect(top).toBeGreaterThanOrEqual(E.TARGET)
      }
    })
  }
  it('a table that never touches a phone still reaches the end', () => {
    const st = fresh(5)
    for (let i = 0; i < 2000 && st.phase !== 'over'; i++) E.onTimer(st, 't', ctx())
    expect(st.phase).toBe('over')
  })
  it('the state survives being saved and restored', () => {
    const st = play(3)
    expect(JSON.parse(JSON.stringify(st))).toEqual(st)
  })
})

describe('dice', () => {
  it('collects the roll; three alike pays everyone else, gold does not count', () => {
    const st = fresh(3)
    rig(['rice', 'rice', 'rice', 'gold', 'wood'], () => send(st, A, { a: 'roll' }))
    expect(send(st, B, { a: 'keep' })).toBeTruthy()
    send(st, A, { a: 'keep' })
    expect(st.phase).toBe('gold')
    expect(send(st, A, { a: 'gold', g: 'gold' })).toBeTruthy()
    send(st, A, { a: 'gold', g: 'stone' })
    expect(st.phase).toBe('build')
    expect(st.goods[A]).toEqual({ wood: 1, brick: 0, rice: 3, cloth: 0, stone: 1 })
    expect(st.goods[B].rice).toBe(1)
    expect(st.goods[C].rice).toBe(1)
    const two = fresh(3)
    rig(['rice', 'rice', 'gold', 'gold', 'wood'], () => send(two, A, { a: 'roll' }))
    send(two, A, { a: 'keep' }); send(two, A, { a: 'gold', g: 'rice' }); send(two, A, { a: 'gold', g: 'rice' })
    expect(two.goods[A].rice).toBe(4)
    expect(two.goods[B].rice).toBe(0)
  })
  it('one re-roll, one more per lantern, and the last one collects by itself', () => {
    const st = fresh(2)
    rig(['wood'], () => send(st, A, { a: 'roll' }))
    expect(send(st, A, { a: 'reroll', i: [] })).toBeTruthy()
    expect(send(st, A, { a: 'reroll', i: [9, -1, 'x'] })).toBeTruthy()
    rig(['brick'], () => send(st, A, { a: 'reroll', i: [0, 0, 1] }))
    expect(st.goods[A]).toMatchObject({ brick: 2, wood: 3 })
    expect(st.phase).toBe('build')
    st.built[B].lantern = 2
    send(st, A, { a: 'end' })
    expect(st.rerolls).toBe(3)
  })
  it('over 12 goods, the biggest pile is thrown away and it is written down', () => {
    const st = fresh(2)
    rich(st, A, { wood: 8, brick: 3 })
    rig(['cloth', 'cloth', 'stone', 'rice', 'brick'], () => send(st, A, { a: 'roll' }))
    send(st, A, { a: 'keep' })
    expect(E.total(st.goods[A])).toBe(12)
    expect(st.goods[A].wood).toBe(4)
    expect(st.haul.lost[A]).toEqual({ wood: 4 })
    expect(st.ledger.find((x) => x.k === 'trim').d).toEqual({ wood: -4 })
  })
})

describe('trading', () => {
  const offer = { a: 'offer', give: 'wood', n: 2, want: 'rice', m: 1 }
  const setup = () => { const st = fresh(3); toBuild(st); rich(st, A, { wood: 3 }); rich(st, B, { rice: 1 }); rich(st, C, { rice: 1 }); return st }
  it('first accept wins and a replaced offer cannot be taken', () => {
    const st = setup()
    expect(send(st, A, offer)).toBe(null)
    const old = st.offer.id
    expect(send(st, A, { a: 'accept', id: old })).toBeTruthy()
    send(st, A, offer)
    expect(send(st, B, { a: 'accept', id: old })).toBeTruthy()
    expect(send(st, B, { a: 'accept', id: st.offer.id })).toBe(null)
    expect(send(st, C, { a: 'accept', id: '1-2' })).toBeTruthy()
    expect(st.goods[A]).toMatchObject({ wood: 1, rice: 1 })
    expect(st.goods[B]).toMatchObject({ wood: 2, rice: 0 })
  })
  it('three offers a turn, withdraw works, and it closes when everyone says no', () => {
    const st = setup()
    send(st, A, offer); send(st, A, { a: 'withdraw' }); expect(st.offer).toBe(null)
    send(st, A, offer)
    send(st, B, { a: 'no', id: st.offer.id }); expect(st.offer).toBeTruthy()
    send(st, C, { a: 'no', id: st.offer.id }); expect(st.offer).toBe(null)
    expect(send(st, A, offer)).toBe(null)
    expect(send(st, A, offer)).toBeTruthy()
    expect(send(st, A, { ...offer, n: 4 })).toBeTruthy()
  })
  it('the village stall takes three for one, and an offer you can no longer pay comes down', () => {
    const st = setup()
    send(st, A, offer)
    expect(send(st, A, { a: 'swap', give: 'wood', want: 'wood' })).toBeTruthy()
    expect(send(st, A, { a: 'swap', give: 'wood', want: 'cloth' })).toBe(null)
    expect(st.goods[A]).toMatchObject({ wood: 0, cloth: 1 })
    expect(st.offer).toBe(null)
  })
})

describe('building', () => {
  it('houses need more paths than houses; a pavilion upgrades a house', () => {
    const st = fresh(3); toBuild(st)
    rich(st, A, { wood: 3, brick: 3, rice: 3, cloth: 3, stone: 0 })
    expect(send(st, A, { a: 'build', k: 'house' })).toBeTruthy()
    expect(send(st, A, { a: 'build', k: 'path' })).toBe(null)
    expect(send(st, A, { a: 'build', k: 'house' })).toBe(null)
    expect(E.blocker(st, A, 'house')).toMatchObject({ why: 'paths' })
    rich(st, A, { rice: 2, stone: 3 })
    expect(send(st, A, { a: 'build', k: 'pavilion' })).toBe(null)
    expect(E.points(st, A)).toBe(1 + 4)
    expect(E.houses(st, A)).toBe(1)
    expect(E.blocker(st, A, 'house').why).toBe('paths') // the pavilion still counts as a house
    expect(E.blocker(st, A, 'pavilion').why).toBe('nohouse')
  })
  it('two lanterns at most, bridges are players - 1, the fifth path pays +2 once', () => {
    const st = fresh(2); toBuild(st)
    st.built[A].lantern = 2
    expect(E.blocker(st, A, 'lantern').why).toBe('max')
    rich(st, A, { stone: 4, wood: 4 })
    expect(send(st, A, { a: 'build', k: 'bridge' })).toBe(null)
    expect(send(st, A, { a: 'build', k: 'bridge' })).toBeTruthy()
    expect(E.blocker(st, B, 'bridge').why).toBe('taken')
    st.built[A].path = 4; rich(st, A, { wood: 1, brick: 1, stone: 0 })
    send(st, A, { a: 'build', k: 'path' })
    expect(st.road).toBe(A)
    expect(E.points(st, A)).toBe(2 + 3 + 5 + 2)
    st.built[B].path = 7
    expect(st.road).toBe(A)
  })
  it('reaching 15 finishes the round first', () => {
    const st = fresh(3); toBuild(st)
    st.built[A].pavilion = 3; st.built[A].bridge = 0; st.built[A].path = 2
    rich(st, A, { wood: 1, brick: 1 })
    send(st, A, { a: 'build', k: 'path' })
    expect(st.final).toBe(true)
    send(st, A, { a: 'end' })
    expect(st.phase).toBe('roll')
    st.built[C].pavilion = 4
    for (const p of [B, C]) { rig(['wood'], () => send(st, p, { a: 'roll' })); send(st, p, { a: 'keep' }); send(st, p, { a: 'end' }) }
    expect(st.phase).toBe('over')
    expect(st.winner).toBe(C)
  })
  it('history keeps the last three rounds', () => {
    const st = fresh(2)
    for (let i = 0; i < 16; i++) E.onTimer(st, 't', ctx())
    for (let i = 0; i < 40 && st.phase !== 'over'; i++) E.onTimer(st, 't', ctx())
    expect(st.ledger.every((x) => x.r >= st.round - E.HISTORY_ROUNDS)).toBe(true)
  })
})

describe('safety', () => {
  it('junk messages never throw', () => {
    const st = fresh(3)
    const junk = [null, 1, 'x', {}, { a: null }, { a: '__proto__' }, { a: 'build', k: '__proto__' }, { a: 'build', k: 'toString' }, { a: 'reroll', i: 'abc' }, { a: 'gold', g: 'constructor' }, { a: 'swap' }, { a: 'offer', give: 'wood', want: 'rice', n: NaN, m: 1e9 }, { a: 'accept' }, { a: 'no' }]
    for (const phase of ['roll', 'dice', 'gold', 'build']) {
      st.phase = phase; st.dice = ['gold', 'wood', 'wood', 'wood', 'wood']; st.rerolls = 1
      for (const m of junk) for (const p of [A, B, 'ghost']) send(st, p, m)
    }
    expect(E.total(st.goods[A])).toBe(0)
  })
})

describe('screens render in every phase', () => {
  const t = (zh) => zh
  for (const n of [2, 5]) {
    it(`TV, phones and rules with ${n} players`, () => {
      const st = E.create(ids(n), {}, ctx())
      const players = ids(n).map((id, i) => ({ id, name: 'P' + i, avatar: '🐇' }))
      const name = (id) => players.find((p) => p.id === id)?.name || '?'
      const seen = new Set()
      const draw = () => {
        const u = G.pub(st)
        seen.add(st.phase + (st.offer ? '+offer' : ''))
        expect(renderToStaticMarkup(h(G.TV, { v: { players, mg: u }, t, name }))).toContain('灯镇')
        for (const p of [...st.order, 'watcher']) renderToStaticMarkup(h(G.Phone, { pub: { players, mg: u }, me: { pid: p, mg: G.priv(st, p) }, send: () => {}, t }))
      }
      draw()
      const first = st.turn, other = st.order[1]
      rig(['gold', 'rice', 'rice', 'rice', 'wood'], () => send(st, first, { a: 'roll' })); draw()
      send(st, first, { a: 'keep' }); draw()
      send(st, first, { a: 'gold', g: 'wood' }); draw()
      send(st, first, { a: 'offer', give: 'wood', n: 1, want: 'rice', m: 1 }); draw()
      send(st, other, { a: 'no', id: st.offer?.id }); draw()
      for (let i = 0; i < 2000 && st.phase !== 'over'; i++) { for (const p of st.order) { const m = E.botMove(st, p); if (m) { send(st, p, m); if (i < 80) draw() } } }
      draw()
      expect(seen).toContain('over')
      expect(seen).toContain('build+offer')
    })
  }
  it('rules list every build with its cost and points', () => {
    for (const big of [true, false]) {
      const html = renderToStaticMarkup(h(G.Rules, { big }))
      for (const k of E.BUILD_KEYS) expect(html).toContain(E.BUILDS[k].zh)
      for (const face of E.FACES) expect(html).toContain(E.GOOD[face].zh)
    }
  })
})

describe('big tables (6 to 10)', () => {
  it('is offered up to 10, and 2 to 5 keep the old goal and clocks', () => {
    expect([G.min, G.max]).toEqual([2, 10])
    for (const n of [2, 5]) expect([E.targetFor(n), E.clocksFor(n)]).toEqual([15, E.T])
  })
  for (const n of [6, 10]) {
    it(`${n}: goal of 12, shorter clocks, ${n - 1} bridges`, () => {
      const set = []
      const st = E.create(ids(n), {}, { timer: (name, ms) => set.push(ms) })
      expect(set.at(-1)).toBe(E.BIG_T.roll)
      expect([E.targetFor(n), E.bridgesLeft(st)]).toEqual([E.BIG_TARGET, n - 1])
      const who = st.turn
      toBuild(st)
      st.built[who].pavilion = 2; st.built[who].path = 3 // 11 points
      expect(st.final).toBe(false)
      rich(st, who, { wood: 1, brick: 1 })
      send(st, who, { a: 'build', k: 'path' })
      expect([E.points(st, who), st.final]).toEqual([12, true])
    })
    it(`${n} bots finish, with equal turns and a sensible winner`, () => {
      for (let k = 0; k < 8; k++) {
        const st = play(n)
        expect(st.phase).toBe('over')
        expect(st.round).toBeLessThan(E.ROUND_CAP)
        expect(st.turnNo).toBe(st.round * n)
        const top = Math.max(...st.order.map((p) => E.points(st, p)))
        expect([E.points(st, st.winner), top >= E.BIG_TARGET]).toEqual([top, true])
      }
    }, 60000)
    it(`${n}: TV and phones render with a full table`, () => {
      const t = (zh) => zh
      const st = E.create(ids(n), {}, ctx())
      const players = ids(n).map((id, i) => ({ id, name: 'P' + i, avatar: '🐇' }))
      const name = (id) => players.find((p) => p.id === id)?.name || '?'
      // everyone's store is nearly full, so a three-alike spills all over the table
      for (const p of st.order) st.goods[p].wood = E.STORE
      const first = st.turn
      rig(['rice', 'rice', 'rice', 'wood', 'brick'], () => send(st, first, { a: 'roll' }))
      send(st, first, { a: 'keep' })
      const u = G.pub(st)
      const tv = renderToStaticMarkup(h(G.TV, { v: { players, mg: u }, t, name }))
      for (const p of players) expect(tv).toContain(p.name)
      expect(tv).toContain(`先到 ${E.BIG_TARGET} 分`)
      expect(tv).toContain(`${n} 人仓库满`)
      for (const p of st.order) expect(renderToStaticMarkup(h(G.Phone, { pub: { players, mg: u }, me: { pid: p, mg: G.priv(st, p) }, send: () => {}, t }))).toContain(`/${E.BIG_TARGET}`)
    })
  }
})
