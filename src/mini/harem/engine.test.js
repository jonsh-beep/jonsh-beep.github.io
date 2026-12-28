import { describe, expect, it, vi } from 'vitest'
import * as E from './engine'

const ctx = { isHost: false, timer() {} }
const host = { ...ctx, isHost: true }
const ids = (n) => ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].slice(0, n)
const make = (n = 4, settings = {}) => E.create(ids(n), settings, ctx)
const need = (st) => E.paceOf(st.advanced).need, S = E.PACE.simple
const next = (st) => E.handle(st, st.order[0], { a: 'next' }, host)
const act = (st, p, m) => E.handle(st, p, m, ctx)
const off = (st) => { st.event = null; st.eventData = null } // keep a test free of round events
// put everyone on the errands a test names (the rest are filled in), then fix the draws
const seat = (st, teams, draw = 3) => {
  off(st)
  st.boss = null
  teams.forEach((team, k) => team.forEach((p) => { st.seats[p] = k }))
  next(st)
  st.order.forEach((p) => { st.draw[p] = draw })
}
// the Emperor's pick is random: in a test he always favours the last seat, so merit can be counted
const play = (st, how = {}) => {
  const dice = vi.spyOn(Math, 'random').mockReturnValue(0.999)
  st.order.forEach((p) => { if (st.phase === 'plan') expect(act(st, p, { a: 'act', do: 'work', ...how[p] })).toBeNull() })
  dice.mockRestore()
}
const calm = (st) => { st.hot = null }
const two = [['a', 'b'], ['c', 'd']]

describe('the table', () => {
  it.each([3, 4, 5, 6, 7, 8])('%i players start as attendants with arrows and silver', (n) => {
    const st = make(n)
    expect(st.phase).toBe('pick')
    expect(st.tasks).toHaveLength(n <= 4 ? 2 : 3)
    expect(E.slotsFor(n) * st.tasks.length).toBeGreaterThanOrEqual(n)
    st.order.forEach((p) => expect([st.rank[p], st.arrows[p], st.silver[p]]).toEqual([0, 2, 100]))
  })
  it('refuses the wrong size', () => {
    expect(make(2).error).toBeTruthy()
    expect(E.create(ids(3), { mode: 'faction' }, ctx).error).toBeTruthy()
  })
  it('will not overfill an errand, and fills in whoever did not choose', () => {
    const st = make(4)
    expect(act(st, 'a', { a: 'seat', k: 0 })).toBeNull()
    expect(act(st, 'b', { a: 'seat', k: 0 })).toBeNull()
    expect(act(st, 'c', { a: 'seat', k: 0 })).toMatch(/满/)
    next(st)
    expect(st.phase).toBe('plan')
    expect([E.members(st, 0).length, E.members(st, 1).length]).toEqual([2, 2])
    st.order.forEach((p) => expect(st.draw[p]).toBeGreaterThanOrEqual(1))
  })
  it('deals as soon as everyone has chosen', () => {
    const st = make(4)
    off(st)
    two.forEach((team, k) => team.forEach((p) => act(st, p, { a: 'seat', k })))
    expect(st.phase).toBe('plan')
  })
})

