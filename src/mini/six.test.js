import { describe, it, expect } from 'vitest'
import * as N from './ninja/engine'
import * as D from './dixit/engine'
import * as C from './cabo/engine'
import * as W from './wonders/engine'
import * as V from './everdell/engine'
import * as I from './istanbul/engine'

const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + (i + 1))
const ctx = { isHost: false, now: Date.now(), timer() {} }

describe('影阁夜宴', () => {
  it('splits houses evenly, with a ronin for odd counts', () => {
    const st = N.create(ids(7), {}, ctx), f = Object.values(st.role).map((r) => r.f)
    expect([f.filter((x) => x === 'lotus').length, f.filter((x) => x === 'crane').length, f.filter((x) => x === 'ronin').length]).toEqual([3, 3, 1])
    expect(Object.values(st.hand).every((h) => h.length === 3)).toBe(true)
  })
  it('drafts two cards, passing left between picks', () => {
    const st = N.create(ids(4), {}, ctx), first = [...st.hand.p1]
    st.order.forEach((p) => N.handle(st, p, { a: 'pick', i: 0 }, ctx))
    expect(st.hand.p2).toEqual(first.slice(1))
    st.order.forEach((p) => N.handle(st, p, { a: 'pick', i: 0 }, ctx))
    expect(st.phase).not.toBe('draft')
  })
  it('gives the night to the house with the best surviving rank', () => {
    const role = { a: { f: 'lotus', r: 1 }, b: { f: 'crane', r: 1 }, c: { f: 'lotus', r: 2 }, d: { f: 'crane', r: 2 } }, order = ['a', 'b', 'c', 'd']
    expect(N.houseWinner(role, { a: true, b: false, c: true, d: true }, order)).toBe('lotus')
    expect(N.houseWinner(role, { a: false, b: false, c: false, d: true }, order)).toBe('crane')
    expect(N.houseWinner(role, { a: true, b: true, c: false, d: true }, order)).toBe('crane') // equal bests: next survivor decides
  })
  it('a guard blocks one assassination', () => {
    const st = N.create(ids(4), {}, ctx)
    st.phase = 'act'; st.act = { pid: 'p1', type: 'assassin' }; st.stage = 3; st.queue = ['p1']; st.cards = { p1: ['assassin', 'assassin'], p2: ['guard'], p3: [], p4: [] }
    expect(N.handle(st, 'p1', { a: 'act', to: 'p2' }, ctx)).toBeNull()
    expect(st.alive.p2).toBe(true)
    expect(st.cards.p2).toEqual([])
  })
})

describe('灵境画语', () => {
  const setup = () => { const st = D.create(ids(4), {}, ctx); D.handle(st, 'p1', { a: 'clue', card: st.hands.p1[0], text: '梦' }, ctx); ['p2', 'p3', 'p4'].forEach((p) => D.handle(st, p, { a: 'pick', card: st.hands[p][0] }, ctx)); return st }
  it('gives others +2 and the storyteller nothing when everyone guesses right', () => {
    const st = setup(), si = st.table.findIndex((e) => e.card === st.story)
    ;['p2', 'p3', 'p4'].forEach((p) => D.handle(st, p, { a: 'vote', i: si }, ctx))
    expect(st.gain).toEqual({ p1: 0, p2: 2, p3: 2, p4: 2 })
  })
  it('never lets you vote for your own card or shows owners early', () => {
    const st = setup(), own = st.table.findIndex((e) => e.owners.includes('p2'))
    expect(D.handle(st, 'p2', { a: 'vote', i: own }, ctx)).toBeTruthy()
    expect(JSON.stringify(D.pub(st))).not.toContain('owners')
  })
  it('scores 3 for a right guess and +1 per player fooled', () => {
    const st = D.create(ids(4), {}, ctx)
    st.story = 0; st.table = [{ card: 0, owners: ['p1'] }, { card: 1, owners: ['p2'] }, { card: 2, owners: ['p3'] }, { card: 3, owners: ['p4'] }]
    st.votes = { p2: 0, p3: 1, p4: 1 }
    expect(D.score(st).gain).toEqual({ p1: 3, p2: 5, p3: 0, p4: 0 })
  })
})

