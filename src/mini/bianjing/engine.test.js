import { describe, expect, it, vi } from 'vitest'
import * as E from './engine'
import { COMMERCIAL_CARDS } from './cards'
import { EFFECTS } from './effects'
import { EVENTS, FINE, HAND_MAX, SHOPS, WEATHER, goalFor } from './data'
import { dishCount, shopsOf } from './table'
import { playOne } from './sim'
import { byRound, remember } from './index.jsx'

const ctx = { isHost: false, timer() {} }
const host = { ...ctx, isHost: true }
const act = (st, p, m) => E.handle(st, p, m, ctx)
const next = (st) => E.handle(st, st.order[0], { a: 'next' }, host)
const SEATS = 'abcdefghij'.split('')
const make = (n = 3) => E.create(SEATS.slice(0, n), {}, ctx)
// a table standing at the card phase, in a known order, with a quiet event and nothing in hand
function table(n = 3) {
  const st = make(n)
  st.order = SEATS.slice(0, n)
  st.event = 'calm'
  st.weather = 'sunny'
  st.inspectDeck = [false, false, false]
  st.phase = 'cards'
  st.todo = st.order.slice()
  for (const p of st.order) { st.money[p] = 20; st.hand[p] = [] }
  return st
}
const lots = (st, p, ...keys) => { st.lots[p] = keys }
// everybody says done, so what was played gets judged
const finish = (st) => { for (const p of st.todo.slice()) if (!st.pending && !st.asking) act(st, p, { a: 'done' }) }
const play = (st, card, args = {}, more = []) => {
  st.hand.a = [card, ...more]
  const err = act(st, 'a', { a: 'play', card, args })
  if (!err) finish(st)
  return err
}
const roll = (n) => vi.spyOn(Math, 'random').mockReturnValue((n - 1) / 6 + 0.01)

