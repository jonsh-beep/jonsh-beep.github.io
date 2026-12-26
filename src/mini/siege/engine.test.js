import { describe, it, expect } from 'vitest'
import * as E from './engine'
import { slotX, TEAMS } from './cards'

const ctx = { isHost: false, timer() {} }
const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + (i + 1))
// p1 is red, p2 is blue, standing at the first preparation with plenty of coins
function duel(coins = 1000) {
  const st = E.create(ids(2), {}, ctx)
  E.handle(st, 'p1', { a: 'team', team: 'red' }, ctx)
  E.handle(st, 'p2', { a: 'team', team: 'blue' }, ctx)
  st.coins.p1 = st.coins.p2 = coins
  return st
}
const start = (st) => { E.handle(st, 'p1', { a: 'ready' }, ctx); E.handle(st, 'p2', { a: 'ready' }, ctx) }
const run = (st, ticks = 400) => { const round = st.round; for (let i = 0; i < ticks && st.phase === 'clash' && st.round === round; i++) E.tick(st, ctx) }
const build = (st, p, lane, slot, kind) => expect(E.handle(st, p, { a: 'build', lane, slot, kind }, ctx)).toBeNull()
const send = (st, p, lane, kind) => expect(E.handle(st, p, { a: 'send', lane, kind }, ctx)).toBeNull()

