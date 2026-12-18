import { describe, it, expect } from 'vitest'
import * as C from './engine'
const ctx = { isHost: false, timer() {} }
const ids = ['a', 'b', 'c']
describe('chaos control', () => {
  it('every command targets someone else’s control, labels are unique', () => {
    const st = C.create(ids, {}, ctx)
    const labels = Object.values(st.controls).flat().map((c) => c.label); expect(new Set(labels).size).toBe(labels.length)
    ids.forEach((p) => { expect(st.cmds[p].ctl.startsWith(p + ':')).toBe(false) })
  })
  it('doing the command on the other phone completes it; wrong action does not', () => {
    const st = C.create(ids, {}, ctx)
    const cmd = st.cmds.a; const owner = cmd.ctl.split(':')[0]; const c = st.controls[owner].find((x) => x.id === cmd.ctl)
    if (cmd.type !== 'button') C.handle(st, owner, { a: 'ctl', id: c.id, v: cmd.type === 'toggle' ? 1 - cmd.val : (cmd.val + 1) % 5 }, ctx)
    expect(st.done).toBe(0)
    C.handle(st, owner, { a: 'ctl', id: c.id, v: cmd.val }, ctx)
    expect(st.done).toBeGreaterThanOrEqual(1); expect(st.cmds.a.ctl).not.toBe(c.id)
    expect(C.handle(st, 'a', { a: 'ctl', id: c.id, v: 1 }, ctx)).toBe(null) // not on a's panel
  })
  it('timeouts hurt the ship until it explodes; winning at the goal', () => {
    const st = C.create(ids, {}, ctx)
    for (let i = 0; i < 60 && st.phase === 'play'; i++) { Object.values(st.cmds).forEach((c) => { c.deadline = Date.now() - 1 }); C.onTimer(st, 't', ctx) }
    expect(st.phase).toBe('over'); expect(st.winner).toBe(false)
    const s2 = C.create(ids, {}, ctx); s2.goal = 1
    const cmd = s2.cmds.a, owner = cmd.ctl.split(':')[0]; C.handle(s2, owner, { a: 'ctl', id: cmd.ctl, v: cmd.val }, ctx)
    expect(s2.winner).toBe(true)
  })
})