describe('the table', () => {
  it('seats 2 to 10, everybody starting alike', () => {
    for (const n of [2, 3, 4]) {
      const st = make(n)
      expect(st.order.map((p) => st.money[p])).toEqual(Array(n).fill(10))
      expect(st.queue).toHaveLength(n + 2)
      expect(st.cardRow).toHaveLength(n + 1)
      expect([st.shopRow.length, new Set(st.shopRow).size]).toEqual([4 * Math.ceil((st.order.length + 2) / 4), 4])
    }
    const big = make(10)
    expect([big.queue.length, big.cardRow.length, big.shopRow.length, new Set(big.shopRow).size]).toEqual([12, 11, 12, 4])
    expect(big.goal).toEqual(goalFor(10))
    expect(E.create(['a'], {}, ctx).error).toBeTruthy()
    expect(E.create([...SEATS, 'k'], {}, ctx).error).toBeTruthy()
  })
  it('has the 23 cards asked for, each with an effect', () => {
    expect(COMMERCIAL_CARDS.map((c) => c.id)).toEqual(Array.from({ length: 23 }, (_, i) => i + 1))
    expect(COMMERCIAL_CARDS.every((c) => EFFECTS[c.id]?.run)).toBe(true)
  })
  it('orders by secret bid, ties keeping the old order, and everybody pays', () => {
    const st = make(3)
    st.order = ['a', 'b', 'c']
    Object.assign(st.money, { a: 10, b: 10, c: 10 })
    act(st, 'a', { a: 'bid', amt: 1 })
    act(st, 'b', { a: 'bid', amt: 3 })
    expect(act(st, 'b', { a: 'bid', amt: 3 })).toMatch(/已经/)
    expect(act(st, 'c', { a: 'bid', amt: 99 })).toBeTruthy()
    act(st, 'c', { a: 'bid', amt: 1 })
    expect(st.order).toEqual(['b', 'a', 'c'])
    expect([st.money.a, st.money.b, st.money.c]).toEqual([9, 7, 9])
    expect(st.phase).toBe('draft')
  })
  it('asks for a drop before taking a card into a full hand', () => {
    const st = make(2)
    next(st)
    const p = st.order[0]
    st.hand[p] = [2, 3, 4, 5]
    expect(act(st, p, { a: 'take', picks: [0] })).toMatch(/丢/)
    const got = st.cardRow[0]
    expect(act(st, p, { a: 'take', picks: [0], drop: 2 })).toBeNull()
    next(st)
    expect(st.hand[p]).toHaveLength(HAND_MAX)
    expect(st.hand[p]).toContain(got)
  })
  it('buys one lot, one shop and one dish a round', () => {
    const st = table()
    st.phase = 'buy'
    st.money.a = 60
    expect(act(st, 'a', { a: 'build', shops: [st.shopRow[0]] })).toMatch(/地/)
    expect(act(st, 'a', { a: 'land' })).toBeNull()
    expect(act(st, 'a', { a: 'land' })).toMatch(/用过/)
    const k = st.shopRow[0]
    expect(act(st, 'a', { a: 'build', shops: [k] })).toBeNull()
    expect(shopsOf(st, 'a')).toEqual([]) // only ordered until everybody is in
    expect(act(st, 'a', { a: 'dish', tier: 1 })).toBeNull()
    next(st)
    expect(shopsOf(st, 'a')).toEqual([k])
    expect(st.money.a).toBe(60 - 2 - SHOPS[k].price - 12)
    expect(st.shopRow).toHaveLength(4 * Math.ceil((st.order.length + 2) / 4) - 1) // one was built, and nothing restocks before the next round
  })
  it('serves: dishes, favourite shops, districts, and the price of jumping the queue', () => {
    const st = table()
    st.phase = 'serve'
    lots(st, 'a', 'shuoshu', 'guasi', 'jiusi')
    st.draw.a = [2, 2]; st.used.a = []
    st.queue[1] = { kind: 'scholar', eats: 2, likes: ['shuoshu', 'guasi', 'cuju'] }
    expect(act(st, 'a', { a: 'serve', picks: [1] })).toBeNull()
    next(st)
    // dishes 3+3, the two shops and 1 each for three of a district, minus 1 to jump
    expect(st.money.a).toBe(20 - 1 + 6 + SHOPS.shuoshu.rent + SHOPS.guasi.rent + 2)
    expect(st.queue).toHaveLength(5)
  })
  it('ends only after the whole round, richest of those who made it winning', () => {
    const st = table(2)
    st.phase = 'serve'
    for (const p of st.order) lots(st, p, ...Object.keys(SHOPS).slice(0, st.goal.shops))
    st.money = { a: st.goal.money, b: st.goal.money + 30 }
    expect(act(st, 'a', { a: 'serve', picks: [0] })).toBeNull()
    expect(st.phase).toBe('serve')
    next(st)
    expect([st.phase, st.winner, st.how]).toEqual(['over', 'b', 'goal'])
  })
  it('bad events are stopped by a ward', () => {
    const st = table(2)
    st.phase = 'serve'
    st.event = 'thief'
    st.shield.a = true
    st.queue = st.queue.map(() => ({ kind: 'porter', eats: 2, likes: ['cuju', 'yinzi', 'ciqi'] }))
    st.draw.a = [4, 4]; st.draw.b = [4, 4]
    next(st)
    expect(st.money).toEqual({ a: 22, b: 19 })
    expect(EVENTS.thief.bad).toBe(true)
  })
})