describe('an errand', () => {
  it('passes on enough points and pays the workers, with one extra for the low ranks', () => {
    const st = make(4)
    seat(st, two)
    st.merit.a = 1
    st.rank.c = 3; st.merit.c = need(st)[3]
    play(st)
    expect(st.results.tasks.map((t) => [t.total, t.need, t.pass])).toEqual([[6, 3, true], [6, 3, true]])
    expect(st.merit.a).toBe(6)
    expect(st.rank.a).toBe(1)
    expect(st.rank.c).toBeGreaterThanOrEqual(3)
  })
  const day = (st, p) => E.priv(st, p).notes.filter((n) => n.k === 'result').at(-1)
  const shoot = (k) => ({ trick: { t: 'shoot', k } })
  it('lets an outsider sink an errand, and pays for it a day later', () => {
    const st = make(4)
    seat(st, two, 3)
    st.draw.a = 2; st.draw.b = 1 // 3 of 3: one sabotage is enough
    play(st, { c: shoot(0) })
    expect(st.results.tasks[0]).toMatchObject({ total: 2, pass: false })
    expect([st.merit.a, st.merit.b]).toEqual([0, 0])
    expect(day(st, 'c')).toMatchObject({ shot: true, hit: true, pass: true })
    expect(st.owed.c).toBe(E.TRICK.hit)
    expect(st.arrows.c).toBe(E.ARROWS - 1)
    next(st)
    seat(st, two)
    play(st)
    expect(day(st, 'c').arrived).toBe(E.TRICK.hit)
    expect(st.owed.c).toBe(0)
  })
  it('pays nothing for sabotage that changes nothing', () => {
    const lost = make(4)
    seat(lost, two, 1) // fails on its own
    play(lost, { c: shoot(0) })
    expect([lost.owed.c, lost.arrows.c]).toEqual([0, 1])
    const won = make(4)
    seat(won, two, 3) // 6 - 1 still passes
    play(won, { c: shoot(0) })
    expect(won.results.tasks[0]).toMatchObject({ total: 5, pass: true })
    expect(won.owed.c).toBe(0)
  })
  it('lets a helping hand save another errand and earn a little', () => {
    const st = make(4)
    seat(st, two, 3)
    st.draw.a = st.draw.b = 1
    expect(act(st, 'a', { a: 'act', do: 'work', trick: { t: 'help', k: 0 } })).toMatch(/别人/)
    play(st, { c: { trick: { t: 'help', k: 0 } } })
    expect(st.results.tasks[0]).toMatchObject({ total: 3, pass: true })
    expect(day(st, 'c').help).toBe(E.TRICK.help)
    expect(day(st, 'd').help).toBe(0)
    expect(st.merit.c).toBe(st.merit.d - E.FAVOR.merit + E.TRICK.help)
  })
  it('counts little for one alone on an errand, who can still be sabotaged', () => {
    const st = make(3)
    seat(st, [['a', 'b'], ['c']])
    play(st)
    expect(day(st, 'c').errand).toBe(E.TRICK.solo)
    expect(day(st, 'a').errand).toBeGreaterThan(E.TRICK.solo)
    const hit = make(3)
    seat(hit, [['a', 'b'], ['c']], 2)
    play(hit, { a: shoot(1) })
    expect(hit.results.tasks[1]).toMatchObject({ total: 1, pass: false })
  })
  it('halves the loss behind a shield', () => {
    const st = make(4)
    seat(st, two, 1)
    st.rank.a = st.rank.b = 2; st.merit.a = st.merit.b = 8
    play(st, { a: { trick: { t: 'guard' } } })
    expect(st.merit.a).toBe(7)
    expect(st.merit.b).toBe(5)
    expect(st.silver.a).toBeGreaterThanOrEqual(30)
  })
  it('refuses credit alone, an empty quiver and what this edition does not have, keeping the turn open', () => {
    const st = make(3)
    seat(st, [['a', 'b'], ['c']])
    expect(act(st, 'c', { a: 'act', do: 'boast' })).toMatch(/邀功/)
    st.arrows.a = 0
    expect(act(st, 'a', { a: 'act', do: 'work', trick: { t: 'shoot', k: 1 } })).toMatch(/冷箭/)
    expect(act(st, 'a', { a: 'act', do: 'work', trick: { t: 'buff' } })).toMatch(/这一版/)
    expect(st.acts).toEqual({})
  })
  it('will not sell the boost two days running', () => {
    const st = make(4, { edition: 'advanced' })
    seat(st, two)
    st.silver.a = 1000
    play(st, { a: { trick: { t: 'buff' } } })
    expect(day(st, 'a').v).toBe(4)
    next(st)
    seat(st, two)
    expect(act(st, 'a', { a: 'act', do: 'work', trick: { t: 'buff' } })).toMatch(/昨天/)
    expect(E.priv(st, 'a').cooling).toBe(true)
  })
  it('leaves last day’s favourite out of the draw, and will not sell her a dress for it', () => {
    const st = make(4)
    seat(st, two)
    play(st)
    expect(st.hot).toBe('d')
    next(st)
    seat(st, two)
    expect(act(st, 'd', { a: 'act', do: 'work', trick: { t: 'dress' } })).toMatch(/得宠/)
    play(st)
    expect(st.hot).toBe('c')
    expect(day(st, 'd').lots).toBe(0)
  })
  it('asks a lone worker for two points', () => {
    expect(E.needFor(1)).toBe(2)
    expect(E.needFor(2)).toBe(3)
    expect(E.needFor(3)).toBe(5)
    expect(E.needFor(3, 'risk')).toBe(6)
  })
})

