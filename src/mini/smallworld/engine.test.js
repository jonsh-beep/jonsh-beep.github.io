import { describe, it, expect } from 'vitest'
import { createElement as h } from 'react'
import { renderToString } from 'react-dom/server'
import * as E from './engine'
import { REGIONS, openFor, isEdge } from './map'
import * as G from './index.jsx'

const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + (i + 1))
const ctx = { isHost: false, now: Date.now(), timer() {} }
const host = { ...ctx, isHost: true }
const bare = () => ({ owner: null, n: 0, declined: false, burrow: false })
const at = (kind) => REGIONS.filter((r) => r.terrain === kind).map((r) => r.id)
const own = (st, pid, r, n = 1, declined = false) => { st.land[r] = { owner: pid, n, declined, burrow: false } }
const seat = (race, power = 'flying') => ({ race, power, burrows: 0, paid: true })
// p1 to move, with a chosen race/power and a clean map
function setup(race = 'ratfolk', power = 'wealthy', hand = 10) {
  const st = E.create(ids(2), {}, ctx)
  st.land = REGIONS.map(bare)
  Object.assign(st.p.p1, { active: seat(race, power), hand })
  Object.assign(st, { phase: 'conquer', die: 0, acted: 0, taken: 0 })
  return st
}

describe('map', () => {
  it('has 25 territories with symmetric borders, fewer for small tables', () => {
    expect(REGIONS).toHaveLength(25)
    for (const r of REGIONS) for (const a of r.adj) expect(REGIONS[a].adj).toContain(r.id)
    expect([2, 3, 4, 5].map((n) => openFor(n).filter(Boolean).length)).toEqual([20, 22, 25, 25])
  })
})