describe('running the business', () => {
  it('weather changes what a visit pays and how much guests eat', () => {
    const st = table()
    lots(st, 'a', 'yinzi', 'cuju', 'goulan')
    const pay = (w, k) => { st.weather = w; return E.takings(st, 'a', k) }
    expect(pay('heat', 'yinzi')).toBe(SHOPS.yinzi.rent + 2)
    expect(pay('breeze', 'cuju')).toBe(SHOPS.cuju.rent + 1)
    expect(pay('rain', 'goulan')).toBe(Math.floor(SHOPS.goulan.rent / 2))
    st.weather = 'snow'
    expect(E.platesFor(st, 'a', { eats: 3 })).toBe(2)
    expect(Object.keys(WEATHER)).toHaveLength(5)
  })
  it('licences a street, and officials fine what is not licensed', () => {
    const st = table(2)
    st.phase = 'buy'
    lots(st, 'a', 'yinzi', 'cuju')
    lots(st, 'b', 'goulan')
    expect(act(st, 'a', { a: 'permit' })).toBeNull()
    expect(st.money.a).toBe(18)
    expect(act(st, 'a', { a: 'permit' })).toMatch(/牌照/)
    st.phase = 'serve'
    st.todo = []
    st.queue = st.queue.map(() => ({ kind: 'porter', eats: 2, likes: ['ciqi', 'shoushi', 'shufang'] }))
    st.draw.a = [4, 4]; st.draw.b = [4, 4]
    st.inspectDeck = [true]
    st.todo = st.order.slice()
    next(st)
    expect(st.money).toEqual({ a: 20, b: 22 - FINE })
    expect(st.permit.b).toEqual(['goulan'])
  })
  it('a leaking shop earns nothing until it is repaired', () => {
    const st = table()
    st.phase = 'buy'
    lots(st, 'a', 'yinzi')
    st.broken.a = ['yinzi']
    expect(E.takings(st, 'a', 'yinzi')).toBe(0)
    expect(act(st, 'a', { a: 'repair', shop: 'yinzi' })).toBeNull()
    expect(E.takings(st, 'a', 'yinzi')).toBeGreaterThan(0)
  })
  it('a handbill brings one guest of that crowd, for one player, once a round', () => {
    const st = table()
    st.phase = 'prep'
    lots(st, 'a', 'yinzi')
    st.ready = { a: false, b: false, c: false }
    expect(act(st, 'a', { a: 'flyer', crowd: 'rich' })).toBeNull()
    expect(['squire', 'heir', 'envoy']).toContain(st.recruit.a.kind)
    expect(st.recruit.a.likes).toContain('yinzi')
    expect(st.money.a).toBe(16)
    expect(act(st, 'a', { a: 'flyer', crowd: 'folk' })).toMatch(/已经/)
    st.phase = 'serve'
    st.todo = st.order.slice()
    const queue = st.queue.length
    expect(act(st, 'b', { a: 'serve', picks: [-1] })).toBeTruthy()
    st.draw.a = [4, 4, 4, 4, 4]
    expect(act(st, 'a', { a: 'serve', picks: [-1] })).toBeNull()
    next(st)
    expect(st.queue).toHaveLength(queue)
    expect(st.money.a).toBeGreaterThan(16)
  })
  it('every table shops all at once', () => {
    const st = table(3)
    st.phase = 'buy'
    expect(act(st, 'c', { a: 'land' })).toBeNull()
    expect(act(st, 'b', { a: 'done' })).toBeNull()
    expect(act(st, 'b', { a: 'land' })).toBeTruthy()
    for (const p of ['a', 'c']) act(st, p, { a: 'done' })
    expect(st.phase).toBe('prep')
  })
})

