import { describe, it, expect } from 'vitest'
import * as E from './engine'
import { SLOT_AT } from './cards'

const ctx = { isHost: false, timer() {} }
const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + (i + 1))
// two players: p1 defends, p2 attacks, standing at the first prep
function duel() {
  const st = E.create(ids(2), {}, ctx)
  E.handle(st, 'p1', { a: 'side', side: 'def' }, ctx)
  E.handle(st, 'p2', { a: 'side', side: 'atk' }, ctx)
  return st
}
const clash = (st) => { E.handle(st, 'p1', { a: 'ready' }, ctx); E.handle(st, 'p2', { a: 'ready' }, ctx); let guard = 0; while (st.phase === 'clash' && guard++ < 400) E.tick(st, ctx) }

describe('lane siege', () => {
  it('gives one lane per player, between 3 and 10, and keeps the teams even', () => {
    expect([2, 3, 6, 10].map((n) => E.create(ids(n), {}, ctx).lanes)).toEqual([3, 3, 6, 10])
    const st = E.create(ids(4), {}, ctx)
    E.handle(st, 'p1', { a: 'side', side: 'atk' }, ctx); E.handle(st, 'p2', { a: 'side', side: 'atk' }, ctx)
    expect(E.handle(st, 'p3', { a: 'side', side: 'atk' }, ctx)).toBeTruthy()
    E.onTimer(st, 't', ctx)
    expect([E.teamOf(st, 'def').length, E.teamOf(st, 'atk').length, st.phase]).toEqual([2, 2, 'prep'])
  })
  it('builds, upgrades, sells and queues with each player’s own coins', () => {
    const st = duel(), had = st.coins.p1, has = st.coins.p2
    expect(E.handle(st, 'p1', { a: 'build', lane: 0, slot: 1, kind: 'pulse' }, ctx)).toBeNull()
    expect(E.handle(st, 'p1', { a: 'up', lane: 0, slot: 1 }, ctx)).toBeNull()
    expect(st.coins.p1).toBe(had - 80)
    expect(E.handle(st, 'p1', { a: 'sell', lane: 0, slot: 1 }, ctx)).toBeNull()
    expect(st.coins.p1).toBe(had - 80 + 56)
    E.handle(st, 'p2', { a: 'queue', lane: 1, kind: 'bruiser' }, ctx)
    expect([st.coins.p2, st.queue.length]).toEqual([has - 45, 1])
    E.handle(st, 'p2', { a: 'undo' }, ctx)
    expect([st.coins.p2, st.queue.length]).toEqual([has, 0])
    expect(E.handle(st, 'p2', { a: 'build', lane: 0, slot: 0, kind: 'pulse' }, ctx)).toBeTruthy()
  })
  it('gives a teammate their own share back when a tower they upgraded is sold', () => {
    const st = E.create(ids(4), {}, ctx)
    E.onTimer(st, 't', ctx)
    const [a, b] = E.teamOf(st, 'def')
    st.coins[a] = st.coins[b] = 100
    E.handle(st, a, { a: 'build', lane: 0, slot: 0, kind: 'pulse' }, ctx)
    E.handle(st, b, { a: 'up', lane: 0, slot: 0 }, ctx)
    E.handle(st, a, { a: 'sell', lane: 0, slot: 0 }, ctx)
    expect([st.coins[a], st.coins[b]]).toEqual([88, 88])
  })
  it('keeps the attack queue off the TV and the defenders’ phones', () => {
    const st = duel()
    E.handle(st, 'p2', { a: 'queue', lane: 1, kind: 'bruiser' }, ctx)
    expect(E.priv(st, 'p1').queue).toEqual([])
    expect(E.priv(st, 'p2').queue).toHaveLength(1)
    expect(E.pub(st).queue).toBeUndefined()
  })
  it('lets troops through an empty lane to damage the core, and pays the sender', () => {
    const st = duel(), core = st.core
    E.handle(st, 'p2', { a: 'queue', lane: 0, kind: 'runner' }, ctx)
    clash(st)
    expect(st.phase).toBe('pay')
    expect(st.core).toBe(core - 3)
    expect(st.book.some((e) => e.p === 'p2' && e.n === 6)).toBe(true)
  })
  it('lets towers stop troops and pays the bounty to the builder', () => {
    const st = duel(), core = st.core
    for (const slot of [0, 1, 2]) E.handle(st, 'p1', { a: 'build', lane: 0, slot, kind: 'pulse' }, ctx)
    E.handle(st, 'p2', { a: 'queue', lane: 0, kind: 'runner' }, ctx)
    clash(st)
    expect([st.core, st.stats.p1.kills]).toEqual([core, 1])
  })
  it('a barricade holds troops short of its slot and a saboteur silences towers', () => {
    const st = duel()
    E.handle(st, 'p1', { a: 'build', lane: 0, slot: 1, kind: 'wall' }, ctx)
    E.handle(st, 'p2', { a: 'queue', lane: 0, kind: 'runner' }, ctx)
    E.handle(st, 'p1', { a: 'ready' }, ctx); E.handle(st, 'p2', { a: 'ready' }, ctx)
    for (let i = 0; i < 30; i++) E.tick(st, ctx)
    expect(st.units[0].x).toBeCloseTo(SLOT_AT[1] - 0.035)
    const s2 = duel()
    E.handle(s2, 'p1', { a: 'build', lane: 0, slot: 0, kind: 'pulse' }, ctx)
    E.handle(s2, 'p2', { a: 'queue', lane: 0, kind: 'sapper' }, ctx)
    E.handle(s2, 'p1', { a: 'ready' }, ctx); E.handle(s2, 'p2', { a: 'ready' }, ctx)
    let silenced = false
    for (let i = 0; i < 40 && s2.phase === 'clash'; i++) { E.tick(s2, ctx); silenced ||= s2.towers[0].off > 0 }
    expect(silenced).toBe(true)
  })
  it('allows one command per attacker per clash', () => {
    const st = duel()
    E.handle(st, 'p2', { a: 'queue', lane: 0, kind: 'bruiser' }, ctx)
    E.handle(st, 'p1', { a: 'ready' }, ctx); E.handle(st, 'p2', { a: 'ready' }, ctx)
    E.tick(st, ctx)
    expect(E.handle(st, 'p2', { a: 'nudge', lane: 0, kind: 'shield' }, ctx)).toBeNull()
    expect(st.units[0].shield).toBe(60)
    expect(E.handle(st, 'p2', { a: 'nudge', lane: 0, kind: 'rally' }, ctx)).toBeTruthy()
  })
  it('writes each round’s earnings into the history once', () => {
    const st = duel()
    st.round = st.rounds
    E.handle(st, 'p2', { a: 'queue', lane: 0, kind: 'runner' }, ctx)
    clash(st)
    E.onTimer(st, 't', ctx)
    expect(st.phase).toBe('over')
    expect(st.book.filter((e) => e.p === 'p2' && e.n === 6)).toHaveLength(1)
  })
  it('finishes every computer match with a winner at every table size', () => {
    for (let n = 2; n <= 10; n++) {
      const st = E.create(ids(n), {}, ctx)
      let steps = 0, beat = 0
      while (st.phase !== 'over' && steps++ < 20000) {
        let acted = false
        if (st.phase !== 'clash' || beat++ % 6 === 0) for (const p of st.order) { const m = E.botMove(st, p); if (m) { expect(E.handle(st, p, m, ctx)).toBeNull(); acted = true } }
        if (!acted || st.phase === 'clash') E.onTimer(st, 't', ctx)
      }
      expect([n, st.phase]).toEqual([n, 'over'])
      expect(['def', 'atk']).toContain(st.winner)
    }
  })
})