describe('灵境争霸', () => {
  it('creates for 2 and 5 players and rejects other counts', () => {
    for (const n of [2, 5]) {
      const st = E.create(ids(n), {}, ctx)
      expect(st.phase).toBe('pick')
      expect(st.row).toHaveLength(E.ROW_SIZE)
      expect(new Set(st.row.map((c) => c.race)).size).toBe(E.ROW_SIZE)
      expect(Object.values(st.p).every((p) => p.coins === 5)).toBe(true)
    }
    expect(E.create(ids(1), {}, ctx).error).toBeTruthy()
    expect(E.create(ids(6), {}, ctx).error).toBeTruthy()
    expect(E.create(ids(2), { rounds: 10 }, ctx).rounds).toBe(10)
    expect(E.create(ids(2), { rounds: 99 }, ctx).rounds).toBe(8)
  })

  it('charges 1 coin per skipped combo and hands the pile to the taker', () => {
    const st = E.create(ids(2), {}, ctx)
    expect(E.handle(st, 'p1', { a: 'pick', i: 2 }, ctx)).toBeNull()
    expect(st.p.p1.coins).toBe(3)
    expect([st.row[0].coins, st.row[1].coins, st.row[2].coins]).toEqual([1, 1, 0])
    const { race, power } = st.p.p1.active
    expect(st.p.p1.hand).toBe(E.RACES[race].n + E.POWERS[power].n)
    E.onTimer(st, 't', ctx)
    expect(st.turn).toBe('p2')
    E.handle(st, 'p2', { a: 'pick', i: 0 }, ctx)
    expect(st.p.p2.coins).toBe(6)
    const poor = E.create(ids(2), {}, ctx)
    poor.p.p1.coins = 0
    expect(E.handle(poor, 'p1', { a: 'pick', i: 1 }, ctx)).toBeTruthy()
  })

  it('prices attacks by defenders, mountains, trolls and powers', () => {
    const st = setup(), [m] = at('mountain'), [p] = at('plain')
    expect(E.cost(st, 'p1', p)).toBe(2)
    expect(E.cost(st, 'p1', m)).toBe(3)
    st.p.p2.active = seat('troll')
    own(st, 'p2', p, 2)
    expect(E.cost(st, 'p1', p)).toBe(5)
    st.p.p1.active.power = 'commando'
    expect(E.cost(st, 'p1', p)).toBe(4)
    st.p.p1.active.power = 'berserk'; st.die = 3
    expect(E.cost(st, 'p1', p)).toBe(2)
  })

  it('enters from the edge, then spreads to neighbours unless flying', () => {
    const st = setup(), inner = REGIONS.find((r) => st.open[r.id] && !isEdge(r.id, st.open)).id
    expect(E.handle(st, 'p1', { a: 'attack', r: inner }, ctx)).toBeTruthy()
    expect(E.handle(st, 'p1', { a: 'attack', r: 0 }, ctx)).toBeNull()
    expect(E.canReach(st, 'p1', 1)).toBe(true)
    expect(E.canReach(st, 'p1', 18)).toBe(false)
    st.p.p1.active.power = 'flying'
    expect(E.canReach(st, 'p1', 18)).toBe(true)
    expect(E.canReach(st, 'p1', 4)).toBe(false) // closed for two players
  })

  it('returns beaten defenders minus one, except elves and declined races', () => {
    const run = (race, declined) => {
      const st = setup()
      if (declined) st.p.p2.declined = { race }
      else st.p.p2.active = seat(race)
      own(st, 'p2', 0, 3, declined); own(st, 'p2', 18, 1, declined)
      expect(E.handle(st, 'p1', { a: 'attack', r: 0 }, ctx)).toBeNull()
      expect(st.land[0]).toMatchObject({ owner: 'p1', declined: false })
      return st.p.p2.hand
    }
    expect(run('human', false)).toBe(2)
    expect(run('elf', false)).toBe(3)
    expect(run('human', true)).toBe(0)
  })

  it('halfling burrows cannot be attacked', () => {
    const st = setup('halfling', 'wealthy', 12)
    for (const r of [0, 1, 2]) E.handle(st, 'p1', { a: 'attack', r }, ctx)
    expect([0, 1, 2].map((r) => st.land[r].burrow)).toEqual([true, true, false])
    st.p.p2.active = seat('orc')
    expect([E.canReach(st, 'p2', 0), E.canReach(st, 'p2', 2)]).toEqual([false, true])
  })

  it('rolls a die only on a last attack short by at most 3', () => {
    let wins = 0, losses = 0
    for (let k = 0; k < 200; k++) {
      const st = setup('ratfolk', 'wealthy', 1)
      expect(E.targets(st, 'p1').find((x) => x.r === 1)).toMatchObject({ cost: 2, die: true })
      expect(E.handle(st, 'p1', { a: 'attack', r: 1 }, ctx)).toBeNull()
      if (st.land[1].owner === 'p1') wins++
      else losses++
      expect(st.phase === 'conquer' && st.turn === 'p1').toBe(false) // conquering is over either way
    }
    expect(wins).toBeGreaterThan(0)
    expect(losses).toBeGreaterThan(0)
    const st = setup('ratfolk', 'wealthy', 1)
    st.p.p2.active = seat('human')
    own(st, 'p2', 0, 3)
    expect(E.targets(st, 'p1').some((x) => x.r === 0)).toBe(false)
  })

  it('scores one coin per territory plus race and power bonuses', () => {
    const [p1, p2] = at('plain'), [f] = at('forest'), [hill] = at('hill'), [m] = at('mountain')
    const st = setup('human', 'forest', 0)
    for (const r of [p1, p2, f]) own(st, 'p1', r)
    expect(E.income(st, 'p1')).toBe(3 + 2 + 1)
    st.p.p1.declined = { race: 'dwarf' }
    own(st, 'p1', hill, 1, true); own(st, 'p1', m, 1, true)
    expect(E.income(st, 'p1')).toBe(5 + 2 + 1 + 2)
    const rich = setup('ratfolk', 'wealthy', 0)
    rich.p.p1.active.paid = false
    own(rich, 'p1', 0)
    expect(E.income(rich, 'p1')).toBe(8)
    rich.p.p1.active.paid = true
    expect(E.income(rich, 'p1')).toBe(1)
    const trade = setup('orc', 'merchant', 0)
    own(trade, 'p1', 0); trade.taken = 1
    expect(E.income(trade, 'p1')).toBe(3)
  })

  it('decline leaves one grey token per territory and replaces the older declined race', () => {
    const st = setup('elf', 'flying', 0)
    st.p.p1.declined = { race: 'orc' }
    own(st, 'p1', 18, 1, true); own(st, 'p1', 0, 4); own(st, 'p1', 1, 2)
    const coins = st.p.p1.coins
    expect(E.handle(st, 'p1', { a: 'decline' }, ctx)).toBeNull()
    expect(st.land[18].owner).toBeNull()
    expect(st.land[0]).toMatchObject({ owner: 'p1', n: 1, declined: true })
    expect(st.p.p1).toMatchObject({ active: null, declined: { race: 'elf' }, coins: coins + 2 })
    expect(st.turn).toBe('p2')
  })

  it('redeploys spare troops by tapping and musters them next turn', () => {
    const st = setup('ratfolk', 'wealthy', 6)
    E.handle(st, 'p1', { a: 'attack', r: 0 }, ctx)
    E.handle(st, 'p1', { a: 'done' }, ctx)
    expect(st.phase).toBe('deploy')
    expect(E.handle(st, 'p1', { a: 'place', r: 1 }, ctx)).toBeTruthy()
    expect(E.handle(st, 'p1', { a: 'place', r: 0 }, ctx)).toBeNull()
    expect(st.land[0].n).toBe(4) // 3 to take the mountain, plus one
    E.handle(st, 'p1', { a: 'end' }, ctx)
    expect([st.turn, st.land[0].n, st.p.p1.hand]).toEqual(['p2', 6, 0])
    st.turn = 'p2'
    E.handle(st, 'p2', { a: 'pick', i: 0 }, ctx)
    E.handle(st, 'p2', { a: 'done' }, ctx) // nothing held yet, so the turn just passes
    expect([st.turn, st.phase, st.land[0].n, st.p.p1.hand]).toEqual(['p1', 'conquer', 1, 5])
  })

  it('rejects illegal moves', () => {
    const st = E.create(ids(3), {}, ctx)
    for (const msg of [null, {}, { a: 'pick' }, { a: 'pick', i: -1 }, { a: 'pick', i: 99 }, { a: 'attack', r: 0 }, { a: 'done' }, { a: 'next' }]) expect(E.handle(st, 'p1', msg, ctx)).toBeTruthy()
    expect(E.handle(st, 'p2', { a: 'pick', i: 0 }, ctx)).toBeTruthy()
    expect(E.handle(st, 'ghost', { a: 'pick', i: 0 }, ctx)).toBeTruthy()
    E.handle(st, 'p1', { a: 'pick', i: 0 }, ctx)
    expect(E.handle(st, 'p1', { a: 'decline' }, ctx)).toBeTruthy() // not on the turn you picked
    expect(E.handle(st, 'p1', { a: 'attack', r: 999 }, ctx)).toBeTruthy()
    expect(E.handle(st, 'p1', { a: 'place', r: 0 }, ctx)).toBeTruthy()
  })

  it('always finishes: bots, timers and host skips', () => {
    let declines = 0
    for (let game = 0; game < 80; game++) {
      const n = 2 + (game % 4), rounds = 8 + (game % 3)
      const st = E.create(ids(n), { rounds }, ctx)
      for (let steps = 0; st.phase !== 'over' && steps < 3000; steps++) {
        const roll = Math.random()
        if (roll < 0.05) E.onTimer(st, 't', ctx)
        else if (roll < 0.07) expect(E.handle(st, 'p1', { a: 'next' }, host)).toBeNull()
        else {
          const msg = E.botMove(st, st.turn)
          if (msg.a === 'decline') declines++
          expect(E.handle(st, st.turn, msg, ctx)).toBeNull()
        }
        for (const l of st.land) expect(l.owner ? l.n >= 1 : l.n === 0).toBe(true)
        for (const p of Object.values(st.p)) expect(p.hand >= 0 && p.coins >= 0).toBe(true)
      }
      expect(st.phase).toBe('over')
      expect(st.turns).toBe(rounds * n)
      expect(st.order).toContain(st.winner)
      expect(E.pub(st).scores[st.winner]).toBe(Math.max(...Object.values(E.pub(st).scores)))
      expect(E.botMove(st, st.turn)).toBeNull()
    }
    expect(declines).toBeGreaterThan(0)
  })

  it('timers alone finish a game', () => {
    const st = E.create(ids(5), {}, ctx)
    for (let i = 0; i < 40; i++) E.onTimer(st, 't', ctx)
    expect(st.phase).toBe('over')
  })

  it('renders TV, phones and rules through a whole game', () => {
    const list = ids(5), st = E.create(list, {}, ctx), players = list.map((id) => ({ id, name: 'N' + id, avatar: '😎' }))
    const t = (zh) => zh, name = (id) => 'N' + id
    for (let i = 0; i < 600; i++) {
      const mg = E.pub(st)
      expect(renderToString(h(G.TV, { v: { players, mg }, t, name })).length).toBeGreaterThan(200)
      for (const pid of [st.turn, 'p1']) expect(renderToString(h(G.Phone, { pub: { players, mg }, me: { pid, mg: E.priv(st, pid) }, send() {}, t })).length).toBeGreaterThan(200)
      if (st.phase === 'over') break
      E.handle(st, st.turn, E.botMove(st, st.turn), ctx)
    }
    expect(st.phase).toBe('over')
    renderToString(h(G.Rules, { big: true }))
    renderToString(h(G.Settings, { settings: {}, set() {} }))
  })
})
