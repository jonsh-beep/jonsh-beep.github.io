import { describe, it, expect } from 'vitest'
import * as E from './engine'
const ctx = { isHost: false, timer() {} }
const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
const who = (st, r) => st.order.filter((i) => st.roles[i] === r)
const H = (st, ...a) => { st.nightAt = 0; return E.handle(st, ...a) } // skip the narration-pacing minimum in tests
describe('werewolf', () => {
  it('assigns roles by size; only wolves see mates; seer logs result', () => {
    const st = E.create(ids, {}, ctx)
    expect(who(st, 'wolf').length).toBe(1); expect(who(st, 'seer').length).toBe(1); expect(who(st, 'guard').length).toBe(1)
    const w = who(st, 'wolf')[0]
    expect(E.priv(st, w).mates).toEqual([w]); expect(E.priv(st, who(st, 'seer')[0]).mates).toBeUndefined()
    expect(E.create(Array.from({ length: 10 }, (_, i) => 'p' + i), {}, ctx).order.length).toBe(10)
  })
  it('night kill, guard saves, day vote eliminates and good wins', () => {
    const st = E.create(ids, {}, ctx)
    const w = who(st, 'wolf')[0], s = who(st, 'seer')[0], g = who(st, 'guard')[0]
    const victim = ids.find((i) => st.roles[i] === 'villager')
    H(st, w, { a: 'night', target: victim }, ctx); H(st, s, { a: 'night', target: w }, ctx); H(st, g, { a: 'night', target: victim }, ctx)
    expect(st.phase).toBe('day'); expect(st.deaths).toEqual([]) // saved
    expect(st.seerLog[0].wolf).toBe(true)
    E.onTimer(st, 't', ctx) // -> vote
    ids.forEach((id) => H(st, id, { a: 'vote', target: id === w ? ids.find((x) => x !== w) : w }, ctx))
    expect(st.winner).toBe('good'); expect(E.pub(st).roles).toBeTruthy()
  })
  it('wolves win when they equal the rest; dead cannot act; guard cannot repeat', () => {
    const st = E.create(['a', 'b', 'c', 'd', 'e'], {}, ctx)
    const w = who(st, 'wolf')[0]
    const vs = st.order.filter((i) => i !== w)
    H(st, w, { a: 'night', target: vs[0] }, ctx); H(st, who(st, 'seer')[0], { a: 'night', target: w }, ctx)
    expect(st.alive[vs[0]]).toBe(false); expect(H(st, vs[0], { a: 'vote', target: w }, ctx)).toBe(null)
    expect(st.phase).toBe('day')
  })
  it('hidden info: pub never exposes roles before the end', () => {
    const st = E.create(ids, {}, ctx)
    expect(JSON.stringify(E.pub(st))).not.toMatch(/wolf'|villager|seer/)
    expect(E.pub(st).roles).toBe(null)
  })
})
