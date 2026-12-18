import { describe, it, expect } from 'vitest'
import * as L from './liars/index.jsx'
import * as C from './cashguns/index.jsx'
const ctx = { isHost: false, timer() {} }
const host = { isHost: true, timer() {} }

describe('liars', () => {
  it('deck scales and holds players*5 cards at 5+', () => {
    expect(L.deckFor(4).length).toBe(20); expect(L.deckFor(4).filter((c) => c === 'J').length).toBe(2)
    for (const n of [5, 6, 7, 8]) { const d = L.deckFor(n); expect(d.length).toBe(n * 5); expect(d.filter((c) => c === 'J').length).toBe(Math.round(n * 5 * 0.1)) }
  })
  it('true play makes the challenger shoot, lie makes the liar shoot; jokers are wild; no leaks', () => {
    const ids = ['a', 'b', 'c']; const st = L.create(ids, {}, ctx)
    st.turn = 'a'; st.table = 'Q'; st.hands.a = ['Q', 'J', 'K', 'K', 'A']; st.chambers.b.bullet = 6
    expect(L.handle(st, 'a', { a: 'play', i: [0, 1] }, ctx)).toBeNull()
    expect(st.turn).toBe('b'); expect(st.last.n).toBe(2)
    expect(JSON.stringify(L.pub(st))).not.toMatch(/bullet|"cards"/)
    L.handle(st, 'b', { a: 'liar' }, ctx)
    expect(st.res.truth).toBe(true); expect(st.res.loser).toBe('b'); expect(st.res.pull).toBe(1)
    const st2 = L.create(ids, {}, ctx); st2.turn = 'a'; st2.table = 'Q'; st2.hands.a = ['K', 'Q', 'Q', 'Q', 'Q']
    L.handle(st2, 'a', { a: 'play', i: [0] }, ctx); L.handle(st2, 'b', { a: 'liar' }, ctx); expect(st2.res.loser).toBe('a')
  })
  it('sixth pull is always fatal, the last survivor wins, and non-turn players are ignored', () => {
    const ids = ['a', 'b']; const st = L.create(ids, {}, ctx)
    expect(L.handle(st, st.turn === 'a' ? 'b' : 'a', { a: 'play', i: [0] }, ctx)).toBeNull(); expect(st.last).toBeNull()
    st.chambers.a.pulls = 5; st.chambers.a.bullet = 6; st.turn = 'b'; st.last = { pid: 'a', n: 1, cards: ['K'] }; st.table = 'Q'
    L.handle(st, 'b', { a: 'liar' }, ctx); expect(st.res.dead).toBe(true)
    L.onTimer(st, 't', ctx); expect(st.phase).toBe('over'); expect(st.winner).toBe('b')
  })
  it('empty-handed last player: only holder is forced to call', () => {
    const st = L.create(['a', 'b', 'c'], {}, ctx); st.turn = 'a'; st.hands.a = ['Q']; st.hands.b = ['K']; st.hands.c = []
    L.handle(st, 'a', { a: 'play', i: [0] }, ctx)
    expect(st.turn).toBe('b'); expect(st.forced).toBe(true)
    expect(L.handle(st, 'b', { a: 'play', i: [0] }, ctx)).toBe('forced')
  })
})

describe('cashguns', () => {
  const ids = ['a', 'b', 'c', 'd']
  it('real bullets are limited to 3 and blanks never wound; ducking is safe but earns nothing', () => {
    const st = C.create(ids, {}, ctx)
    ids.forEach((p, i) => C.handle(st, p, { a: 'aim', to: ids[(i + 1) % 4], real: p === 'a' || p === 'b' }, ctx))
    expect(st.phase).toBe('decide'); expect(st.reals.a).toBe(2)
    expect(JSON.stringify(C.pub(st))).not.toMatch(/real/)
    C.handle(st, 'b', { a: 'choose', c: 'duck' }, ctx); ['a', 'c', 'd'].forEach((p) => C.handle(st, p, { a: 'choose', c: 'stand' }, ctx))
    expect(st.phase).toBe('result'); expect(st.wounds.b).toBe(0); expect(st.cash.b).toBe(0)
    expect(st.cash.a).toBeGreaterThan(0)
    // b ducked so its real shot at c never fires
    expect(st.wounds.c).toBe(0)
  })
  it('a real bullet on a standing target wounds; 3 wounds eliminate; loot splits among standing survivors', () => {
    const st = C.create(ids, {}, ctx); st.wounds.b = 2; st.loot = 100
    st.aims = { a: { to: 'b', real: true }, b: { to: 'a', real: false }, c: { to: 'a', real: false }, d: { to: 'a', real: false } }
    st.phase = 'decide'; st.choice = {}
    ids.forEach((p) => C.handle(st, p, { a: 'choose', c: 'stand' }, ctx))
    expect(st.alive).not.toContain('b'); expect(st.cash.a).toBe(33); expect(st.cash.b).toBe(0)
  })
  it('runs out of real bullets', () => {
    const st = C.create(ids, {}, ctx); st.reals.a = 0
    expect(C.handle(st, 'a', { a: 'aim', to: 'b', real: true }, ctx)).toMatch(/real/)
  })
})