describe('rank', () => {
  it('moves one step at a time, up or down', () => {
    const st = make(4)
    seat(st, two)
    st.merit.a = 100
    st.rank.c = 4; st.merit.c = 0
    st.draw.c = st.draw.d = 1
    play(st)
    expect(st.rank.a).toBe(1)
    expect(st.rank.c).toBeLessThanOrEqual(4)
    expect(st.results.moves.find((m) => m.p === 'c')).toEqual({ p: 'c', up: false })
  })
  it('gives one extra arrow on first reaching Concubine, only once', () => {
    const st = make(4)
    seat(st, two)
    st.rank.a = 2; st.merit.a = need(st)[3] - 2
    play(st)
    expect(st.rank.a).toBe(3)
    expect(st.arrows.a).toBe(3)
  })
  it('crowns only a woman already waiting, whose errand passes', () => {
    const st = make(4)
    seat(st, two)
    st.rank.a = 6; st.merit.a = need(st)[E.EMPRESS]
    play(st)
    expect(st.winner).toBeNull()
    expect(st.waiting.a).toBe(true)
    next(st)
    seat(st, two)
    play(st)
    expect(st.phase).toBe('over')
    expect(st.winner).toBe('a')
    expect(st.rank.a).toBe(E.EMPRESS)
    expect(E.pub(st).waiting.a).toBe(false)
    expect(st.winners).toEqual(['a'])
  })
  it('can be denied by sabotage', () => {
    const st = make(4)
    seat(st, two, 2)
    st.rank.a = 6; st.merit.a = need(st)[E.EMPRESS]; st.waiting.a = true
    play(st, { c: { trick: { t: 'shoot', k: 0 } }, d: { trick: { t: 'shoot', k: 0 } } })
    expect(st.winner).toBeNull()
    expect(st.waiting.a).toBe(false)
  })
  it('gets cheaper in overtime and always ends', () => {
    expect(E.needAt(7, S.overtime)).toBe(S.need[7])
    expect(E.needAt(7, S.overtime + 1)).toBe(S.need[7] - S.drop)
    expect(E.needAt(7, 99)).toBe(7)
    const st = make(4)
    let guard = 0
    while (st.phase !== 'over' && guard++ < 200) next(st)
    expect(st.phase).toBe('over')
    expect(st.round).toBeLessThanOrEqual(S.last)
  })
})

