import { describe, it, expect } from 'vitest'
import * as E from './engine'
const ctx = { isHost: false, timer() {} }
const ids = ['a', 'b', 'c']
describe('wavelength', () => {
  it('scores by distance and rotates the psychic', () => {
    const st = E.create(ids, {}, ctx)
    expect(st.rounds).toBe(9) // three turns each
    const ps = E.psychic(st)
    expect(E.priv(st, ps).target).toBe(st.target)
    ids.filter((i) => i !== ps).forEach((id, k) => { expect(E.priv(st, id).target).toBe(null); E.handle(st, id, { a: 'lock', value: k === 0 ? st.target : (st.target <= 50 ? st.target + 40 : st.target - 40) }, ctx) })
    expect(st.phase).toBe('reveal')
    const pts = ids.filter((i) => i !== ps).map((i) => st.last.results[i].pts)
    expect(pts[0]).toBe(4); expect(pts[1]).toBe(0)
    expect(st.scores[ps]).toBe(2)
    E.onTimer(st, 't', ctx)
    expect(st.round).toBe(1); expect(E.psychic(st)).not.toBe(ps)
  })
  it('psychic cannot guess; game ends after all rounds', () => {
    const st = E.create(ids, {}, ctx)
    expect(E.handle(st, E.psychic(st), { a: 'lock', value: 50 }, ctx)).toBe('not allowed')
    for (let i = 0; i < 20 && st.phase !== 'over'; i++) E.onTimer(st, 't', ctx)
    expect(st.phase).toBe('over')
  })
  it('point bands', () => { expect([0, 3, 4, 8, 9, 14, 15].map(E.pointsFor)).toEqual([4, 4, 3, 3, 2, 2, 0]) })
})