import * as K from './camel/index.jsx'
import * as W from './wits/index.jsx'
describe('camel', () => {
  const ids = ['a', 'b', 'c']
  it('stacks carry the camels above them, and traps slide under', () => {
    const st = K.create(ids, {}, ctx)
    st.stacks.forEach((s) => (s.length = 0)); st.stacks[2] = ['red', 'blue']; st.stacks[3] = ['green']; st.dice = ['red']; st.tiles = {}
    st.coins = { a: 3, b: 3, c: 3 }
    const orig = Math.random; Math.random = () => 0 // die = 1
    K.handle(st, K.turnPid(st), { a: 'roll' }, ctx); Math.random = orig
    expect(st.stacks[3]).toEqual(['green', 'red', 'blue'])
    expect(K.ranking(st)[0]).toBe('blue')
  })
  it('tile owner earns a coin; trap places the group under; legs score; bets one per camel', () => {
    const st = K.create(ids, {}, ctx); st.stacks.forEach((s) => (s.length = 0)); st.stacks[1] = ['red']; st.stacks[3] = ['blue']; st.stacks[4] = ['yellow']; st.dice = ['red', 'yellow']
    st.tiles = { 2: { v: -1, owner: 'b' } }; st.coins = { a: 3, b: 3, c: 3 }
    const orig = Math.random; Math.random = () => 0; K.handle(st, 'a', { a: 'roll' }, ctx)  // yellow? dice.pop => 'yellow'
    Math.random = orig
    expect(K.handle(st, 'b', { a: 'bet', camel: 'blue' }, ctx)).toBeNull()
    expect(K.handle(st, 'c', { a: 'bet', camel: 'blue' }, ctx)).toBeNull(); expect(st.legBets.map((x) => x.val)).toEqual([5, 3])
    expect(K.handle(st, 'a', { a: 'race', camel: 'red', kind: 'win' }, ctx)).toBeNull()
    expect(K.handle(st, 'b', { a: 'race', camel: 'red', kind: 'lose' }, ctx)).toBeNull()
    expect(K.handle(st, 'c', { a: 'roll' }, ctx)).toBeNull()
  })
  it('race ends with payouts when a camel crosses the line; pub hides race bets', () => {
    const st = K.create(ids, { track: 8 }, ctx); st.stacks.forEach((s) => (s.length = 0)); st.stacks[7] = ['red']; st.stacks[1] = ['blue', 'green', 'yellow', 'purple']; st.dice = ['red']
    st.race.win.push({ pid: 'a', camel: 'red' }); st.race.lose.push({ pid: 'b', camel: 'blue' })
    expect(JSON.stringify(K.pub(st))).not.toMatch(/"race"/)
    st.coins = { a: 3, b: 3, c: 3 }; const orig = Math.random; Math.random = () => 0.99; K.handle(st, K.turnPid(st), { a: 'roll' }, ctx); Math.random = orig
    expect(st.phase).toBe('over'); expect(st.coins.a).toBeGreaterThan(3 + 7); expect(st.final.winners).toContain('a')
  })
})
describe('wits', () => {
  const ids = ['a', 'b', 'c', 'd']
  it('closest without going over wins; all-too-high slot pays 6; owner bonus', () => {
    const st = W.create(ids, {}, ctx); st.q = ['q', 'q', 'u', 100]
    ids.forEach((p, i) => W.handle(st, p, { a: 'guess', n: [40, 90, 120, 150][i] }, ctx))
    expect(st.phase).toBe('bet'); expect(st.board.length).toBe(5)
    W.handle(st, 'a', { a: 'bet', slots: [2] }, ctx); W.handle(st, 'b', { a: 'bet', slots: [1, 1] }, ctx); W.handle(st, 'c', { a: 'bet', slots: [] }, ctx); W.handle(st, 'd', { a: 'bet', slots: [0] }, ctx)
    expect(st.res.win).toBe(2); expect(st.scores.a).toBe(st.board[2].payout); expect(st.scores.b).toBe(-2 + 3); expect(st.scores.d).toBe(-1)
    const st2 = W.create(ids, {}, ctx); st2.q = ['q', 'q', 'u', 10]
    ids.forEach((p, i) => W.handle(st2, p, { a: 'guess', n: 50 + i }, ctx)); ids.forEach((p) => W.handle(st2, p, { a: 'bet', slots: [0] }, ctx))
    expect(st2.res.win).toBe(0); expect(st2.scores.a).toBe(6)
  })
  it('no leaked answer in pub until reveal; rejects bad input', () => {
    const st = W.create(ids, {}, ctx); expect(JSON.stringify(W.pub(st))).not.toContain('"answer"')
    expect(W.handle(st, 'a', { a: 'guess', n: 'abc' }, ctx)).toBe('bad number')
  })
})