describe('the treasury, events and factions', () => {
  it('lets the top rank double or stop one stipend, never the same woman twice running', () => {
    const st = make(4)
    next(st); play(st); next(st)
    expect(st.boss).toBeTruthy()
    off(st)
    const [x, y] = st.order.filter((p) => p !== st.boss)
    expect(act(st, st.boss, { a: 'boss', p: x, kind: 'dock' })).toBeNull()
    expect(act(st, st.boss, { a: 'boss', p: y, kind: 'reward' })).toBeNull()
    expect(st.bossPick).toEqual({ p: y, kind: 'reward' })
    next(st)
    const silver = st.silver[y], rank = st.rank[y]
    st.draw.a = st.draw.b = st.draw.c = st.draw.d = 3
    play(st)
    const favour = st.results.hot === y ? 100 : 0
    expect(st.silver[y] - silver - favour).toBe(E.RANKS[rank].pay * 2)
    if (st.phase === 'reveal') {
      next(st)
      if (st.boss !== y) expect(act(st, st.boss, { a: 'boss', p: y, kind: 'dock' })).toMatch(/两天/)
    }
  })
  it('brings an event every third round when simple and every round from two when advanced', () => {
    const seen = (settings) => {
      const st = make(5, settings), rounds = []
      for (let i = 0; i < 40 && st.phase !== 'over' && st.round <= 7; i++) { if (st.phase === 'pick') rounds.push([st.round, !!st.event]); next(st) }
      return rounds.filter(([, e]) => e).map(([r]) => r)
    }
    expect(seen({})).toEqual([3, 6])
    expect(seen({ edition: 'advanced' })).toEqual([2, 3, 4, 5, 6, 7])
  })
  it('pays a right diagnosis', () => {
    const st = make(4)
    st.event = 'doctor'; st.eventData = { answer: 'joy' }; st.boss = null
    act(st, 'a', { a: 'guess', g: 'joy' })
    next(st)
    const silver = st.silver.a
    play(st)
    expect(st.silver.a - silver - (st.results.hot === 'a' ? 100 : 0)).toBe(30 + 100)
  })
  it('splits an even table in two and tells two of the smaller side at an odd one', () => {
    const even = make(6, { mode: 'faction' })
    expect(Object.values(even.party).filter((x) => x === 'peony')).toHaveLength(3)
    expect(even.told).toHaveLength(0)
    const odd = make(7, { mode: 'faction' })
    expect(odd.told).toHaveLength(2)
    expect(new Set(odd.told.map((p) => odd.party[p])).size).toBe(1)
    const [x, y] = odd.told
    expect(E.priv(odd, x).mates).toEqual([y])
    expect(E.priv(odd, odd.order.find((p) => !odd.told.includes(p))).mates).toEqual([])
    odd.order.forEach((p) => expect(odd.rank[p]).toBe(0))
  })
  it('gives the crown to the whole faction', () => {
    const st = make(4, { mode: 'faction' })
    seat(st, two)
    st.rank.a = 6; st.merit.a = need(st)[E.EMPRESS]; st.waiting.a = true
    play(st)
    expect(st.winners).toEqual(st.order.filter((p) => st.party[p] === st.party.a))
  })
})

