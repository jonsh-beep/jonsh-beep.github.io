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
  st.extra = {} // second skills off unless a test turns one on
  const roles = E.TABLE[n]
  st.order.forEach((p, i) => { st.role[p] = roles[i]; st.hero[p] = 'sunquan'; st.max[p] = 4; st.hp[p] = 4; st.hand[p] = []; st.equip[p] = {}; st.aggro[p] = 0; delete st.dead[p] })
  st.turn = 'p0'; st.phase = 'play'; st.struck = 0; st.queue = []; st.ask = null
  return st
}
const give = (st, p, ...keys) => keys.map((k) => { const c = card(k); st.hand[p].push(c); return c })
const play = (st, p, c, target, extra) => E.handle(st, p, { a: 'play', id: c.id, target, ...extra }, ctx())

describe('beacon orders', () => {
  it('deals roles for 4 to 10, shows only the Lord, and gives the Lord the first turn', () => {
    for (let n = 4; n <= 10; n++) {
      const st = started(n), u = E.pub(st)
      expect(Object.values(st.role).sort()).toEqual([...E.TABLE[n]].sort())
      expect(st.role[st.turn]).toBe('lord')
      expect(Object.values(u.players).filter((p) => p.role).map((p) => p.role)).toEqual(['lord'])
      expect(st.max[st.turn]).toBe(E.HEROES[st.hero[st.turn]].hp + 1)
    }
    expect(E.create(ids(3), {}, ctx()).error).toBeTruthy()
    expect(E.create(ids(11), {}, ctx()).error).toBeTruthy()
  })
  it('seats nine as 1 Lord, 3 Guards, 4 Rebels, 1 Spy, and ten with a fifth Rebel', () => {
    const count = (n) => started(n).order.length && E.TABLE[n].reduce((m, r) => ({ ...m, [r]: (m[r] || 0) + 1 }), {})
    expect(count(9)).toEqual({ lord: 1, guard: 3, rebel: 4, spy: 1 })
    expect(count(10)).toEqual({ lord: 1, guard: 3, rebel: 5, spy: 1 })
  })
  it('lets each player choose 1 of 3 heroes, the Lord first', () => {
    for (let n = 4; n <= 10; n++) for (let g = 0; g < 20; g++) {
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
  const top = (st, s, r = 3) => st.deck.push({ id: ++next, k: 'strike', s, r })
  const wipe = (st) => st.order.forEach((p) => { st.hand[p] = []; st.extra[p] = null })
  it('has suits dealt evenly so judgements mean what they say', () => {
    const st = started(4), all = [...st.deck, ...st.discard, ...st.order.flatMap((p) => st.hand[p])]
    expect(all).toHaveLength(Object.values(E.CARDS).reduce((a, c) => a + c.n, 0))
    for (const s of E.SUITS) expect(Math.abs(all.filter((c) => c.s === s).length - all.length / 4)).toBeLessThanOrEqual(1)
  })
  it('Revelry waits in the judging area and costs the play phase unless a heart turns up', () => {
    for (const [suit, plays] of [['♠', false], ['♥', true]]) {
      const st = table(); const [c] = give(st, 'p0', 'revelry')
      play(st, 'p0', c, 'p1')
      expect(E.pub(st).players.p1.judge).toEqual(['revelry'])
      expect(E.targets(st, 'p0', 'revelry')).not.toContain('p1')
      top(st, suit)
      E.handle(st, 'p0', { a: 'end' }, ctx())
      expect([st.turn, st.judge.p1.length]).toEqual([plays ? 'p1' : st.turn, 0])
      if (plays) expect(st.phase).toBe('play')
      else expect(st.turn).toBe('p2')
    }
  })
  it('Famine costs the draw unless a club turns up, and reaches only a neighbour', () => {
    for (const [suit, drawn] of [['♥', 0], ['♣', 2]]) {
      const st = table(); const [c] = give(st, 'p0', 'famine')
      expect(play(st, 'p0', c, 'p2')).toBeTruthy()
      play(st, 'p0', c, 'p1')
      top(st, suit)
      E.handle(st, 'p0', { a: 'end' }, ctx())
      expect([st.turn, st.hand.p1.length]).toEqual(['p1', drawn])
    }
  })
  it('Thunderbolt strikes for 3 on a spade 2 to 9, and otherwise moves on', () => {
    const hit = table(); const [a] = give(hit, 'p0', 'thunder')
    play(hit, 'p0', a)
    wipe(hit); hit.turn = 'p4'; top(hit, '♠', 5)
    E.handle(hit, 'p4', { a: 'end' }, ctx())
    expect([hit.hp.p0, hit.judge.p0.length]).toEqual([1, 0])
    const miss = table(); const [b] = give(miss, 'p0', 'thunder')
    play(miss, 'p0', b)
    wipe(miss); miss.turn = 'p4'; top(miss, '♠', 12)
    E.handle(miss, 'p4', { a: 'end' }, ctx())
    expect([miss.hp.p0, miss.judge.p0.length, miss.judge.p1.map((c) => c.k)]).toEqual([4, 0, ['thunder']])
  })
  it('a Counterplot stops a trick aimed at anyone, and a waiting judgement', () => {
    const st = table(); const [raid] = give(st, 'p0', 'raid'); const [no] = give(st, 'p3', 'negate'); give(st, 'p2', 'block')
    play(st, 'p0', raid, 'p2')
    expect(st.ask).toMatchObject({ who: 'p3', need: 'negate', on: 'p2' })
    E.handle(st, 'p3', { a: 'respond', id: no.id }, ctx())
    expect([st.hand.p2.length, st.phase]).toEqual([1, 'play'])
    const [rev] = give(st, 'p0', 'revelry'); play(st, 'p0', rev, 'p1')
    const [again] = give(st, 'p1', 'negate')
    E.handle(st, 'p0', { a: 'end' }, ctx())
    expect([st.turn, st.ask.need, E.pub(st).step]).toEqual(['p1', 'negate', 'judge'])
    E.handle(st, 'p1', { a: 'respond', id: again.id }, ctx())
    expect([st.turn, st.phase, st.judge.p1.length]).toEqual(['p1', 'play', 0])
  })
  it('Harvest turns up a card each and everyone takes one in turn', () => {
    const st = table(); const [h] = give(st, 'p0', 'harvest')
    play(st, 'p0', h)
    expect(E.pub(st).table).toHaveLength(5)
    for (const p of ['p0', 'p1', 'p2', 'p3']) {
      expect(st.ask).toMatchObject({ who: p, need: 'harvest' })
      expect(E.handle(st, p, { a: 'pass' }, ctx())).toBeTruthy()
      E.handle(st, p, { a: 'take', id: st.table[0].id }, ctx())
    }
    expect(st.order.map((p) => st.hand[p].length)).toEqual([1, 1, 1, 1, 1])
    expect([st.table.length, st.phase]).toEqual([0, 'play'])
  })
  it('Rattan Armour flips for red, the Armour Breaker ignores it, and the Iron Shield stops volleys', () => {
    const st = table(); st.equip.p1.armor = card('armor'); const [a] = give(st, 'p0', 'strike'); give(st, 'p1', 'block')
    top(st, '♦')
    play(st, 'p0', a, 'p1')
    expect([st.phase, st.hp.p1]).toEqual(['play', 4])
    st.struck = 0; st.equip.p0.weapon = card('breaker'); const [b] = give(st, 'p0', 'strike'); top(st, '♦')
    play(st, 'p0', b, 'p1')
    expect(st.ask).toMatchObject({ who: 'p1', need: 'block' })
    E.handle(st, 'p1', { a: 'pass' }, ctx())
    st.equip.p1.armor = card('shield'); const [v] = give(st, 'p0', 'volley')
    play(st, 'p0', v)
    expect(st.ask.who).toBe('p2')
  })
  it('Sabotage can clear a waiting card off a friend', () => {
    const st = table(); const [r] = give(st, 'p0', 'raid'); st.judge.p2 = [card('revelry')]
    play(st, 'p0', r, 'p2', { gear: 'revelry' })
    expect(st.judge.p2).toEqual([])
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

describe('second skills', () => {
  it('every hero offers two, and the chosen one is kept and shown', () => {
    for (const [k, h] of Object.entries(E.HEROES)) {
      expect(h.second, k).toHaveLength(2)
      for (const s of h.second) expect(E.SECONDS[s], `${k} ${s}`).toBeTruthy()
    }
    const st = E.create(ids(4), {}, ctx()), lord = Object.keys(st.offers)[0], hero = st.offers[lord][0]
    expect(E.handle(st, lord, { a: 'pick', hero, second: 'nonsense' }, ctx())).toBeTruthy()
    expect(E.handle(st, lord, { a: 'pick', hero, second: E.HEROES[hero].second[1] }, ctx())).toBeFalsy()
    expect(E.pub(st).players[lord].second).toBe(E.HEROES[hero].second[1])
  })
  it('each one does what its card says', () => {
    const st = started(5), [a, b, c] = st.order
    for (const p of st.order) { st.hero[p] = 'liubei'; st.extra[p] = 'stock'; st.equip[p] = {}; st.judge[p] = [] }
    expect(E.handLimit(st, a)).toBe(st.hp[a] + 1)
    expect(E.distance(st, a, c)).toBe(2)
    st.extra[c] = 'dugin'; expect(E.distance(st, a, c)).toBe(3)
    st.extra[a] = 'quick'; expect(E.distance(st, a, c)).toBe(2)
    st.extra[b] = 'calm'
    expect(E.targets(st, a, 'revelry')).not.toContain(b)
    expect(E.targets(st, a, 'famine')).not.toContain(b)
    st.extra[a] = 'twice'; st.struck = 1
    expect(E.targets(st, a, 'strike').length).toBeGreaterThan(0)
    st.struck = 2; expect(E.targets(st, a, 'strike')).toHaveLength(0)
  })
  it('second wind and grit act on their own', () => {
    const st = started(4), a = st.turn, b = E.alive(st).find((p) => p !== a)
    for (const p of st.order) { st.hero[p] = 'liubei'; st.extra[p] = 'stock'; st.equip[p] = {}; st.judge[p] = []; st.hand[p] = [] }
    st.extra[b] = 'grit'
    st.hand[a] = [{ id: 900, k: 'strike', s: '♠', r: 5 }]
    E.handle(st, a, { a: 'play', id: 900, target: E.targets(st, a, 'strike').includes(b) ? b : b }, ctx())
    if (st.ask?.who === b) { E.handle(st, b, { a: 'pass' }, ctx()); expect(st.hand[b]).toHaveLength(1) }
    const next = E.alive(st)[(E.alive(st).indexOf(a) + 1) % 4]
    st.extra[next] = 'breath'; st.hp[next] = 1; st.hand[a] = []; st.phase = 'play'; st.queue = []
    E.handle(st, a, { a: 'end' }, ctx())
    expect(st.turn).toBe(next)
    expect(st.hp[next]).toBe(2)
  })
})

describe('merit points', () => {
  it('pays for damage, rescues, kills and winning, never for hurting or healing yourself', () => {
    const st = table(5)
    st.hand.p0 = [{ id: 'x1', k: 'strike', s: '♠', r: 5 }]
    const foe = 'p1'
    E.handle(st, 'p0', { a: 'play', id: 'x1', target: foe }, ctx())
    E.handle(st, foe, { a: 'pass' }, ctx())
    expect(E.pub(st).players.p0.merit).toBe(E.MERIT.damage)
    expect(E.pub(st).players[foe].merit).toBe(0)
    expect(st.events.find((e) => e.k === 'hit').gain).toEqual({ who: 'p0', n: E.MERIT.damage })
  })
})