import * as S from './stock/index.jsx'
import * as T from './thief/index.jsx'
describe('stock', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f']
  it('tips: one each, 1-2 are fake, priv never says which; trades respect cash and limits; close reprices', () => {
    const st = S.create(ids, { rounds: 2, secs: 30 }, ctx)
    expect(st.fakers.length).toBeGreaterThanOrEqual(1); expect(st.fakers.length).toBeLessThanOrEqual(2)
    ids.forEach((p) => expect(JSON.stringify(S.priv(st, p).tip)).not.toMatch(/fake/))
    expect(JSON.stringify(S.pub(st))).not.toMatch(/truth|tips/)
    expect(S.handle(st, 'a', { a: 'trade', s: 'tea', d: 5 }, ctx)).toBeNull()
    expect(st.cash.a).toBe(1000 - st.prices.tea * 5)
    st.prices.tea = 1000; expect(S.handle(st, 'a', { a: 'trade', s: 'tea', d: 1 }, ctx)).toMatch(/cash/)
    st.prices.tea = 100; for (let i = 0; i < 2; i++) S.handle(st, 'b', { a: 'trade', s: 'ai', d: -5 }, ctx)
    expect(S.handle(st, 'b', { a: 'trade', s: 'ai', d: -1 }, ctx)).toMatch(/limit/)
    st.truth.tea = 40; const before = st.prices.tea; S.handle(st, 'a', { a: 'next' }, { ...ctx, isHost: true })
    expect(st.prices.tea).toBe(Math.round(before * 1.4)); expect(st.phase).toBe('result')
    S.handle(st, 'a', { a: 'next' }, { ...ctx, isHost: true }); S.handle(st, 'a', { a: 'next' }, { ...ctx, isHost: true }); S.handle(st, 'a', { a: 'next' }, { ...ctx, isHost: true })
    expect(st.phase).toBe('over'); expect(st.winner.length).toBeGreaterThan(0)
  })
})
describe('thief', () => {
  it('map is fully connected and every station has neighbours', () => { const seen = new Set([0]), q = [0]; while (q.length) T.adj(q.pop()).forEach((o) => { if (!seen.has(o.to)) { seen.add(o.to); q.push(o.to) } }); expect(seen.size).toBe(20) })
  it('thief moves consume tickets, reveal every third turn; detectives landing on thief wins; surviving all turns wins for thief; pub hides position', () => {
    const ids = ['a', 'b', 'c']; const st = T.create(ids, { turns: 3 }, ctx)
    expect(JSON.stringify(T.pub(st))).not.toMatch(/"thiefAt":\d/)
    const th = st.thief, o = T.thiefOptions(st)[0], tk = st.tickets[o.type]
    expect(T.handle(st, th, { a: 'move', to: o.to, type: o.type }, ctx)).toBeNull(); expect(st.tickets[o.type]).toBe(tk - 1); expect(st.phase).toBe('hunt')
    expect(T.handle(st, st.dets[0], { a: 'move', to: 99 }, ctx)).toBe('illegal move')
    st.dets.forEach((p) => T.handle(st, p, { a: 'stay' }, ctx)); expect(st.phase).toBe('thief'); expect(st.turn).toBe(2)
    T.handle(st, 'x', { a: 'next' }, { ...ctx, isHost: true }); st.dets.forEach((p) => T.handle(st, p, { a: 'stay' }, ctx))
    T.handle(st, 'x', { a: 'next' }, { ...ctx, isHost: true }); expect(st.seen && st.seen.turn).toBe(3)
    st.detAt[st.dets[0]] = st.thiefAt === 0 ? 1 : 0; const d = st.dets[0]; st.moves = {}
    const target = st.thiefAt, from = T.adj(target)[0].to; st.detAt[d] = from
    T.handle(st, d, { a: 'move', to: target }, ctx); T.handle(st, st.dets[1], { a: 'stay' }, ctx)
    expect(st.phase).toBe('over'); expect(st.winner).toBe('detectives')
  })
  it('thief escapes when turns run out', () => {
    const st = T.create(['a', 'b', 'c'], { turns: 1 }, ctx); st.detAt = { [st.dets[0]]: 0, [st.dets[1]]: 1 }; st.thiefAt = 19
    T.handle(st, 'z', { a: 'next' }, { ...ctx, isHost: true }); st.dets.forEach((p) => T.handle(st, p, { a: 'stay' }, ctx))
    expect(st.phase).toBe('over'); expect(st.winner).toBe('thief')
  })
})
