import { describe, it, expect } from 'vitest'
import * as E from './engine'
import { availFrom, routes, bestDiscard, waitInfo } from './hints'

const ids = ['a', 'b', 'c', 'd']
const ctx = (isHost = false) => ({ isHost, timer: () => {} })
const T = (str) => str.split(/\s+/).flatMap((g) => { const s = g.slice(-1), base = { m: 0, p: 9, s: 18, z: 27 }[s]; return [...g.slice(0, -1)].map((d) => base + Number(d) - 1) })

const total = (st) => ids.reduce((n, p) => n + st.hands[p].length + st.discards[p].length + st.flowers[p].length + st.melds[p].reduce((k, m) => k + (m.type === 'kong' ? 4 : 3), 0), st.wall.length)

describe('mahjong engine', () => {
  it('deals 13 each and the dealer draws', () => {
    const st = E.create(ids, {}, ctx())
    expect(st.hands.a.length).toBe(14)
    expect(st.hands.b.length).toBe(13)
    expect(total(st)).toBe(144)
  })
  it('lets a player pung and hu a discard, and pays correctly (HK)', () => {
    const st = E.create(ids, { minFaan: 0 }, ctx())
    st.turn = 'a'
    st.hands.a = [...T('1111z 234m 567m 888p'), ...T('5s')]
    st.hands.b = T('456s 456p 789p 222z 5s')
    st.hands.c = T('19m 19p 19s 1234567z')
    st.hands.d = T('234m 234p 234s 678s 9s')
    st.flowers = { a: [], b: [], c: [], d: [] }
    expect(E.handle(st, 'a', { a: 'discard', t: T('5s')[0] }, ctx())).toBe(null)
    expect(st.phase).toBe('claim')
    expect(st.claim.options.b.hu).toBe(true)
    E.handle(st, 'b', { a: 'claim', do: 'hu' }, ctx())
    Object.keys(st.claim?.options || {}).forEach((p) => E.handle(st, p, { a: 'claim', do: 'pass' }, ctx()))
    expect(st.result.winner).toBe('b')
    expect(st.scores.a).toBeLessThan(0)
    expect(st.scores.b).toBe(-st.scores.a)
    E.handle(st, 'a', { a: 'next' }, ctx(true))
    expect(st.handNo).toBe(2)
    expect(st.dealerIdx).toBe(1)
  })
  it('turns into a draw when the wall runs out and ends after the last hand', () => {
    const st = E.create(ids, { style: 'mcr', hands: 2 }, ctx())
    for (let i = 0; i < 1000 && st.phase !== 'over'; i++) {
      if (st.phase === 'play') E.handle(st, st.turn, { a: 'discard', t: st.hands[st.turn][0] }, ctx())
      else E.handle(st, 'a', { a: 'next' }, ctx(true))
      if (st.phase === 'play') expect(total(st)).toBe(144)
    }
    expect(st.phase).toBe('over')
  })
})

describe('mahjong hints', () => {
  const base = { melds: [], style: 'hk', minFaan: 1, seatWind: 0, roundWind: 0, flowers: [] }
  const avail = (hand) => availFrom(hand, [], {})
  it('lists waits for a ready hand', () => {
    const hand = T('123m 456m 789m 23p 55s')
    expect(waitInfo({ ...base, hand, avail: avail(hand) }).map((w) => w.t)).toEqual(T('14p'))
  })
  it('suggests the lonely tile as discard', () => {
    const hand = T('123m 456m 789m 23p 55s 7z')
    expect(bestDiscard({ ...base, hand, avail: avail(hand) }).t).toBe(T('7z')[0])
  })
  it('ranks near combinations with the missing tiles', () => {
    const hand = T('123m 456m 78m 99m 55p 1z')
    const r = routes({ ...base, hand, avail: avail(hand) })
    const full = r.find((x) => x.key === 'full')
    expect(full.need).toBeLessThanOrEqual(4)
    expect(full.missing.every((t) => t < 9)).toBe(true)
    expect(r[0].need).toBeLessThanOrEqual(2)
    const m = routes({ ...base, style: 'mcr', hand, avail: avail(hand) })
    expect(m.find((x) => x.key === 'straight').need).toBe(2)
    expect(m.find((x) => x.key === 'pairs')).toBeTruthy()
  })
  it('runs fast enough for a phone', () => {
    const hand = T('147m 258p 369s 1234z')
    const t0 = Date.now()
    routes({ ...base, style: 'mcr', hand, avail: avail(hand) })
    bestDiscard({ ...base, style: 'mcr', hand: [...hand, 33], avail: avail(hand) })
    expect(Date.now() - t0).toBeLessThan(1500)
  })
})

import { BOTS } from '../bots'

describe('mahjong computer players', () => {
  it('finish whole matches in both styles', () => {
    for (const style of ['hk', 'mcr']) {
      const st = E.create(ids, { style, hands: 4 }, ctx())
      for (let i = 0; i < 3000 && st.phase !== 'over'; i++) {
        let acted = false
        for (const p of ids) { const m = BOTS.mahjong(st, p); if (m) { expect(E.handle(st, p, m, ctx())).toBe(null); acted = true; break } }
        if (!acted) E.onTimer(st, 't', ctx())
      }
      expect(st.phase).toBe('over')
      expect(Object.values(st.scores).reduce((a, b) => a + b, 0)).toBe(0)
    }
  }, 60000)
})
