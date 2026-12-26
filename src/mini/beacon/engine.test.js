import { describe, it, expect } from 'vitest'
import * as E from './engine'

const ctx = (isHost = false) => ({ isHost, timer() {} })
const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + i)
let next = 9000
const card = (k) => ({ id: ++next, k })
// everyone takes whatever the clock hands them, and the fight begins
const started = (n) => { const st = E.create(ids(n), {}, ctx()); while (st.phase === 'pick') E.onTimer(st, 't', ctx()); return st }
// a table with known seats, roles and heroes without special skills; p0 is the Lord and it is their turn
const table = (n = 5) => {
  const st = started(n)
  st.order = ids(n)
  const roles = E.TABLE[n]
  st.order.forEach((p, i) => { st.role[p] = roles[i]; st.hero[p] = 'sunquan'; st.max[p] = 4; st.hp[p] = 4; st.hand[p] = []; st.equip[p] = {}; st.aggro[p] = 0; delete st.dead[p] })
  st.turn = 'p0'; st.phase = 'play'; st.struck = 0; st.queue = []; st.ask = null
  return st
}
const give = (st, p, ...keys) => keys.map((k) => { const c = card(k); st.hand[p].push(c); return c })
const play = (st, p, c, target, extra) => E.handle(st, p, { a: 'play', id: c.id, target, ...extra }, ctx())

