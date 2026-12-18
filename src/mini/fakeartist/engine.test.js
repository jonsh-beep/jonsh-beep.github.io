import { describe, it, expect } from 'vitest'
import * as E from './engine'
const ctx = { isHost: false, timer() {} }
const ids = ['a', 'b', 'c', 'd']
const stroke = { c: '#f00', w: 10, p: [[1, 1], [50, 50]] }
const play = (st) => { let g = 0; while (st.phase === 'draw' && g++ < 50) E.handle(st, E.current(st), { a: 'stroke', stroke }, ctx) }
describe('fake artist', () => {
  it('only the fake lacks the word; category is shared', () => {
    const st = E.create(ids, {}, ctx)
    ids.forEach((id) => { const p = E.priv(st, id); expect(p.category).toBe(st.category); expect(p.word === null).toBe(id === st.fake) })
  })
  it('turns are enforced, 2 laps = 8 strokes, then vote', () => {
    const st = E.create(ids, { laps: 2 }, ctx)
    const wrong = ids.find((i) => i !== E.current(st))
    expect(E.handle(st, wrong, { a: 'stroke', stroke }, ctx)).toBe('not your turn')
    play(st)
    expect(st.strokes.length).toBe(8)
    expect(st.phase).toBe('vote')
  })
  it('caught fake can still win by guessing the word', () => {
    const st = E.create(ids, {}, ctx); play(st)
    ids.forEach((id) => E.handle(st, id, { a: 'vote', target: id === st.fake ? ids.find((x) => x !== id) : st.fake }, ctx))
    expect(st.phase).toBe('guess')
    E.handle(st, st.fake, { a: 'guess', text: st.word }, ctx)
    expect(st.winner).toBe('fake')
  })
  it('wrong guess -> artists win; uncaught -> fake wins', () => {
    const st = E.create(ids, {}, ctx); play(st)
    ids.forEach((id) => E.handle(st, id, { a: 'vote', target: id === st.fake ? ids.find((x) => x !== id) : st.fake }, ctx))
    E.handle(st, st.fake, { a: 'guess', text: 'zzz' }, ctx)
    expect(st.winner).toBe('artists')
    const s2 = E.create(ids, {}, ctx); play(s2)
    const innocent = ids.find((i) => i !== s2.fake)
    ids.forEach((id) => E.handle(s2, id, { a: 'vote', target: id === innocent ? s2.fake : innocent }, ctx))
    expect(s2.winner).toBe('fake')
  })
})
