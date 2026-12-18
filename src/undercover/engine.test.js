import { describe, it, expect } from 'vitest'
import * as U from './engine'

const ids = ['a', 'b', 'c', 'd', 'e']
const mk = (opts = { spies: 1, white: false }) => U.create(ids, opts, ['包子', '馒头'], 'x')
const finishReveal = (st) => ids.forEach((id) => U.seen(st, id))
const voteAll = (st, target, except = []) => st.players.filter((p) => p.alive).forEach((p) => { if (p.id !== target && !except.includes(p.id)) U.vote(st, p.id, target) })

describe('setup', () => {
  it('assigns roles and words', () => {
    const st = mk({ spies: 1, white: true })
    expect(st.players.filter((p) => p.role === 'spy').length).toBe(1)
    expect(st.players.filter((p) => p.role === 'white').length).toBe(1)
    st.players.forEach((p) => { if (p.role === 'civ') expect(p.word).toBe('包子'); if (p.role === 'spy') expect(p.word).toBe('馒头'); if (p.role === 'white') expect(p.word).toBe(null) })
  })
  it('refuses too many undercover', () => { expect(U.create(['a', 'b', 'c'], { spies: 2 }, ['x', 'y']).error).toBeTruthy() })
})
describe('flow', () => {
  it('reveal -> speak -> vote -> eliminate spy -> civilians win', () => {
    const st = mk()
    finishReveal(st)
    expect(st.phase).toBe('speak')
    for (let i = 0; i < 5; i++) U.doneSpeaking(st)
    expect(st.phase).toBe('vote')
    const spy = st.players.find((p) => p.role === 'spy').id
    voteAll(st, spy)
    U.vote(st, spy, st.players.find((p) => p.id !== spy).id)
    expect(st.phase).toBe('over')
    expect(st.winner).toBe('civ')
  })
  it('eliminating a civilian continues, then spy wins when outnumbering', () => {
    const st = mk()
    finishReveal(st); U.beginSpeak(st); st.phase = 'vote'
    const civ = st.players.find((p) => p.role === 'civ').id
    voteAll(st, civ); U.vote(st, civ, st.players.find((p) => p.id !== civ).id)
    expect(st.phase).toBe('result')
    expect(st.elim.id).toBe(civ)
    U.nextRound(st)
    expect(st.phase).toBe('speak')
    expect(st.round).toBe(2)
  })
  it('tie triggers a revote then no elimination', () => {
    const six = ['a', 'b', 'c', 'd', 'e', 'f']
    const st = U.create(six, { spies: 1 }, ['x', 'y'])
    six.forEach((id) => U.seen(st, id)); st.phase = 'vote'
    // a,b,c vote d ; d,e,f vote a -> 3:3 tie
    ;[['a', 'd'], ['b', 'd'], ['c', 'd'], ['d', 'a'], ['e', 'a'], ['f', 'a']].forEach(([v, t]) => U.vote(st, v, t))
    expect(st.note).toBe('tie-revote')
    expect(st.candidates.sort()).toEqual(['a', 'd'])
    expect(U.vote(st, 'b', 'e')).toBe('invalid vote')
    ;[['a', 'd'], ['b', 'd'], ['c', 'd'], ['d', 'a'], ['e', 'a'], ['f', 'a']].forEach(([v, t]) => U.vote(st, v, t))
    expect(st.note).toBe('tie-none')
    expect(st.phase).toBe('result')
    expect(st.players.every((p) => p.alive)).toBe(true)
  })
  it("Mr White guesses the civilians' word right and wins", () => {
    const st = U.create(ids, { spies: 1, white: true }, ['包子', '馒头'])
    finishReveal(st); st.phase = 'vote'
    const w = st.players.find((p) => p.role === 'white').id
    voteAll(st, w); U.vote(st, w, st.players.find((p) => p.id !== w).id)
    expect(st.phase).toBe('guess')
    U.guess(st, w, ' 包子 ')
    expect(st.winner).toBe('white')
  })
  it('wrong guess moves on', () => {
    const st = U.create(ids, { spies: 1, white: true }, ['包子', '馒头'])
    finishReveal(st); st.phase = 'vote'
    const w = st.players.find((p) => p.role === 'white').id
    voteAll(st, w); U.vote(st, w, st.players.find((p) => p.id !== w).id)
    U.guess(st, w, '饺子')
    expect(st.phase).toBe('result')
  })
})