describe('the moves that open at Concubine', () => {
  const nobles = (settings) => {
    const st = make(6, settings)
    seat(st, [['a', 'b'], ['c', 'd'], ['e', 'f']])
    st.order.forEach((p) => { st.rank[p] = 3; st.merit[p] = need(st)[3] + 2; st.silver[p] = 500 })
    return st
  }
  const move = (st, p, trick) => act(st, p, { a: 'act', do: 'work', trick })
  it('stay shut below Concubine', () => {
    const st = make(4)
    seat(st, two)
    expect(move(st, 'a', { t: 'sister', p: 'b' })).toMatch(/嫔/)
    expect(st.acts.a).toBeUndefined()
  })
  it('swear two sisters who lose less together', () => {
    const st = nobles()
    expect(move(st, 'a', { t: 'sister', p: 'b' })).toBeNull()
    expect(E.priv(st, 'b').invite).toBe('a')
    act(st, 'b', { a: 'answer', yes: true })
    expect(E.friends(st, 'a')).toEqual(['b'])
    st.order.forEach((p) => { st.draw[p] = 1 })
    play(st)
    expect(st.merit.a).toBe(need(st)[3])
    expect(st.merit.c).toBe(need(st)[3] - 1)
  })
  it('form a faction of three at most that sees its own choices', () => {
    const st = nobles({ edition: 'advanced' })
    move(st, 'a', { t: 'party', p: 'b' }); act(st, 'b', { a: 'answer', yes: true })
    move(st, 'b', { t: 'party', p: 'c' }); act(st, 'c', { a: 'answer', yes: true })
    expect(E.friends(st, 'a').sort()).toEqual(['b', 'c'])
    expect(move(st, 'c', { t: 'party', p: 'd' })).toMatch(/3/)
    expect(E.priv(st, 'a').friendActs).toEqual([{ p: 'b', do: 'work', trick: 'party' }])
    expect(E.priv(st, 'd').friendActs).toEqual([])
  })
  it('spy, sell arrows and take wagers, one move a day', () => {
    const st = nobles({ edition: 'advanced' })
    st.tasks.forEach((t) => { t.tier = 'mid' })
    expect(move(st, 'a', { t: 'spy', p: 'c' })).toBeNull()
    expect(move(st, 'a', { t: 'arrow' })).toBeNull() // already sent: ignored
    expect(st.arrows.a).toBe(2)
    expect(move(st, 'b', { t: 'arrow' })).toBeNull()
    expect(st.arrows.b).toBe(3)
    expect(st.silver.b).toBe(350)
    expect(move(st, 'd', { t: 'bet', k: 1, win: true })).toMatch(/别人/)
    expect(move(st, 'e', { t: 'bet', k: 0, win: true })).toBeNull()
    play(st)
    expect(E.priv(st, 'a').notes).toContainEqual({ round: 1, k: 'spy', p: 'c', do: 'work', v: 3, trick: null })
    expect(st.merit.e).toBe(need(st)[3] + 2 + E.TIERS.mid.work)
    expect(E.priv(st, 'e').notes.find((n) => n.k === 'result').wager).toBe(E.TRICK.bet)
  })
  it('lock again when she falls below Concubine', () => {
    const st = nobles()
    move(st, 'a', { t: 'sister', p: 'b' }); act(st, 'b', { a: 'answer', yes: true })
    st.merit.a = need(st)[3]; st.draw.a = st.draw.b = 1
    play(st)
    expect(st.rank.a).toBe(2)
    expect(E.friends(st, 'a')).toEqual([])
  })
})

