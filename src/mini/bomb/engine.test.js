import { describe, it, expect } from 'vitest'
import * as B from './engine'
const ctx = { isHost: false, timer() {} }
const ids = ['a', 'b', 'c', 'd']
const play = (st) => { B.handle(st, 'a', { a: 'next' }, { ...ctx, isHost: true }) }
const solveStage = (st) => {
  const d = B.defuser(st), s = st.stages[st.stage]
  if (s.type === 'wires') B.handle(st, d, { a: 'cut', i: s.target }, ctx)
  else if (s.type === 'symbols') s.order.forEach((sym) => B.handle(st, d, { a: 'sym', i: s.show.indexOf(sym) }, ctx))
  else if (s.need.kind === 'tap') { B.handle(st, d, { a: 'press' }, ctx); B.handle(st, d, { a: 'release' }, ctx) }
  else { B.handle(st, d, { a: 'press' }, ctx); s.pressAt = Date.now() - 1000; st.rem = (s.need.digit + 10) * 1000 + 500; B.handle(st, d, { a: 'release' }, ctx) }
}
describe('bomb', () => {
  it('only experts get manual pages, defuser gets the bomb; pages together hold every rule; pub leaks nothing', () => {
    const st = B.create(ids, {}, ctx); play(st)
    const d = B.defuser(st)
    expect(B.priv(st, d).role).toBe('defuser'); expect(B.priv(st, d).page).toBeUndefined()
    const experts = ids.filter((i) => i !== d)
    experts.forEach((e) => expect(B.priv(st, e).page.length).toBeGreaterThan(0))
    expect(experts.reduce((s, e) => s + B.priv(st, e).page.length, 0)).toBe(4 + 5 + 1)
    expect(B.priv(st, experts[0]).view).toBeUndefined()
    expect(JSON.stringify(B.pub(st))).not.toMatch(/target|digit|"wires":\[|"cut"/)
  })
  it('wrong cuts speed the clock up and cost time; correct stages freeze it; all 3 = defused', () => {
    const st = B.create(ids, {}, ctx); play(st)
    const d = B.defuser(st); const s = st.stages[0]
    if (s.type === 'wires') { const bad = [0, 1, 2, 3, 4].find((i) => i !== s.target); const r0 = st.rem; B.handle(st, d, { a: 'cut', i: bad }, ctx); expect(st.speed).toBe(1.5); expect(st.rem).toBe(r0 - 5000) }
    else { st.strikes = 0; B.handle(st, d, { a: 'press' }, ctx); st.stages[0].pressAt = Date.now() - (s.need?.kind === 'tap' ? 2000 : 0); B.handle(st, d, { a: 'release' }, ctx) }
    for (let i = 0; i < 3 && st.phase === 'play'; i++) solveStage(st)
    expect(st.phase).toBe('result'); expect(st.outcome).toBe('defused'); expect(st.defused).toBe(1)
  })
  it('timer: frozen after a solve, then boom when time runs out', () => {
    const st = B.create(ids, {}, ctx); play(st); solveStage(st)
    const r = st.rem; st.last = Date.now() - 1000; B.onTimer(st, 't', ctx); expect(st.rem).toBe(r) // frozen
    st.frozenUntil = 0; st.rem = 500; st.last = Date.now() - 2000; B.onTimer(st, 't', ctx)
    expect(st.phase).toBe('result'); expect(st.outcome).toBe('boom')
  })
  it('roles rotate each round and the game ends', () => {
    const st = B.create(ids, { rounds: 3 }, ctx); const ds = []
    for (let g = 0; g < 40 && st.phase !== 'over'; g++) { if (st.phase === 'brief' && ds[ds.length - 1] !== st.round + ':' + B.defuser(st)) ds.push(st.round + ':' + B.defuser(st)); B.onTimer(st, 't', ctx); if (st.phase === 'play') { st.rem = 0; B.onTimer(st, 't', ctx) } }
    expect(st.phase).toBe('over'); expect(new Set(ds.map((x) => x.split(':')[1])).size).toBe(3)
  })
  it('wire rule target is always a valid wire', () => { for (let i = 0; i < 300; i++) { const { stage } = B.makeWires(); expect(stage.target).toBeGreaterThanOrEqual(0); expect(stage.target).toBeLessThan(5) } })
})
