import { describe, it, expect } from 'vitest'
import { bestHand, compareScores, buildPots, createTable, addPlayer, sit, startHand, cutDeck, act, potTotal, legal, decidingCard } from './engine'

const h = (s) => s.split(' ')
describe('evaluator', () => {
  it('ranks categories', () => {
    expect(bestHand(h('As Ks Qs Js Ts 2d 3c'))[0]).toBe(8)
    expect(bestHand(h('9s 9h 9d 9c 2d 3c 4h'))[0]).toBe(7)
    expect(bestHand(h('As Ah Kd Kc Kh 3c 4h'))[0]).toBe(6)
    expect(bestHand(h('As 2s 3d 4c 5h 9c Kh'))[0]).toBe(4) // wheel
  })
  it('double K split: same pair and kickers tie', () => {
    const board = h('Kd 7c 4s 9h 2d')
    const a = bestHand([...h('Ks Ac'), ...board])
    const b = bestHand([...h('Kh Ad'), ...board])
    expect(compareScores(a, b)).toBe(0)
  })
  it('kicker breaks tie', () => {
    const board = h('Kd 7c 4s 9h 2d')
    expect(compareScores(bestHand([...h('Ks Ac'), ...board]), bestHand([...h('Kh Qd'), ...board]))).toBeGreaterThan(0)
  })
  it('board plays -> tie', () => {
    const board = h('As Ks Qs Js Ts')
    expect(compareScores(bestHand([...h('2d 3c'), ...board]), bestHand([...h('4d 5c'), ...board]))).toBe(0)
  })
})
describe('side pots', () => {
  it('builds main and side', () => {
    const pots = buildPots([{ id: 'a', total: 50 }, { id: 'b', total: 100 }, { id: 'c', total: 100 }])
    expect(pots).toEqual([{ amount: 150, eligible: ['a', 'b', 'c'] }, { amount: 100, eligible: ['b', 'c'] }])
  })
})
describe('hand flow', () => {
  it('chips are conserved through a full hand', () => {
    const t = createTable({ sb: 1, bb: 2 })
    ;['a', 'b', 'c'].forEach((id, i) => { addPlayer(t, { id, name: id, avatar: '🙂' }); sit(t, id, i, 100 + i * 50) })
    expect(startHand(t)).toBe(null)
    expect(t.phase).toBe('cut')
    cutDeck(t, 20)
    let guard = 0
    while (t.toAct && guard++ < 50) act(t, t.toAct, 'call')
    expect(t.phase).toBe('showdown')
    const total = Object.values(t.players).reduce((s, p) => s + p.stack, 0)
    expect(total).toBe(100 + 150 + 200)
    expect(potTotal(t)).toBeGreaterThan(0)
  })
  it('everyone all-in runs out board', () => {
    const t = createTable({ sb: 1, bb: 2 })
    ;['a', 'b'].forEach((id, i) => { addPlayer(t, { id, name: id, avatar: '🙂' }); sit(t, id, i, 100) })
    startHand(t); cutDeck(t, 10)
    act(t, t.toAct, 'allin'); act(t, t.toAct, 'call')
    expect(t.phase).toBe('showdown')
    expect(t.board.length).toBe(5)
    expect(Object.values(t.players).reduce((s, p) => s + p.stack, 0)).toBe(200)
  })
})
describe('short all-ins and uncalled chips', () => {
  const table = (stacks) => {
    const t = createTable({ sb: 1, bb: 2 })
    stacks.forEach((s, i) => { const id = 'abc'[i]; addPlayer(t, { id, name: id, avatar: '🙂' }); sit(t, id, i, s) })
    startHand(t); cutDeck(t, 10)
    return t
  }
  it('a short all-in does not let the raiser raise again', () => {
    const t = table([1000, 1000, 130])
    const first = t.toAct
    act(t, first, 'raise', 100)
    while (t.toAct !== 'c') act(t, t.toAct, 'call')
    act(t, 'c', 'allin')
    expect(legal(t, t.toAct)).toMatchObject({ canRaise: false, canAllIn: false })
    expect(act(t, t.toAct, 'raise', 400)).toMatch(/not reopened/)
    expect(act(t, t.toAct, 'call')).toBe(null)
  })
  it('chips nobody called are marked as handed back, not won', () => {
    const t = table([1000, 100])
    act(t, t.toAct, t.toAct === 'a' ? 'allin' : 'call')
    while (t.toAct) act(t, t.toAct, t.toAct === 'a' ? 'allin' : 'call')
    expect(t.results.pots.filter((p) => p.refund).map((p) => [p.amount, p.winners])).toEqual([[900, ['a']]])
  })
})

describe('what settled a hand with the same name', () => {
  const board = ['Th', '8h', '4s', '3s', '3h']
  it('names the kicker when both hold the pair on the table', () => {
    expect(decidingCard(bestHand(['As', '2c', ...board]), bestHand(['9h', 'Jc', ...board]))).toEqual({ win: 14, lose: 11, kicker: true })
  })
  it('a higher pair is not a kicker, and different hand names need no extra line', () => {
    expect(decidingCard(bestHand(['Ks', 'Kc', '2d', '5h', '9c']), bestHand(['Qs', 'Qc', '2d', '5h', '9c']))).toEqual({ win: 13, lose: 12, kicker: false })
    expect(decidingCard(bestHand(['4d', '4c', ...board]), bestHand(['9h', 'Jc', ...board]))).toBeNull()
  })
})