describe('everybody at once, judged in turn order', () => {
  it('one card, two takers: the earlier gets it, the other gets the backup', () => {
    const st = table()
    st.phase = 'draft'
    st.cardRow = [5, 6, 8, 9]
    act(st, 'b', { a: 'take', picks: [0, 1] })
    act(st, 'a', { a: 'take', picks: [0] })
    expect(st.phase).toBe('draft')
    act(st, 'c', { a: 'take', picks: [0] })
    expect([st.hand.a, st.hand.b, st.hand.c]).toEqual([[5], [6], [8]]) // c missed, and is given a leftover
  })
  it('a full hand or a skipped draft is given nothing', () => {
    const st = table()
    st.phase = 'draft'
    st.cardRow = [5, 6, 8, 9]
    st.hand.c = [2, 3, 4, 7]
    act(st, 'a', { a: 'take', picks: [0] })
    act(st, 'b', { a: 'take', picks: [] })
    act(st, 'c', { a: 'take', picks: [0], drop: 2 })
    expect([st.hand.a, st.hand.b, st.hand.c]).toEqual([[5], [], [2, 3, 4, 7]])
  })
  it('one shop, two orders: the loser takes the backup and pays for that', () => {
    const st = table(2)
    st.phase = 'buy'
    st.shopRow = ['jiusi', 'cuju']
    lots(st, 'a', null); lots(st, 'b', null)
    expect(act(st, 'b', { a: 'build', shops: ['jiusi', 'cuju'], lic: true })).toBeNull()
    expect(act(st, 'a', { a: 'build', shops: ['jiusi'] })).toBeNull()
    act(st, 'b', { a: 'done' }); act(st, 'a', { a: 'done' })
    expect([st.lots.a, st.lots.b]).toEqual([['jiusi'], ['cuju']])
    expect([st.money.a, st.money.b]).toEqual([20 - SHOPS.jiusi.price, 20 - SHOPS.cuju.price - 1])
    expect(st.permit.b).toEqual(['cuju'])
  })
  it('one guest, two hosts: the loser gets the first one left and pays no jumping fee', () => {
    const st = table(2)
    st.phase = 'serve'
    st.queue = st.queue.map((_, i) => ({ kind: i === 2 ? 'envoy' : 'porter', eats: 2, likes: [] }))
    st.draw.a = [4, 4]; st.draw.b = [4, 4]
    act(st, 'b', { a: 'serve', picks: [2] })
    act(st, 'a', { a: 'serve', picks: [2] })
    expect(st.served.map((x) => [x.p, x.guest.kind, x.cost, x.how])).toEqual([['a', 'envoy', 2, 'first'], ['b', 'porter', 0, 'left']])
  })
  it('a played card waits for everybody, can be taken back, and returns if it no longer fits', () => {
    const st = table()
    st.hand.a = [2]
    act(st, 'a', { a: 'play', card: 2 })
    expect([st.money.a, st.hand.a]).toEqual([20, []])
    act(st, 'a', { a: 'undo' })
    expect(st.hand.a).toEqual([2])
    st.hand.a = [16]; st.hand.b = [16]; st.hand.c = [5]
    act(st, 'a', { a: 'play', card: 16, args: { target: 'c' } })
    act(st, 'b', { a: 'play', card: 16, args: { target: 'c' } })
    finish(st)
    expect([st.hand.a, st.hand.b, st.hand.c]).toEqual([[5], [16], []])
  })
})

describe('the dice house', () => {
  it('rolls for each visit instead of paying a fixed rent', () => {
    const st = table(2)
    st.phase = 'serve'
    lots(st, 'a', 'dufang')
    st.draw.a = [4, 4]; st.draw.b = [4, 4]
    st.queue = st.queue.map(() => ({ kind: 'porter', eats: 2, likes: ['dufang', 'yinzi', 'ciqi'] }))
    const spy = roll(6); next(st); spy.mockRestore()
    expect(st.money.a).toBe(20 + 2 + 6)
  })
  it('takes one bet a round: even wins, odd loses, the house gets its cut', () => {
    for (const [die, money] of [[4, 22], [3, 18]]) {
      const st = table(2)
      st.phase = 'prep'
      st.ready = { a: false, b: false }
      expect(act(st, 'a', { a: 'bet' })).toMatch(/赌坊/)
      lots(st, 'b', 'dufang')
      const spy = roll(die)
      expect(act(st, 'a', { a: 'bet' })).toBeNull()
      spy.mockRestore()
      expect([st.money.a, st.money.b]).toEqual([money, 21])
      expect(act(st, 'a', { a: 'bet' })).toMatch(/已经/)
    }
  })
  it('keeps every guest liking three different shops', () => {
    for (const g of E.guestDeck()) expect(new Set(g.likes).size).toBe(3)
  })
})