describe('lane siege', () => {
  it('gives one lane per player, between 3 and 10, and keeps the teams even', () => {
    expect([2, 3, 6, 10].map((n) => E.create(ids(n), {}, ctx).lanes)).toEqual([3, 3, 6, 10])
    const st = E.create(ids(4), {}, ctx)
    E.handle(st, 'p1', { a: 'team', team: 'red' }, ctx); E.handle(st, 'p2', { a: 'team', team: 'red' }, ctx)
    expect(E.handle(st, 'p3', { a: 'team', team: 'red' }, ctx)).toBeTruthy()
    E.onTimer(st, 't', ctx)
    expect([E.teamOf(st, 'red').length, E.teamOf(st, 'blue').length, st.phase]).toEqual([2, 2, 'prep'])
  })
  it('lets every player both build and send, and waits until all are done', () => {
    const st = duel()
    build(st, 'p1', 0, 0, 'pulse'); send(st, 'p1', 1, 'runner')
    build(st, 'p2', 0, 0, 'pulse'); send(st, 'p2', 1, 'runner')
    E.handle(st, 'p1', { a: 'ready' }, ctx)
    expect(st.phase).toBe('prep')
    E.handle(st, 'p1', { a: 'ready', on: false }, ctx)
    E.handle(st, 'p2', { a: 'ready' }, ctx)
    expect(st.phase).toBe('prep')
    E.handle(st, 'p1', { a: 'ready' }, ctx)
    expect(st.phase).toBe('clash')
  })
  it('lets computer players finish as soon as every person is done', () => {
    const st = E.create(['ann', 'bot-1', 'bot-2', 'bot-3'], {}, ctx)
    E.onTimer(st, 't', ctx)
    E.handle(st, 'ann', { a: 'ready' }, ctx)
    expect(st.phase).toBe('clash')
  })
  it('treats both teams the same', () => {
    const st = duel()
    // mirror images of each other: red attacks lane 1, blue attacks lane 2
    build(st, 'p1', 1, 2, 'pulse'); build(st, 'p2', 0, 2, 'pulse')
    send(st, 'p1', 0, 'bruiser'); send(st, 'p2', 1, 'bruiser')
    start(st)
    run(st)
    expect(st.core.red).toBe(st.core.blue)
    expect(st.core.red).toBeLessThan(st.coreMax)
  })
  it('makes troops that meet on a lane fight each other', () => {
    const st = duel()
    send(st, 'p1', 0, 'bruiser'); send(st, 'p2', 0, 'runner')
    start(st)
    run(st)
    expect([st.stats.p1.kills, st.stats.p2.dmg]).toEqual([1, 0])
    expect(st.stats.p1.dmg).toBe(10)
  })
  it('lets troops raze buildings and pays their sender', () => {
    const st = duel()
    build(st, 'p2', 0, 2, 'mint')
    send(st, 'p1', 0, 'bruiser')
    start(st)
    run(st)
    expect(st.builds).toHaveLength(0)
    expect(st.stats.p1.razed).toBe(1)
    expect(st.book.some((e) => e.p === 'p1' && e.n === 32 && e.why[0] === '拆掉敌方建筑')).toBe(true)
  })
  it('marches free troops out of a camp every round, and pays a treasury', () => {
    const st = duel()
    build(st, 'p1', 2, 0, 'campRunner'); build(st, 'p1', 1, 0, 'mint')
    const core = st.core.blue
    start(st); run(st)
    expect([st.core.blue, st.round]).toEqual([core - 3, 2])
    expect(st.book.some((e) => e.p === 'p1' && e.why[0] === '聚宝箱' && e.n === 30)).toBe(true)
    start(st); run(st)
    expect(st.core.blue).toBe(core - 6)
  })
  it('upgrades troops and buildings, and auras make a lane stronger', () => {
    const st = duel()
    expect(E.handle(st, 'p1', { a: 'train', kind: 'runner' }, ctx)).toBeNull()
    expect([st.troops.p1.runner, st.coins.p1]).toEqual([2, 955])
    send(st, 'p1', 0, 'runner')
    build(st, 'p1', 0, 0, 'drum')
    start(st)
    expect(st.units[0].max).toBe(61)
    const plain = duel(); send(plain, 'p1', 0, 'runner'); start(plain)
    for (let i = 0; i < 20; i++) { E.tick(st, ctx); E.tick(plain, ctx) }
    expect(st.units[0].x).toBeGreaterThan(plain.units[0].x)
  })
  it('gives a teammate their own share back when something they upgraded is sold', () => {
    const st = E.create(ids(4), {}, ctx)
    E.onTimer(st, 't', ctx)
    const [a, b] = E.teamOf(st, 'red')
    st.coins[a] = st.coins[b] = 100
    build(st, a, 0, 0, 'pulse')
    E.handle(st, b, { a: 'up', lane: 0, slot: 0 }, ctx)
    E.handle(st, a, { a: 'sell', lane: 0, slot: 0 }, ctx)
    expect([st.coins[a], st.coins[b]]).toEqual([88, 88])
  })
  it('keeps a team’s queue from the other team and from the TV', () => {
    const st = duel()
    send(st, 'p1', 1, 'bruiser')
    expect(E.priv(st, 'p2').queue).toEqual([])
    expect(E.priv(st, 'p1').queue).toHaveLength(1)
    expect(E.pub(st).queue).toBeUndefined()
  })
  it('holds troops at a barricade until they break it', () => {
    const st = duel()
    build(st, 'p2', 0, 2, 'wall')
    send(st, 'p1', 0, 'runner')
    start(st)
    for (let i = 0; i < 45; i++) E.tick(st, ctx)
    expect(st.units[0].x).toBeCloseTo(slotX('blue', 2) - 0.03)
  })
  it('finishes every computer match at every table size', () => {
    for (let n = 2; n <= 10; n++) {
      const st = E.create(ids(n), {}, ctx)
      let steps = 0, beat = 0
      while (st.phase !== 'over' && steps++ < 30000) {
        let acted = false
        if (st.phase !== 'clash' || beat++ % 6 === 0) for (const p of st.order) { const m = E.botMove(st, p); if (m) { expect(E.handle(st, p, m, ctx)).toBeNull(); acted = true } }
        if (!acted || st.phase === 'clash') E.onTimer(st, 't', ctx)
      }
      expect([n, st.phase]).toEqual([n, 'over'])
      expect([...TEAMS, 'draw']).toContain(st.winner)
    }
  })
})
