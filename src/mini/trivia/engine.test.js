import { describe, it, expect } from 'vitest'
import * as E from './engine'
const ctx = { isHost: false, timer() {} }
const ids = ['a', 'b', 'c']
describe('trivia', () => {
  it('rejects lies equal to the truth and hides authors until reveal', () => {
    const st = E.create(ids, { rounds: 2 }, ctx)
    const truth = E.pub(st).question && st.facts.length && require_truth(st)
    expect(E.handle(st, 'a', { a: 'lie', text: truth }, ctx)).toMatch(/truth/)
    ids.forEach((id, i) => E.handle(st, id, { a: 'lie', text: 'lie' + i }, ctx))
    expect(st.phase).toBe('vote')
    const p = E.pub(st)
    expect(p.options.length).toBe(4)
    expect(p.options.every((o) => o.authors === undefined && o.truth === undefined)).toBe(true)
  })
  it('scores truth and fooled friends', () => {
    const st = E.create(ids, { rounds: 2 }, ctx)
    ids.forEach((id, i) => E.handle(st, id, { a: 'lie', text: 'lie' + i }, ctx))
    const truthOpt = st.options.find((o) => o.truth).id
    const aLie = st.options.find((o) => o.authors.includes('a')).id
    expect(E.handle(st, 'a', { a: 'vote', id: aLie }, ctx)).toMatch(/own/)
    E.handle(st, 'a', { a: 'vote', id: truthOpt }, ctx)
    E.handle(st, 'b', { a: 'vote', id: aLie }, ctx)
    E.handle(st, 'c', { a: 'vote', id: aLie }, ctx)
    expect(st.phase).toBe('reveal')
    expect(st.scores).toEqual({ a: 1000 + 500 + 500, b: 0, c: 0 })
  })
  it('duplicate lies merge, game ends after all rounds', () => {
    const st = E.create(ids, { rounds: 2 }, ctx)
    ids.forEach((id) => E.handle(st, id, { a: 'lie', text: '同一个' }, ctx))
    expect(st.options.length).toBe(2)
    for (let i = 0; i < 12 && st.phase !== 'over'; i++) E.onTimer(st, 't', ctx)
    expect(st.phase).toBe('over')
  })
})
function require_truth(st) { return st.facts.length ? E.__truth?.(st) ?? truthOf(st) : '' }
import { FACTS } from '../../data/triviaFacts'
function truthOf(st) { return FACTS[st.facts[st.round]][1] }
