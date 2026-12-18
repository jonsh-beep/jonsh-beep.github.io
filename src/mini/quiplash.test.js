import { describe, it, expect } from 'vitest'
import * as Q from './quiplash/index.jsx'
const ctx = { isHost: false, timer() {} }
const ids = ['a', 'b', 'c', 'd']
describe('quiplash', () => {
  it('every player answers 2 prompts, voting is anonymous and excludes duellists', () => {
    const st = Q.create(ids, {}, ctx)
    ids.forEach((id) => { const tasks = Q.priv(st, id).tasks; expect(tasks.length).toBe(2); tasks.forEach((tk) => Q.handle(st, id, { a: 'answer', i: tk.i, text: 'x' + id }, ctx)) })
    expect(st.phase).toBe('vote')
    const p = Q.pub(st); expect(p.match.a).toBeUndefined(); expect(p.match.voters.length).toBe(2)
    const mu = st.mus[0]
    expect(Q.handle(st, mu.a, { a: 'vote', target: 'A' }, ctx)).toBe('cannot vote')
    const vs = p.match.voters; vs.forEach((v) => Q.handle(st, v, { a: 'vote', target: 'A' }, ctx))
    expect(st.phase).toBe('reveal'); expect(st.scores[mu.a]).toBe(200 + 300); expect(st.scores[mu.b]).toBe(0)
  })
  it('plays through to over', () => {
    const st = Q.create(['a', 'b', 'c'], {}, ctx)
    for (let i = 0; i < 40 && st.phase !== 'over'; i++) Q.onTimer(st, 't', ctx)
    expect(st.phase).toBe('over')
  })
})
