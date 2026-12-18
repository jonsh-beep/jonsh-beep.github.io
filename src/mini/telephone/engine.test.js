import { describe, it, expect } from 'vitest'
import * as E from './engine'

const ctx = { isHost: false, timer() {} }
const ids = ['a', 'b', 'c', 'd']
const strokes = [{ c: '#000', w: 8, p: [[1, 1], [20, 20]] }]
describe('telephone', () => {
  it('passes every chain through different players and reaches playback', () => {
    const st = E.create(ids, { steps: 3 }, ctx)
    expect(st.steps).toBe(3)
    ids.forEach((id) => E.handle(st, id, { a: 'submit', text: 'hi ' + id }, ctx))
    expect(st.step).toBe(2)
    ids.forEach((id) => {
      const from = E.priv(st, id).from
      expect(from.by).not.toBe(id) // never your own sentence
      E.handle(st, id, { a: 'submit', strokes }, ctx)
    })
    expect(st.step).toBe(3)
    ids.forEach((id) => { expect(E.priv(st, id).from.type).toBe('draw'); E.handle(st, id, { a: 'submit', text: 'guess' }, ctx) })
    expect(st.phase).toBe('play')
    st.chains.forEach((c) => { expect(c.entries.length).toBe(3); expect(new Set(c.entries.map((e) => e.by)).size).toBe(3) })
  })
  it('timeout auto-fills and advances', () => {
    const st = E.create(ids, { steps: 3 }, ctx)
    E.handle(st, 'a', { a: 'submit', text: 'x' }, ctx)
    E.onTimer(st, 'step', ctx)
    expect(st.step).toBe(2)
    expect(st.chains.every((c) => c.entries.length === 1)).toBe(true)
  })
  it('steps are capped by player count and odd', () => {
    expect(E.create(ids, { steps: 5 }, ctx).steps).toBe(3)
    expect(E.create(['a', 'b', 'c', 'd', 'e'], { steps: 5 }, ctx).steps).toBe(5)
  })
  it('playback walks all entries then ends', () => {
    const st = E.create(ids, { steps: 3 }, ctx)
    ids.forEach((id) => E.handle(st, id, { a: 'submit', text: 't' }, ctx)); ids.forEach((id) => E.handle(st, id, { a: 'submit', strokes }, ctx)); ids.forEach((id) => E.handle(st, id, { a: 'submit', text: 'g' }, ctx))
    let guard = 0
    while (st.phase === 'play' && guard++ < 100) E.onTimer(st, 'pb', ctx)
    expect(st.phase).toBe('over')
  })
  it('serial mode: one actor at a time, chains in turn, nobody repeats in a chain', () => {
    const st = E.create(ids, { steps: 3, mode: 'serial' }, ctx)
    let guard = 0
    while (st.phase === 'step' && guard++ < 50) {
      const a = E.actor(st)
      ids.filter((i) => i !== a).forEach((i) => expect(E.handle(st, i, { a: 'submit', text: 'x' }, ctx)).toBe('not your turn'))
      const t = E.stepType(st.step)
      E.handle(st, a, t === 'draw' ? { a: 'submit', strokes } : { a: 'submit', text: 'w' }, ctx)
    }
    expect(st.phase).toBe('play')
    st.chains.forEach((c) => { expect(c.entries.length).toBe(3); expect(new Set(c.entries.map((e) => e.by)).size).toBe(3) })
  })
})