describe('the 23 commercial cards', () => {
  it('1 wards this round', () => { const st = table(); play(st, 1); expect(st.shield.a).toBe(true) })
  it('2 pays 5 on odd, 10 on even', () => {
    for (const [die, won] of [[3, 5], [4, 10]]) {
      const st = table(); const spy = roll(die); play(st, 2); spy.mockRestore()
      expect(st.money.a).toBe(20 + won)
      expect(st.dice.n).toBe(die)
    }
  })
  it('3 adds two dishes, from the kitchen or the hall', () => {
    for (const src of ['kitchen', 'hall']) {
      const st = table(); play(st, 3, { src }); st.phase = 'serve'
      st.draw.a = [4, 4, 4, 4]; st.used.a = [1, 1]
      st.queue[0] = { kind: 'porter', eats: 2, likes: ['cuju', 'yinzi', 'ciqi'] }
      act(st, 'a', { a: 'serve', picks: [0] }); next(st)
      expect(st.money.a).toBe(20 + (src === 'kitchen' ? 4 : 2 + 10))
    }
  })
  it.each([[4, ['goulan', 'jiusi']], [5, ['cuju', 'chaguan']], [6, ['yinzi', 'shoushi']]])('%i sends the guest to two more shops', (card, picks) => {
    const st = table()
    expect(play(st, card, { picks: [picks[0]] })).toMatch(/2/)
    expect(play(st, card, { picks })).toBeNull()
    lots(st, 'a', ...picks)
    st.phase = 'serve'
    st.draw.a = [4, 4]
    st.queue[0] = { kind: 'porter', eats: 2, likes: [] }
    act(st, 'a', { a: 'serve', picks: [0] }); next(st)
    expect(st.money.a).toBe(20 + 2 + picks.reduce((n, k) => n + SHOPS[k].rent, 0))
  })
  it('7 swaps with the player ahead, not from first', () => {
    const st = table()
    expect(play(st, 7)).toMatch(/第一/)
    st.hand.b = [7]
    act(st, 'b', { a: 'play', card: 7 })
    expect(st.order).toEqual(['a', 'b', 'c'])
    finish(st)
    expect(st.order).toEqual(['b', 'a', 'c'])
    expect(st.phase).toBe('buy')
  })
  it('8 trades plain dishes for a palace dish', () => {
    const st = table()
    st.draw.a = [3, 3, 3, 2]; st.used.a = []
    play(st, 8, { opt: '333' })
    expect(dishCount(st, 'a')).toEqual({ 4: 0, 3: 0, 2: 1, 1: 1 })
    Object.assign(st, { phase: 'cards', todo: st.order.slice() })
    expect(play(st, 8, { opt: '32' })).toMatch(/不够/)
  })
  it('9 swaps shops and never leaves two alike', () => {
    const st = table()
    lots(st, 'a', 'cuju', 'ciqi'); lots(st, 'b', 'goulan', 'ciqi')
    expect(play(st, 9, { target: 'b', mine: 'cuju', theirs: 'ciqi' })).toMatch(/一样|同样/)
    expect(play(st, 9, { target: 'b', mine: 'cuju', theirs: 'goulan' })).toBeNull()
    expect([st.lots.a, st.lots.b]).toEqual([['goulan', 'ciqi'], ['cuju', 'ciqi']])
  })
  it('10 tears down every shop of a kind, lot and all, refunding the building price', () => {
    const st = table()
    lots(st, 'a', 'cuju'); lots(st, 'b', 'ciqi', 'cuju'); lots(st, 'c', 'cuju')
    st.shield.c = true
    play(st, 10, { shop: 'cuju' })
    expect([st.lots.a, st.lots.b, st.lots.c]).toEqual([[], ['ciqi'], ['cuju']])
    expect([st.money.a, st.money.b, st.money.c]).toEqual([20 + SHOPS.cuju.price, 20 + SHOPS.cuju.price, 20])
  })
  it('11 collects 3 from each, or hands 2 to each', () => {
    let st = table(); st.money.c = 1; play(st, 11, { mode: 'collect' })
    expect(st.money).toEqual({ a: 24, b: 17, c: 0 })
    st = table(); play(st, 11, { mode: 'give' })
    expect(st.money).toEqual({ a: 16, b: 22, c: 22 })
  })
  it('12 stocks two Grade 3 or one Grade 2', () => {
    const st = table(); const before = dishCount(st, 'a')
    st.hand.a = [12, 12]
    act(st, 'a', { a: 'play', card: 12, args: { stock: 'two3' } }); act(st, 'a', { a: 'play', card: 12, args: { stock: 'one2' } }); finish(st)
    expect(dishCount(st, 'a')).toEqual({ ...before, 3: before[3] + 2, 2: 1 })
  })
  it('13 clears two dishes for their price', () => {
    const st = table()
    expect(play(st, 13, { dishes: [2, 2] })).toBeTruthy()
    play(st, 13, { dishes: [3, 4] })
    expect(st.money.a).toBe(24)
    expect(Object.values(dishCount(st, 'a')).reduce((x, y) => x + y)).toBe(7)
  })
  it('14 lifts the one-a-round limit', () => {
    const st = table(); play(st, 14); st.phase = 'buy'; st.todo = ['a']; st.money.a = 60
    expect(act(st, 'a', { a: 'land' })).toBeNull()
    expect(act(st, 'a', { a: 'land' })).toBeNull()
  })
  it('15 gives everybody a shop, on an empty lot or a free one', () => {
    const st = table(); lots(st, 'b', null); lots(st, 'c', 'cuju')
    play(st, 15)
    expect(st.order.map((p) => st.lots[p].length)).toEqual([1, 1, 2])
    expect(st.order.map((p) => shopsOf(st, p).length)).toEqual([1, 1, 2])
    expect(st.money.a).toBe(20)
  })
  it('16 takes a card unseen', () => {
    const st = table(); st.hand.b = [5]
    play(st, 16, { target: 'b' })
    expect([st.hand.a, st.hand.b]).toEqual([[5], []])
  })
  it.each([[1, 'a'], [2, 'b']])('17 duels: die %i gives the cards to %s', (die, winner) => {
    const st = table(); st.hand.b = [20]
    play(st, 17, { target: 'b', mine: 4 }, [4])
    expect(st.asking.need).toEqual(['b'])
    expect(act(st, 'c', { a: 'choose', card: 1 })).toBeTruthy()
    const spy = roll(die); act(st, 'b', { a: 'choose', card: 20 }); spy.mockRestore()
    expect(st.hand[winner].sort((x, y) => x - y)).toEqual([4, 20])
    expect(st.hand[winner === 'a' ? 'b' : 'a']).toEqual([])
  })
  it('18 jumps the queue for free', () => {
    const st = table(); play(st, 18); st.phase = 'serve'; st.draw.a = [4, 4, 4, 4]
    st.queue[4] = { kind: 'porter', eats: 2, likes: [] }
    act(st, 'a', { a: 'serve', picks: [4] }); next(st)
    expect(st.money.a).toBe(22)
  })
  it('19 cancels a card, can itself be cancelled, and only answers', () => {
    let st = table()
    expect(play(st, 19)).toBeTruthy()
    st.hand.b = [19]
    play(st, 2)
    expect(st.pending.ask).toEqual(['b'])
    expect(act(st, 'a', { a: 'done' })).toMatch(/回应/)
    act(st, 'b', { a: 'respond', with: 'veto' })
    expect([st.money.a, st.pending]).toEqual([20, null])
    st = table(); st.hand.b = [19]
    const spy = roll(2)
    play(st, 2, {}, [19])
    act(st, 'b', { a: 'respond', with: 'veto' })
    expect(st.pending.ask).toEqual(['a'])
    act(st, 'a', { a: 'respond', with: 'veto' })
    spy.mockRestore()
    expect(st.money.a).toBe(30)
  })
  it('a targeted player may answer with a ward, which saves only them', () => {
    const st = table(); st.hand.b = [1]
    play(st, 11, { mode: 'collect' })
    act(st, 'b', { a: 'respond', with: 'ward' })
    expect(st.money).toEqual({ a: 23, b: 20, c: 17 })
  })
  it('the clock lets an unanswered card happen', () => {
    const st = table(); st.hand.b = [19]
    play(st, 11, { mode: 'collect' })
    next(st)
    expect(st.money.a).toBe(26)
  })
  it('20 reshuffles two markets and keeps their size', () => {
    const st = table()
    expect(play(st, 20, { markets: ['shops', 'shops'] })).toBeTruthy()
    play(st, 20, { markets: ['shops', 'guests'] })
    expect([st.shopRow.length, st.queue.length]).toEqual([8, 5])
  })
  it('21 taxes a tenth from everyone tied for most, rounded up', () => {
    const st = table(); Object.assign(st.money, { a: 25, b: 25, c: 24 })
    play(st, 21)
    expect(st.money).toEqual({ a: 22, b: 22, c: 24 })
  })
  it('22 lets you pay the top bid again to go first, for three rounds', () => {
    const st = make(3)
    st.order = ['a', 'b', 'c']; Object.assign(st.money, { a: 10, b: 10, c: 10 }); st.lamp.c = 3
    act(st, 'a', { a: 'bid', amt: 4 }); act(st, 'b', { a: 'bid', amt: 2 }); act(st, 'c', { a: 'bid', amt: 0 })
    expect([st.phase, st.todo, st.lamp.c]).toEqual(['lamp', ['c'], 2])
    act(st, 'c', { a: 'lamp', yes: true })
    expect([st.order, st.money.c, st.phase]).toEqual([['c', 'a', 'b'], 6, 'draft'])
  })
  it('23 makes everybody choose a shop and a card to lose, and pay 5', () => {
    const st = table(); lots(st, 'a', 'cuju'); lots(st, 'b', 'ciqi', 'goulan'); st.hand.b = [5]; st.money.c = 2
    play(st, 23, {}, [3])
    expect(st.money).toEqual({ a: 15, b: 15, c: 0 })
    expect(st.asking.need).toEqual(['a', 'b'])
    expect(act(st, 'b', { a: 'choose', card: 5 })).toMatch(/店/)
    act(st, 'b', { a: 'choose', card: 5, shop: 'goulan' })
    act(st, 'a', { a: 'choose', card: 3, shop: 'cuju' })
    expect([st.lots.a, st.lots.b, st.hand.a, st.hand.b]).toEqual([[null], ['ciqi', null], [], []])
  })
})

