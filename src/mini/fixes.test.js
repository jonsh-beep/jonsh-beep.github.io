// regressions found while checking every game's rules
import { describe, expect, it } from 'vitest'
import * as bomb from './bomb/engine'
import * as chaos from './chaos/engine'
import * as gate from './gate/engine'
import * as doudizhu from './doudizhu/engine'
import * as arch from './architects/engine'
import * as codenames from './codenames/engine'
import { MINI } from './registry'
import { winnerNames } from '../views/TVScreen'

const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + i)
const clock = () => { const timers = {}; return { timers, ctx: (isHost = false) => ({ isHost, timer: (k, ms) => { if (ms === null) delete timers[k]; else timers[k] = ms } }) } }

describe('after the TV reloads', () => {
  it('the bomb and the console have a resume and set their clocks again', () => {
    for (const id of ['bomb', 'chaos']) {
      const { timers, ctx } = clock(), st = MINI[id].create(ids(3), { ...MINI[id].defaults }, ctx())
      delete timers.t
      MINI[id].resume(st, ctx())
      expect(timers.t).toBeGreaterThan(0)
    }
  })
})

describe('english', () => {
  it('every bomb manual line and console order has an English version', () => {
    for (let k = 0; k < 20; k++) {
      const st = bomb.create(ids(3), { ...bomb.defaults }, clock().ctx())
      const lines = ids(3).flatMap((p) => bomb.priv(st, p)?.page || [])
      expect(lines.length).toBeGreaterThan(0)
      lines.forEach((l) => expect(l.en).not.toMatch(/[\u4e00-\u9fff]|undefined/))
      const c = chaos.create(ids(4), { ...chaos.defaults }, clock().ctx())
      ids(4).forEach((p) => expect(chaos.priv(c, p).cmd.en).not.toMatch(/[\u4e00-\u9fff]|undefined/))
    }
  })
  it('shows what a computer player is shouting, and lets the host skip', () => {
    const { ctx } = clock(), st = chaos.create(['p0', 'bot-1'], { ...chaos.defaults }, ctx())
    expect(chaos.pub(st).shouts.map((s) => s.pid)).toEqual(['bot-1'])
    const before = st.cmds.p0
    chaos.handle(st, 'p0', { a: 'next' }, ctx(true))
    expect(st.cmds.p0).not.toBe(before)
  })
})

describe('wrong results', () => {
  it('a gate clock running out never smuggles', () => {
    const { ctx } = clock(), st = gate.create(ids(3), {}, ctx())
    const who = st.order.find((p) => p !== st.guard)
    st.hands[who] = st.hands[who].filter((c) => !gate.GOODS[gate.kindOf(c)].legal).concat(gate.idsOfKind('wine'))
    gate.onTimer(st, 't', ctx())
    expect(st.bags[who].cards).toEqual([])
  })
  it('skipping the farmers leaves the landlord to answer a redouble', () => {
    const { ctx } = clock(), st = doudizhu.create(ids(3), {}, ctx())
    Object.assign(st, { phase: 'double', landlord: 'p0', partners: [], doubles: { p1: true }, redouble: null })
    doudizhu.onTimer(st, 't', ctx())
    expect(st.phase).toBe('double')
    expect(st.redouble).toBe(null)
  })
  it('an automaton saves a card even with a full hand of one kind', () => {
    const me = { stage: 0, mat: { ...Object.fromEntries([...arch.MATS, 'gold'].map((r) => [r, 0])), wood: 3 }, tokens: ['automaton'] }
    expect(arch.payment(me, { kind: 'same', n: 3 }).spend).toEqual({ wood: 2 })
  })
  it('a locked card cannot be swapped', () => {
    const { ctx } = clock(), G = MINI.take5, st = G.create(ids(3), { ...G.defaults }, ctx())
    const [a, b] = G.priv(st, 'p0').hand
    G.handle(st, 'p0', { a: 'pick', card: a }, ctx())
    G.handle(st, 'p0', { a: 'pick', card: b }, ctx())
    expect(st.picked.p0).toBe(a)
  })
  it('the market game refuses a made-up share', () => {
    const { ctx } = clock(), G = MINI.stock, st = G.create(ids(3), { ...G.defaults }, ctx())
    expect(G.handle(st, 'p0', { a: 'trade', s: 'toString', d: 1 }, ctx())).toBe('bad trade')
    expect(st.cash.p0).toBe(1000)
  })
  it('congratulates the named winner, or everyone tied at the top', () => {
    const players = [{ id: 'p0', name: 'A' }, { id: 'p1', name: 'B' }]
    expect(winnerNames({ players, mg: { order: ['p0', 'p1'], scores: { p0: 5, p1: 5 }, winner: 'p1' } })).toBe('B')
    expect(winnerNames({ players, mg: { order: ['p0', 'p1'], scores: { p0: 5, p1: 5 } } })).toBe('A、B')
    expect(winnerNames({ players, mg: { order: ['p0', 'p1'] } })).toBe(null)
  })
})

describe('phones', () => {
  it('a human thief can move (the message type is the envelope, not the transport)', () => {
    const st = MINI.thief.create(ids(3), { ...MINI.thief.defaults }, clock().ctx())
    const o = MINI.thief.priv(st, st.thief).options[0]
    expect(MINI.thief.handle(st, st.thief, { type: 'mg', a: 'move', to: o.to }, clock().ctx())).toBeNull()
    expect(st.thiefAt).toBe(o.to)
  })
  it('the camel screens never carry the dice order', () => {
    const st = MINI.camel.create(ids(3), { ...MINI.camel.defaults }, clock().ctx())
    st.dice = ['purple', 'red', 'blue']
    expect(MINI.camel.pub(st).dice).toEqual(['red', 'blue', 'purple'])
  })
  it('the bomb keypad still works on a game read back from storage', () => {
    const made = bomb.create(ids(3), { ...bomb.defaults }, clock().ctx())
    const st = JSON.parse(JSON.stringify(made))
    st.phase = 'play'; st.stage = st.stages.findIndex((s) => s.type === 'symbols')
    const s = st.stages[st.stage], i = s.show.findIndex((x) => x[0] === s.order[0][0])
    bomb.handle(st, bomb.defuser(st), { a: 'sym', i }, clock().ctx())
    expect(s.done).toEqual([i])
  })
  it('a codenames skip keeps a spymaster who is still there', () => {
    const st = codenames.create(ids(6), { ...MINI.codenames.defaults }, clock().ctx())
    const team = st.turn, was = st.spy[team]
    codenames.handle(st, 'host', { a: 'next' }, { ...clock().ctx(true), online: () => true })
    expect([st.spy[team], st.turn === team]).toEqual([was, false])
    st.turn = team
    codenames.handle(st, 'host', { a: 'next' }, { ...clock().ctx(true), online: (p) => p !== was })
    expect(st.spy[st.turn]).not.toBe(was)
  })
})