describe('talk and secrets', () => {
  it('tells only her where her merit stood before the round', () => {
    const st = make(4)
    seat(st, two)
    play(st)
    expect(E.priv(st, 'a').was).toBe(0)
    expect(E.priv(st, 'a').merit).toBeGreaterThan(0)
    expect(JSON.stringify(E.pub(st))).not.toContain('"was"')
  })
  it('keeps a public record of each round, without anyone’s choice', () => {
    const st = make(4)
    seat(st, two)
    play(st, { a: { trick: { t: 'shoot', k: 1 } } })
    expect(E.pub(st).log).toEqual([expect.objectContaining({ round: 1, tasks: st.results.tasks })])
    expect(JSON.stringify(E.pub(st).log)).not.toMatch(/shoot|trick|"do"/)
  })
  it('writes her back-room moves into her own notebook, and fills them in at the reveal', () => {
    const st = make(5, { edition: 'advanced' })
    seat(st, [['a', 'b'], ['c', 'd'], ['e']])
    st.rank.a = st.rank.b = st.rank.c = st.rank.d = E.PIN
    st.silver.a = st.silver.b = 500
    const notes = (p) => E.priv(st, p).notes
    const move = (p, trick) => act(st, p, { a: 'act', do: 'work', trick })
    move('a', { t: 'spy', p: 'c' })
    move('b', { t: 'arrow' })
    move('c', { t: 'bet', k: 0, win: true })
    move('d', { t: 'party', p: 'e' })
    expect(notes('a')).toContainEqual({ round: 1, k: 'spy', p: 'c' })
    expect(notes('b')).toContainEqual({ round: 1, k: 'arrow', n: st.arrows.b })
    expect(notes('c')).toContainEqual({ round: 1, k: 'bet', card: st.tasks[0].card, win: true })
    act(st, 'e', { a: 'answer', yes: false })
    expect(notes('d')).toContainEqual({ round: 1, k: 'invite', p: 'e', joined: false })
    expect(notes('e')).toContainEqual({ round: 1, k: 'answer', p: 'd', yes: false, joined: false })
    play(st)
    expect(notes('a').find((n) => n.k === 'spy')).toEqual(expect.objectContaining({ do: expect.any(String), v: expect.any(Number) }))
    expect(notes('c').find((n) => n.k === 'bet').gain).toBe(st.results.tasks[0].pass ? E.TRICK.bet : 0)
    expect(JSON.stringify(E.pub(st))).not.toMatch(/"spy"|"invite"/)
  })
  it('writes her sabotage, help and purchases into her notebook too', () => {
    const st = make(4)
    seat(st, two)
    act(st, 'a', { a: 'act', do: 'work', trick: { t: 'shoot', k: 1 } })
    act(st, 'b', { a: 'act', do: 'work', trick: { t: 'help', k: 1 } })
    act(st, 'c', { a: 'act', do: 'work', trick: { t: 'dress' } })
    expect(E.priv(st, 'a').notes).toContainEqual({ round: 1, k: 'shoot', card: st.tasks[1].card })
    expect(E.priv(st, 'b').notes).toContainEqual({ round: 1, k: 'help', card: st.tasks[1].card })
    expect(E.priv(st, 'c').notes).toContainEqual({ round: 1, k: 'item', t: 'dress' })
  })
  it('writes each round into her own notebook', () => {
    const st = make(4)
    seat(st, two)
    play(st)
    expect(E.priv(st, 'a').notes).toContainEqual(expect.objectContaining({ round: 1, k: 'result', pass: true, from: 0, to: st.merit.a, errand: st.merit.a, lots: 2, pay: E.RANKS[0].pay, did: 'work', v: 3, sum: 6, need: 3, mates: 1 }))
    expect(JSON.stringify(E.pub(st))).not.toContain('"result"')
  })
  it('publishes merit, but never silver, arrows, choices or factions before the end', () => {
    const st = make(5, { mode: 'faction' })
    seat(st, [['a', 'b'], ['c', 'd'], ['e']])
    act(st, 'a', { a: 'act', do: 'work', trick: { t: 'shoot', k: 1 } })
    const seen = JSON.stringify(E.pub(st))
    expect(E.pub(st).merit).toEqual(st.merit)
    for (const word of ['"silver"', '"arrows"', '"party"', '"truth"', '"owed"', '"acts"', '"told"', '"shooters"', 'arrow', 'shoot', 'peony', 'crab']) expect(seen).not.toContain(word)
    play(st)
    const after = JSON.stringify(E.pub(st))
    for (const word of ['"party"', '"acts"', '"owed"', 'arrow', 'peony']) expect(after).not.toContain(word)
  })
})

describe('computer players', () => {
  it.each([[3, {}], [5, { edition: 'advanced' }], [8, { mode: 'faction' }], [8, { edition: 'advanced', mode: 'faction' }]])('%i of them finish a game (%o)', (n, settings) => {
    for (let game = 0; game < 10; game++) {
      const st = E.create(ids(n), settings, ctx)
      let guard = 0
      while (st.phase !== 'over' && guard++ < 2000) {
        let moved = false
        for (const p of st.order) {
          const m = E.botMove(st, p)
          if (m) { expect(E.handle(st, p, m, ctx)).toBeNull(); moved = true }
        }
        if (!moved) next(st)
        st.order.forEach((p) => { expect(st.silver[p]).toBeGreaterThanOrEqual(0); expect(st.arrows[p]).toBeGreaterThanOrEqual(0) })
      }
      expect(st.phase).toBe('over')
      expect(st.winner).toBeTruthy()
      expect(JSON.parse(JSON.stringify(st))).toEqual(st)
    }
  })
})
