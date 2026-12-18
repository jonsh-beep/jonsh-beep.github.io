import { describe, it, expect } from 'vitest'
import * as A from './engine'
const ctx = { isHost: false, timer() {} }
const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
const run = (st, f) => { let g = 0; while (st.phase !== 'over' && g++ < 200) f(st) }
describe('avalon', () => {
  it('knowledge: merlin sees evil, percival sees wizards, evil see allies, servants see nothing', () => {
    const st = A.create(ids, {}, ctx)
    const by = (r) => ids.find((i) => st.roles[i] === r)
    expect(A.priv(st, by('merlin')).seen.length).toBe(3)
    expect(A.priv(st, by('percival')).seen.map((s) => s.p).sort()).toEqual([by('merlin'), by('morgana')].sort())
    expect(A.priv(st, by('assassin')).seen.length).toBe(2)
    ids.filter((i) => st.roles[i] === 'servant').forEach((i) => expect(A.priv(st, i).seen).toEqual([]))
    expect(JSON.stringify(A.pub(st))).not.toMatch(/merlin|assassin|morgana/)
  })
  it('only evil can fail a quest; 3 successes then assassin guess decides', () => {
    const st = A.create(['a', 'b', 'c', 'd', 'e'], {}, ctx)
    for (let k = 0; k < 3; k++) {
      const L = A.leader(st); const size = st.quests[st.q].size
      A.handle(st, L, { a: 'team', team: st.order.slice(0, size) }, ctx)
      st.order.forEach((p) => A.handle(st, p, { a: 'vote', v: 'yes' }, ctx))
      expect(st.phase).toBe('quest')
      st.team.forEach((p) => A.handle(st, p, { a: 'play', v: 'fail' }, ctx))
      const evilOnTeam = st.team.filter((p) => A.isEvil(st, p)).length
      if (evilOnTeam === 0) expect(st.quests[st.q].result).toBe('success')
      // force success to continue deterministically
      st.quests[st.q].result = 'success'; A.onTimer(st, 't', ctx)
    }
    expect(st.phase).toBe('snipe')
    const assassin = st.order.find((p) => st.roles[p] === 'assassin'), merlin = st.order.find((p) => st.roles[p] === 'merlin')
    expect(A.handle(st, merlin, { a: 'snipe', target: assassin }, ctx)).toBe('not allowed')
    A.handle(st, assassin, { a: 'snipe', target: merlin }, ctx)
    expect(st.winner).toBe('evil'); expect(A.pub(st).roles).toBeTruthy()
  })
  it('five rejected teams = evil wins; wrong team size rejected', () => {
    const st = A.create(ids, {}, ctx)
    expect(A.handle(st, A.leader(st), { a: 'team', team: ['a'] }, ctx)).toMatch(/pick/)
    for (let i = 0; i < 5; i++) {
      const L = A.leader(st); A.handle(st, L, { a: 'team', team: st.order.slice(0, st.quests[0].size) }, ctx)
      st.order.forEach((p) => A.handle(st, p, { a: 'vote', v: 'no' }, ctx)); if (st.phase === 'votereveal') A.onTimer(st, 't', ctx)
    }
    expect(st.winner).toBe('evil'); expect(st.why).toBe('rejects')
  })
  it('timeouts finish a whole game', () => {
    const st = A.create(ids, {}, ctx); run(st, (s) => A.onTimer(s, 't', ctx)); expect(st.phase).toBe('over')
  })
})