describe('beacon orders', () => {
  it('deals roles for 4 to 8, shows only the Lord, and gives the Lord the first turn', () => {
    for (let n = 4; n <= 8; n++) {
      const st = started(n), u = E.pub(st)
      expect(Object.values(st.role).sort()).toEqual([...E.TABLE[n]].sort())
      expect(st.role[st.turn]).toBe('lord')
      expect(Object.values(u.players).filter((p) => p.role).map((p) => p.role)).toEqual(['lord'])
      expect(st.max[st.turn]).toBe(E.HEROES[st.hero[st.turn]].hp + 1)
    }
    expect(E.create(ids(3), {}, ctx()).error).toBeTruthy()
  })
  it('lets each player choose 1 of 3 heroes, the Lord first', () => {
    for (let n = 4; n <= 8; n++) for (let g = 0; g < 20; g++) {
      const st = E.create(ids(n), {}, ctx())
      const lord = st.order.find((p) => st.role[p] === 'lord')
      expect(Object.keys(st.offers)).toEqual([lord]) // alone, before anyone else
      expect(E.priv(st, lord).offer).toHaveLength(3)
      const other = st.order.find((p) => p !== lord)
      expect(E.handle(st, other, { a: 'pick', hero: st.offers[lord][0] }, ctx())).toBeTruthy()
      expect(E.handle(st, lord, { a: 'pick', hero: st.pool[0] }, ctx())).toBeTruthy() // not one of the three
      while (st.phase === 'pick') {
        const shown = Object.values(st.offers).flat()
        expect(new Set(shown).size).toBe(shown.length) // nobody is looking at the same hero
        for (const taken of Object.values(st.hero)) if (taken) expect(shown).not.toContain(taken)
        expect(JSON.stringify(E.pub(st))).not.toContain('offer')
        const who = Object.keys(st.offers)[0]
        expect(st.offers[who]).toHaveLength(3)
        const want = st.offers[who][2]
        expect(E.handle(st, who, { a: 'pick', hero: want }, ctx())).toBeFalsy()
        expect(st.hero[who]).toBe(want)
      }
      expect(new Set(Object.values(st.hero)).size).toBe(n)
      expect(st.order.every((p) => st.hand[p].length >= 4 && st.hp[p] === st.max[p] && st.hp[p] >= 3)).toBe(true)
      expect(st.turn).toBe(lord)
    }
  })
  it('strikes a neighbour once a turn, and a Block stops it', () => {
    const st = table()
    const [a, b] = give(st, 'p0', 'strike', 'strike'), [block] = give(st, 'p1', 'block')
    expect(E.targets(st, 'p0', 'strike').sort()).toEqual(['p1', 'p4'])
    expect(play(st, 'p0', a, 'p2')).toBeTruthy() // out of reach
    play(st, 'p0', a, 'p1')
    expect(st.ask).toMatchObject({ who: 'p1', need: 'block' })
    E.handle(st, 'p1', { a: 'respond', id: block.id }, ctx())
    expect([st.hp.p1, st.phase]).toEqual([4, 'play'])
    expect(play(st, 'p0', b, 'p1')).toBeTruthy() // one Strike a turn
    st.equip.p0.weapon = card('repeater')
    play(st, 'p0', b, 'p1')
    E.handle(st, 'p1', { a: 'pass' }, ctx())
    expect(st.hp.p1).toBe(3)
  })
  it('weapons and horses change who can be reached', () => {
    const st = table(6)
    st.equip.p0.weapon = card('spear')
    expect(E.targets(st, 'p0', 'strike')).toHaveLength(5)
    st.equip.p3.plus = card('wagon')
    expect(E.targets(st, 'p0', 'strike')).not.toContain('p3')
    st.equip.p0.minus = card('steed')
    expect(E.targets(st, 'p0', 'strike')).toContain('p3')
  })
  it('lets anyone holding an Elixir save the fallen, else reveals them and pays for a Rebel', () => {
    const st = table()
    const [hit] = give(st, 'p0', 'strike'), [elixir] = give(st, 'p3', 'elixir')
    st.hp.p4 = 1
    play(st, 'p0', hit, 'p4')
    E.handle(st, 'p4', { a: 'pass' }, ctx())
    expect(st.ask).toMatchObject({ who: 'p3', need: 'elixir', from: 'p4' })
    E.handle(st, 'p3', { a: 'respond', id: elixir.id }, ctx())
    expect([st.hp.p4, st.dead.p4, st.phase]).toEqual([1, undefined, 'play'])
    st.struck = 0; st.role.p4 = 'rebel'
    const [again] = give(st, 'p0', 'strike')
    play(st, 'p0', again, 'p4')
    E.handle(st, 'p4', { a: 'pass' }, ctx())
    expect(st.dead.p4).toBe(true)
    expect(E.pub(st).players.p4.role).toBe('rebel')
    expect(st.hand.p0).toHaveLength(3)
  })
  it('asks everyone else in turn for an Arrow Volley, and War Drums want a Strike', () => {
    const st = table()
    const [volley, drums] = give(st, 'p0', 'volley', 'drums'), [block] = give(st, 'p1', 'block')
    play(st, 'p0', volley)
    E.handle(st, 'p1', { a: 'respond', id: block.id }, ctx())
    for (const p of ['p2', 'p3', 'p4']) { expect(st.ask.who).toBe(p); E.handle(st, p, { a: 'pass' }, ctx()) }
    expect([st.hp.p1, st.hp.p2, st.hp.p3, st.hp.p4, st.phase]).toEqual([4, 3, 3, 3, 'play'])
    play(st, 'p0', drums)
    expect(st.ask).toMatchObject({ who: 'p1', need: 'strike' })
  })
  it('a duel goes back and forth until someone runs out', () => {
    const st = table()
    const [duel, mine] = give(st, 'p0', 'duel', 'strike'), [theirs] = give(st, 'p2', 'strike')
    play(st, 'p0', duel, 'p2')
    E.handle(st, 'p2', { a: 'respond', id: theirs.id }, ctx())
    expect(st.ask.who).toBe('p0')
    E.handle(st, 'p0', { a: 'respond', id: mine.id }, ctx())
    E.handle(st, 'p2', { a: 'pass' }, ctx())
    expect([st.hp.p2, st.hp.p0]).toEqual([3, 4])
  })
  it('sabotage and seize take a card or a named piece of gear', () => {
    const st = table()
    const [raid, seize] = give(st, 'p0', 'raid', 'seize'); give(st, 'p2', 'block')
    st.equip.p2.weapon = card('spear'); st.equip.p1.armor = card('armor')
    play(st, 'p0', raid, 'p2', { gear: 'weapon' })
    expect([st.equip.p2.weapon, st.hand.p2.length]).toEqual([undefined, 1])
    play(st, 'p0', seize, 'p1')
    expect(st.equip.p1.armor).toBeUndefined()
    expect(st.hand.p0.map((c) => c.k)).toEqual(['armor'])
  })
  it('makes you discard down to your health before the turn passes', () => {
    const st = table(); st.hp.p0 = 1; st.hero.p0 = 'liubei'
    const held = give(st, 'p0', 'block', 'block', 'strike')
    E.handle(st, 'p0', { a: 'end' }, ctx())
    expect([st.phase, E.priv(st, 'p0').discard]).toEqual(['discard', 2])
    expect(E.handle(st, 'p0', { a: 'discard', ids: [held[0].id] }, ctx())).toBeTruthy()
    E.handle(st, 'p0', { a: 'discard', ids: [held[0].id, held[1].id] }, ctx())
    expect([st.turn, st.phase, st.hand.p0.length]).toEqual(['p1', 'play', 1])
  })
  it('ends with the right side: Rebels, Spy alone, or the Lord', () => {
    const fall = (st, who) => { const [c] = give(st, st.turn, 'duel'); st.hp[who] = 1; play(st, st.turn, c, who); E.handle(st, who, { a: 'pass' }, ctx()) }
    const rebels = table(); rebels.turn = 'p2'; fall(rebels, 'p0')
    expect([rebels.winner, rebels.phase]).toEqual(['rebel', 'over'])
    const spy = table(); spy.turn = 'p4'; spy.dead = { p1: true, p2: true, p3: true }; fall(spy, 'p0')
    expect(spy.winner).toBe('spy')
    const lord = table(); lord.dead = { p2: true, p3: true }; fall(lord, 'p4')
    expect(lord.winner).toBe('lord')
    expect(E.winners(lord).sort()).toEqual(['p0', 'p1'])
  })
  it('keeps hands private, and the timer moves things on', () => {
    const st = table(); give(st, 'p1', 'block')
    expect(JSON.stringify(E.pub(st))).not.toContain('"hand"')
    expect(E.priv(st, 'p1').hand).toHaveLength(1)
    E.onTimer(st, 't', ctx())
    expect(st.turn).toBe('p1')
  })
  it('computer players finish every table size', () => {
    for (let n = 4; n <= 8; n++) for (let g = 0; g < 10; g++) {
      const st = E.create(ids(n), {}, ctx())
      let i = 0
      for (; i < 6000 && st.phase !== 'over'; i++) {
        const who = st.phase === 'pick' ? Object.keys(st.offers)[0] : st.phase === 'respond' ? st.ask.who : st.turn
        const err = E.handle(st, who, E.botMove(st, who), ctx())
        expect(err, `${n} players, step ${i}`).toBeFalsy()
      }
      expect(st.phase, `${n} players stuck`).toBe('over')
    }
  })
})
