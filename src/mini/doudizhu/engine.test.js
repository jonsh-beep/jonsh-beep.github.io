import { describe, it, expect } from 'vitest'
import { card, detect, beats, options, playable, SMALL, BIG } from './cards'
import * as E from './engine'

const one = { decks: 1, twin: false }, two = { decks: 2, twin: true }, free = { decks: 2, twin: false }
// "3 3 3 4" style ranks, suits assigned in order; J Q K A 2 s(small joker) b(big joker)
const C = (str, deck = 0) => { const used = {}; return str.split(' ').map((x) => { const r = { J: 11, Q: 12, K: 13, A: 14, 2: 15, s: SMALL, b: BIG }[x] || Number(x); used[r] = (used[r] ?? -1) + 1; return card(r, used[r] % 4, deck + Math.floor(used[r] / 4)) }) }
const type = (str, rules = one) => detect(C(str), rules).map((c) => c.type)
const combo = (str, rules = one) => detect(C(str), rules)[0]
const ctx = (isHost = false) => ({ isHost, timer: () => {} })

describe('combinations', () => {
  it('reads the standard shapes', () => {
    expect(type('3')).toEqual(['single'])
    expect(type('3 3')).toEqual(['pair'])
    expect(type('3 3 3 4')).toEqual(['triple1'])
    expect(type('3 3 3 4 4')).toEqual(['triple2'])
    expect(type('3 4 5 6 7')).toEqual(['straight'])
    expect(type('J Q K A 2')).toEqual([])
    expect(type('3 3 4 4 5 5')).toEqual(['pairs'])
    expect(type('3 3 3 4 4 4')).toEqual(['plane'])
    expect(type('3 3 3 4 4 4 8 9')).toEqual(['plane1'])
    expect(type('3 3 3 4 4 4 8 8 9 9')).toEqual(['plane2'])
    expect(type('7 7 7 7 3 4')).toEqual(['four2'])
    expect(type('7 7 7 7')).toEqual(['bomb'])
    expect(type('s b')).toEqual(['rocket'])
    expect(type('3 4')).toEqual([])
  })
  it('ranks bombs, rockets and ordinary plays', () => {
    expect(beats(combo('4'), combo('3'))).toBe(true)
    expect(beats(combo('b'), combo('s'))).toBe(true)
    expect(beats(combo('3 3 3 3'), combo('2 2'))).toBe(true)
    expect(beats(combo('s b'), combo('2 2 2 2'))).toBe(true)
    expect(beats(combo('4 5 6 7 8 9'), combo('3 4 5 6 7'))).toBe(false)
  })
  it('two decks: identical cards cannot be combined when the rule is on', () => {
    const twins = [card(5, 0, 0), card(5, 0, 1)]
    expect(detect(twins, two)).toEqual([])
    expect(detect(twins, free)[0].type).toBe('pair')
    expect(detect([card(5, 0, 0), card(5, 1, 1)], two)[0].type).toBe('pair')
    const five = C('6 6 6 6 6')
    expect(detect(five, two)).toEqual([])
    expect(detect(five, free)[0].type).toBe('bomb')
    expect(beats(detect(five, free)[0], combo('A A A A'))).toBe(true)
    const jokers = [card(SMALL, 0, 0), card(SMALL, 0, 1), card(BIG, 0, 0), card(BIG, 0, 1)]
    expect(detect(jokers, free)[0].type).toBe('rocket')
    expect(detect(jokers, two)).toEqual([])
  })
  it('suggests only legal beating plays', () => {
    const hand = C('3 5 5 6 6 6 9 9 9 9 s b')
    for (const c of options(hand, combo('4 4'), one)) expect(playable(c, combo('4 4'), one)).toBeTruthy()
    expect(options(hand, combo('4 4'), one)[0].length).toBe(2)
    expect(options(hand, combo('K K K 3'), one).map((c) => c.length)).toEqual([4, 2])
  })
})

describe('game flow', () => {
  const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + i)
  it('deals the right cards for every table size', () => {
    for (const [n, decks, each, left] of [[3, 1, 17, 3], [4, 1, 13, 2], [4, 2, 25, 8], [5, 1, 20, 8], [6, 2, 17, 6], [7, 2, 15, 3], [8, 2, 13, 4]]) {
      const st = E.create(ids(n), { decks }, ctx())
      expect(st.hands.p0.length).toBe(each)
      expect(st.bottom.length).toBe(left)
      expect(n * each + left).toBe(54 * st.rules.decks)
    }
  })
  it('four players: naming a 3 you hold means you stand alone', () => {
    const st = E.create(ids(4), {}, ctx())
    E.handle(st, st.turn, { a: 'bid', v: 3 }, ctx())
    expect(st.phase).toBe('call')
    const lord = st.landlord
    let suit = [0, 1, 2, 3].find((s) => st.hands[lord].includes(card(3, s)))
    if (suit === undefined) { suit = 0; const holder = st.order.find((p) => st.hands[p].includes(card(3, 0))); st.hands[holder] = st.hands[holder].filter((c) => c !== card(3, 0)); st.hands[lord].push(card(3, 0)) }
    E.handle(st, lord, { a: 'call', suits: [suit] }, ctx())
    expect(st.partners).toEqual([])
  })
  it('four players: the holder of the named 3 is a hidden partner until they play it', () => {
    const st = E.create(ids(4), { double: false }, ctx())
    E.handle(st, st.turn, { a: 'bid', v: 3 }, ctx())
    const lord = st.landlord, mate = st.order.find((p) => p !== lord)
    for (const p of st.order) st.hands[p] = st.hands[p].filter((c) => c !== card(3, 2))
    st.hands[mate].push(card(3, 2))
    E.handle(st, lord, { a: 'call', suits: [2] }, ctx())
    expect(st.partners).toEqual([mate])
    expect(E.pub(st).partners).toEqual([])
    st.turn = mate
    E.handle(st, mate, { a: 'play', cards: [card(3, 2)] }, ctx())
    expect(E.pub(st).partners).toEqual([mate])
  })
  it('computer players finish matches at every size with zero-sum scores', () => {
    for (const [n, settings] of [[3, {}], [4, {}], [4, { decks: 2, twin: false }], [5, { team: 'pick' }], [6, {}], [7, {}], [8, { twin: false }]]) {
      for (let game = 0; game < 3; game++) {
        const st = E.create(ids(n), { ...E.defaults, ...settings, rounds: 3 }, ctx())
        let i = 0
        for (; i < 4000 && st.phase !== 'over'; i++) {
          let acted = false
          for (const p of st.order) { const m = E.botMove(st, p); if (m) { expect(E.handle(st, p, m, ctx())).toBe(null); acted = true; break } }
          if (!acted) E.onTimer(st, 't', ctx())
        }
        expect(st.phase).toBe('over')
        expect(Object.values(st.scores).reduce((a, b) => a + b, 0)).toBe(0)
      }
    }
  }, 60000)
})
