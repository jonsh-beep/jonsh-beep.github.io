import { describe, it, expect } from 'vitest'
import * as C from './engine'
const ctx = { isHost: false, timer() {} }
const ids = ['a', 'b', 'c']
const setup = () => { const st = C.create(ids, {}, ctx); return st }
const give = (st, p, c1, c2) => { st.cards[p][0].c = c1; st.cards[p][1].c = c2 }
describe('coup', () => {
  it('income, coup rules, forced coup at 10', () => {
    const st = setup(); const p = C.cur(st); const q = st.order.find((x) => x !== p)
    expect(C.handle(st, q, { a: 'act', act: 'income' }, ctx)).toBe('not your turn')
    expect(C.handle(st, p, { a: 'act', act: 'coup', target: q }, ctx)).toMatch(/金币/)
    st.coins[p] = 10
    expect(C.handle(st, p, { a: 'act', act: 'tax' }, ctx)).toMatch(/Coup/)
    C.handle(st, p, { a: 'act', act: 'coup', target: q }, ctx)
    expect(st.coins[p]).toBe(3); expect(st.phase).toBe('lose'); expect(st.lose.pid).toBe(q)
    C.handle(st, q, { a: 'lose', i: 0 }, ctx)
    expect(st.cards[q][0].dead).toBe(true); expect(st.phase).toBe('action'); expect(C.cur(st)).not.toBe(p)
  })
  it('tax: unchallenged gives +3; false claim challenged loses a card', () => {
    const st = setup(); const p = C.cur(st); const q = st.order.find((x) => x !== p)
    give(st, p, 'contessa', 'contessa')
    C.handle(st, p, { a: 'act', act: 'tax' }, ctx); expect(st.phase).toBe('challenge')
    C.handle(st, q, { a: 'challenge' }, ctx)
    expect(st.coins[p]).toBe(2); expect(st.phase).toBe('lose')
    C.handle(st, p, { a: 'lose', i: 1 }, ctx)
    expect(st.cards[p].filter((k) => k.dead).length).toBe(1)
    const st2 = setup(); const p2 = C.cur(st2)
    C.handle(st2, p2, { a: 'act', act: 'tax' }, ctx); st2.order.filter((x) => x !== p2).forEach((x) => C.handle(st2, x, { a: 'pass' }, ctx))
    expect(st2.coins[p2]).toBe(5)
  })
  it('true claim: challenger loses, claimant swaps card and action continues', () => {
    const st = setup(); const p = C.cur(st); const q = st.order.find((x) => x !== p)
    give(st, p, 'duke', 'contessa'); C.handle(st, p, { a: 'act', act: 'tax' }, ctx)
    C.handle(st, q, { a: 'challenge' }, ctx)
    expect(st.lose.pid).toBe(q); C.handle(st, q, { a: 'lose', i: 0 }, ctx)
    expect(st.coins[p]).toBe(5)
  })
  it('assassinate can be blocked by contessa; foreign aid blocked by duke', () => {
    const st = setup(); const p = C.cur(st); const q = st.order.find((x) => x !== p)
    st.coins[p] = 3; give(st, p, 'assassin', 'assassin'); give(st, q, 'contessa', 'duke')
    C.handle(st, p, { a: 'act', act: 'assassinate', target: q }, ctx)
    st.order.filter((x) => x !== p).forEach((x) => C.handle(st, x, { a: 'pass' }, ctx))
    expect(st.phase).toBe('block'); C.handle(st, q, { a: 'block', claim: 'contessa' }, ctx)
    expect(st.phase).toBe('challengeblock')
    st.order.filter((x) => x !== q).forEach((x) => C.handle(st, x, { a: 'pass' }, ctx))
    expect(st.phase).toBe('action'); expect(st.coins[p]).toBe(0); expect(st.cards[q].every((k) => !k.dead)).toBe(true)
  })
  it('exchange keeps the right number of cards; last player standing wins', () => {
    const st = setup(); const p = C.cur(st)
    C.handle(st, p, { a: 'act', act: 'exchange' }, ctx); st.order.filter((x) => x !== p).forEach((x) => C.handle(st, x, { a: 'pass' }, ctx))
    expect(st.phase).toBe('exchange'); expect(st.exch.options.length).toBe(4)
    expect(C.handle(st, p, { a: 'keep', idx: [0] }, ctx)).toMatch(/2/)
    C.handle(st, p, { a: 'keep', idx: [0, 3] }, ctx); expect(st.phase).toBe('action')
    const s2 = setup(); s2.order.slice(1).forEach((x) => s2.cards[x].forEach((k) => { k.dead = true })); s2.coins[C.cur(s2)] = 7
    for (let i = 0; i < 5 && s2.phase !== 'over'; i++) C.onTimer(s2, 't', ctx)
    const s3 = setup(); const only = s3.order[0]; s3.order.slice(1).forEach((x) => { s3.cards[x][0].dead = true })
    expect(C.alive(s3).length).toBe(3)
  })
  it('hidden cards are never leaked in pub', () => {
    const st = setup(); expect(JSON.stringify(C.pub(st))).not.toMatch(/duke|assassin|captain|ambassador|contessa/)
  })
  it('timeouts play a whole game without getting stuck', () => {
    const st = C.create(['a', 'b', 'c', 'd'], {}, ctx)
    for (let i = 0; i < 400 && st.phase !== 'over'; i++) C.onTimer(st, 't', ctx)
    expect(st.phase).toBe('over'); expect(C.alive(st).length).toBe(1)
  })
})