describe('whole games', () => {
  it.each([2, 3, 4])('%i computer players reach the goal well before the round limit', (n) => {
    for (let i = 0; i < 15; i++) {
      const { st } = playOne(n)
      expect([st.phase, st.how]).toEqual(['over', 'goal'])
    }
  })
})

describe('the TV log', () => {
  it('puts everybody who did the same thing in a round on one line', () => {
    const line = (r, zh, who) => ({ r, zh, en: zh, who })
    const [now, before] = byRound([line(1, '{0} 清了一块地', 'a'), line(2, '{0} 清了一块地', 'a'), line(2, '{0} 开了酒肆（第 2 间）', 'a'), line(2, '{0} 清了一块地', 'b'), line(2, '{0} 开了酒肆（第 3 间）', 'b'), line(2, '{0} 清了一块地', 'b')])
    expect([now.r, before.r]).toEqual([2, 1])
    expect(now.list.map((x) => [x.zh, x.whos.map((w) => w.p + w.n).join()])).toEqual([['{0} 清了一块地', 'a1,b2'], ['{0} 开了酒肆', 'a1,b1']])
  })
})

describe('the phone log', () => {
  const lines = (...seqs) => seqs.map((seq) => ({ seq }))
  it('keeps what has scrolled out of the updates, and starts over with a new game', () => {
    expect(remember(lines(1, 2, 3), lines(3, 4, 5)).map((e) => e.seq)).toEqual([1, 2, 3, 4, 5])
    expect(remember(lines(7, 8, 9), lines(1, 2)).map((e) => e.seq)).toEqual([1, 2])
  })
})