describe('组队开溜', () => {
  it('only allows 4 or 6 players and pairs them into teams', () => {
    expect(C.create(ids(5), {}, ctx).error).toBeTruthy()
    expect(C.create(ids(4), {}, ctx).teams).toBe(2)
    expect(C.create(ids(6), {}, ctx).teams).toBe(3)
  })
  it('penalises a caller whose team is not lowest', () => {
    expect(C.settle([20, 15], 0)).toEqual({ total: [30, 15], penalised: true, winners: [1] })
    expect(C.settle([10, 15], 0)).toEqual({ total: [10, 15], penalised: false, winners: [0] })
  })
  it('shows only the two bottom cards at the start, and gives everyone one last turn', () => {
    const st = C.create(ids(4), {}, ctx)
    expect(Object.keys(st.known.p1)).toHaveLength(2)
    expect(C.priv(st, 'p1').bottom).toHaveLength(2)
    expect(C.pub(st).cards).toBeNull()
    C.onTimer(st, 't', ctx)
    C.handle(st, 'p1', { a: 'call' }, ctx)
    for (const p of ['p2', 'p3', 'p4']) { expect(st.turn).toBe(p); C.handle(st, p, { a: 'draw', from: 'deck' }, ctx); C.onTimer(st, 't', ctx) }
    expect(st.phase).toBe('reveal')
  })
})

describe('七灵古都', () => {
  it('buys what you lack from a neighbour at 2 coins, or not at all', () => {
    const st = W.create(ids(3), {}, ctx)
    st.city.p1.base = 'wood'; st.city.p2.base = 'stone'; st.city.p3.base = 'silk'
    expect(W.price(st, 'p1', { wood: 1 }).total).toBe(0)
    expect(W.price(st, 'p1', { stone: 1 }).total).toBe(2)
    expect(W.price(st, 'p1', { jade: 1 })).toBeNull()
  })
  it('scores science as squares plus 7 per set', () => {
    const city = { base: 'wood', built: ['herb', 'study', 'works', 'academy'], stage: 0, coins: 7, mil: 2 }
    expect(W.scoreOf(city).science).toBe(4 + 1 + 1 + 7)
    expect(W.scoreOf(city).coins).toBe(2)
  })
})

describe('妖灵幽谷', () => {
  it('lets a critter in free once when its building is there', () => {
    const st = Object.assign(V.create(ids(2), {}, ctx), { line: ids(2), after: ids(2), turn: 'p1' })
    st.city.p1 = [{ uid: 900, k: 'mine' }]; st.hand.p1 = [{ uid: 901, k: 'mole' }, { uid: 902, k: 'mole' }]
    expect(V.handle(st, 'p1', { a: 'play', from: 'hand', uid: 901 }, ctx)).toBeNull()
    expect(V.freeBuilding(st, 'p1', { k: 'mole' })).toBeNull()
  })
  it('a new season returns workers, adds one and pays production', () => {
    const st = Object.assign(V.create(ids(2), {}, ctx), { line: ids(2), after: ids(2), turn: 'p1' })
    st.city.p1 = [{ uid: 900, k: 'farm' }]; st.placed.p1 = ['timber', 'resin']
    V.handle(st, 'p1', { a: 'season' }, ctx)
    expect([st.season.p1, st.workers.p1, st.placed.p1.length, st.res.p1.berry]).toEqual([1, 3, 0, 1])
  })
})

describe('灵市跑商', () => {
  it('moves only 1-2 stalls and recalls assistants at the fountain', () => {
    const st = I.create(ids(2), {}, ctx), home = st.grid.indexOf('fountain')
    expect(I.moves(st, 'p1').every((i) => I.distance(home, i) >= 1 && I.distance(home, i) <= 2)).toBe(true)
    const to = I.moves(st, 'p1')[0]
    I.handle(st, 'p1', { a: 'move', to }, ctx)
    expect(st.p.p1.drops).toEqual([to])
    expect(st.p.p1.stack).toBe(3)
  })
})
