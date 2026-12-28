import { existsSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import * as E from './engine'

const ctx = { isHost: false, timer() {} }
const host = { ...ctx, isHost: true }
const ids = (n) => ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'].slice(0, n)
const make = (n = 4, settings = {}) => E.create(ids(n), settings, ctx)
const need = (st) => E.paceOf(st.advanced).need, S = E.PACE.simple
const next = (st) => E.handle(st, st.order[0], { a: 'next' }, host)
const act = (st, p, m) => E.handle(st, p, m, ctx)
let serial = 1000
const give = (st, p, k) => { const c = { u: serial++, k }; st.hand[p].push(c); return c }
const play1 = (st, p, k, extra = {}, more = {}) => act(st, p, { a: 'act', do: 'work', card: { u: give(st, p, k).u, ...extra }, ...more })
// put everyone on the errands a test names (the rest are filled in), with empty hands and fixed draws
const seat = (st, teams, draw = 3) => {
  st.event = null; st.eventData = null
  st.order.forEach((p) => { st.hand[p] = [] })
  teams.forEach((team, k) => team.forEach((p) => { st.seats[p] = k }))
  next(st)
  st.order.forEach((p) => { st.draw[p] = draw })
}
// the Emperor's pick is random: in a test he always favours the last seat, so favour can be counted
const play = (st, how = {}) => {
  const dice = vi.spyOn(Math, 'random').mockReturnValue(0.999)
  st.order.forEach((p) => { if (st.phase === 'plan' && !st.acts[p]) expect(act(st, p, { a: 'act', do: 'work', ...how[p] })).toBeNull() })
  dice.mockRestore()
}
const two = [['a', 'b'], ['c', 'd']]
const day = (st, p) => E.priv(st, p).notes.filter((n) => n.k === 'result').at(-1)
const crown = (st, p) => { st.empress = p; st.rank[p] = E.EMPRESS; st.merit[p] = need(st)[E.EMPRESS]; st.power = E.powerFor(st.order.length, st.advanced); st.reign = 0 }

describe('the table', () => {
  it.each([3, 4, 5, 6, 7, 8, 9, 10])('%i players start as attendants with three cards', (n) => {
    const st = make(n)
    expect(st.phase).toBe('pick')
    expect(st.tasks).toHaveLength(n <= 4 ? 2 : 3)
    expect(E.slotsFor(n) * st.tasks.length).toBeGreaterThanOrEqual(n)
    st.order.forEach((p) => {
      expect([st.rank[p], st.silver[p], st.hand[p].length]).toEqual([0, 100, 3])
      st.hand[p].forEach((c) => expect(E.CARDS[c.k].kind).not.toBe('event'))
    })
  })
  it('refuses the wrong size', () => {
    expect(make(2).error).toBeTruthy()
    expect(E.create([...ids(10), 'k'], {}, ctx).error).toBeTruthy()
  })
  it('has 30 cards when simple and 52 when advanced', () => {
    const count = (st) => st.deck.length + st.discard.length + st.order.reduce((n, p) => n + st.hand[p].length, 0)
    expect(count(make(4))).toBe(30)
    expect(count(make(4, { edition: 'advanced' }))).toBe(52)
  })
  it('never deals a third ward into one hand', () => {
    for (let game = 0; game < 40; game++) {
      const st = make(8, { edition: 'advanced' })
      st.order.forEach((p) => expect(st.hand[p].filter((c) => E.CARDS[c.k].kind === 'ward').length).toBeLessThanOrEqual(E.WARDS))
    }
  })
  it('will not overfill an errand, and fills in whoever did not choose', () => {
    const st = make(4)
    expect(act(st, 'a', { a: 'seat', k: 0 })).toBeNull()
    expect(act(st, 'b', { a: 'seat', k: 0 })).toBeNull()
    expect(act(st, 'c', { a: 'seat', k: 0 })).toMatch(/满/)
    next(st)
    expect(st.phase).toBe('plan')
    expect([E.members(st, 0).length, E.members(st, 1).length]).toEqual([2, 2])
  })
  it('waits for the Empress to use her seal before dealing', () => {
    const st = make(4)
    crown(st, 'a')
    two.forEach((team, k) => team.forEach((p) => act(st, p, { a: 'seat', k })))
    expect(st.phase).toBe('pick')
    expect(act(st, 'a', { a: 'confine', p: 'c' })).toBeNull()
    expect(st.phase).toBe('plan')
    expect(st.confined).toBe('c')
  })
})

describe('an errand', () => {
  it('passes on enough points and pays the workers, with one extra for the low ranks', () => {
    const st = make(4)
    seat(st, two)
    st.rank.c = 3; st.merit.c = need(st)[3]
    play(st)
    expect(st.results.tasks.map((t) => [t.total, t.need, t.pass])).toEqual([[6, 3, true], [6, 3, true]])
    expect(st.merit.a).toBe(E.TIERS.mid.work + 1)
    expect(st.merit.c).toBe(need(st)[3] + E.TIERS.mid.work)
    expect([st.rank.a, st.rank.b]).toEqual([1, 1]) // five is just enough to rise
  })
  it('asks a lone worker for two points and pays little for it', () => {
    expect([E.needFor(1), E.needFor(2), E.needFor(3), E.needFor(3, 'risk')]).toEqual([2, 3, 5, 6])
    const st = make(3)
    seat(st, [['a', 'b'], ['c']])
    play(st)
    expect(day(st, 'c').parts.errand).toBe(E.GAIN.solo)
    expect(act(make(3), 'a', { a: 'act', do: 'boast' })).toBeNull() // not the time: ignored
  })
  it('refuses credit alone and keeps the turn open', () => {
    const st = make(3)
    seat(st, [['a', 'b'], ['c']])
    expect(act(st, 'c', { a: 'act', do: 'boast' })).toMatch(/邀功/)
    expect(st.acts).toEqual({})
  })
  it('halves nothing for strangers: everyone on a failed errand pays in full', () => {
    const st = make(4)
    seat(st, two, 1)
    st.merit.a = st.merit.c = 4; st.rank.a = st.rank.c = 0
    play(st)
    expect([st.merit.a, st.merit.c]).toEqual([1, 1])
  })
})

describe('favour cards', () => {
  it('pearls always count, the dance only on a pass, and help saves an errand', () => {
    const st = make(4)
    seat(st, two, 3)
    st.draw.a = st.draw.b = 1
    play1(st, 'a', 'dance')
    play1(st, 'c', 'help', { errand: 0 })
    play1(st, 'd', 'pearl')
    play(st)
    expect(st.results.tasks[0]).toMatchObject({ total: 3, pass: true })
    expect(day(st, 'a').parts.dance).toBe(E.GAIN.dance)
    expect(day(st, 'c').parts.help).toBe(E.GAIN.help)
    expect(day(st, 'd').parts.pearl).toBe(E.GAIN.pearl)
  })
  it('help is only for somebody else’s errand', () => {
    const st = make(4)
    seat(st, two)
    expect(play1(st, 'a', 'help', { errand: 0 })).toMatch(/别人/)
    expect(st.acts.a).toBeUndefined()
    expect(st.hand.a).toHaveLength(1)
  })
  it('dressing up adds lots, but not for yesterday’s favourite', () => {
    const st = make(4)
    seat(st, two)
    play(st)
    expect(st.hot).toBe('d')
    next(st)
    seat(st, two)
    expect(play1(st, 'd', 'dress')).toMatch(/得宠/)
    st.hand.d = []
    expect(play1(st, 'c', 'dress')).toBeNull()
    play(st)
    expect(day(st, 'd').lots).toBe(0)
    expect(day(st, 'c').lots).toBe(2 + E.FAVOR.dress)
  })
})

describe('schemes and wards', () => {
  const noble = (st, ...who) => who.forEach((p) => { st.rank[p] = E.PIN; st.merit[p] = need(st)[E.PIN] })
  it('cannot touch anyone below Concubine', () => {
    const st = make(4)
    seat(st, two)
    expect(play1(st, 'a', 'tattle', { p: 'b' })).toMatch(/嫔/)
    expect(play1(st, 'a', 'trip', { errand: 1 })).toMatch(/嫔/)
  })
  it('sabotage sinks an errand in secret and pays a day later', () => {
    const st = make(4)
    seat(st, two, 3)
    noble(st, 'a')
    st.draw.a = 2; st.draw.b = 1 // 3 of 3: one sabotage is enough
    play1(st, 'c', 'trip', { errand: 0 })
    play(st)
    expect(st.results.tasks[0]).toMatchObject({ total: 2, pass: false })
    expect(st.owed.c).toBe(E.GAIN.trip)
    expect(st.results.schemes).toBe(1)
    expect(JSON.stringify(E.pub(st))).not.toMatch(/"trip"/)
    next(st)
    seat(st, two)
    play(st)
    expect(day(st, 'c').parts.arrived).toBe(E.GAIN.trip)
  })
  it('pays nothing for sabotage that changes nothing', () => {
    const st = make(4)
    seat(st, two, 3)
    noble(st, 'a')
    play1(st, 'c', 'trip', { errand: 0 }) // 6 - 1 still passes
    play(st)
    expect(st.owed.c).toBe(0)
  })
  it('a charm blocks a scheme and is used up', () => {
    const st = make(4)
    seat(st, two)
    noble(st, 'b')
    give(st, 'b', 'charm')
    play1(st, 'a', 'tattle', { p: 'b' })
    play(st)
    expect(day(st, 'b').parts.tattle).toBeUndefined()
    expect(st.hand.b).toHaveLength(0)
    expect(E.priv(st, 'a').notes.some((n) => n.k === 'blocked')).toBe(true)
  })
  it('a bite blocks it and costs the schemer', () => {
    const st = make(4)
    seat(st, two)
    noble(st, 'b')
    give(st, 'b', 'bite')
    play1(st, 'c', 'tattle', { p: 'b' })
    play(st)
    expect(day(st, 'c').parts.bite).toBe(-E.GAIN.bite)
    expect(day(st, 'b').parts.tattle).toBeUndefined()
  })
  it('tales cost favour, a theft takes a card, and discord breaks an alliance', () => {
    const st = make(4)
    seat(st, two)
    noble(st, 'b', 'c')
    play1(st, 'a', 'tattle', { p: 'b' })
    give(st, 'c', 'pearl')
    play1(st, 'd', 'steal', { p: 'c' })
    play(st)
    expect(day(st, 'b').parts.tattle).toBe(-E.GAIN.tattle)
    expect(st.hand.c).toHaveLength(0)
    expect(st.hand.d.map((c) => c.k)).toEqual(['pearl'])

    const t = make(4)
    seat(t, two)
    noble(t, 'a', 'b')
    act(t, 'a', { a: 'invite', p: 'b' }); act(t, 'b', { a: 'answer', yes: true })
    play1(t, 'c', 'rift', { p: 'b' })
    play(t)
    expect(E.friends(t, 'a')).toEqual([])
  })
})

describe('contests', () => {
  const fight = (k, mine, hers, advanced = 'advanced') => {
    const st = make(4, { edition: advanced })
    seat(st, two)
    st.draw.a = mine; st.draw.c = hers
    st.merit.a = st.merit.c = 10
    st.tasks.forEach((t) => { t.tier = 'mid' })
    play1(st, 'a', k, { p: 'c' })
    play(st)
    return st
  }
  it('the higher draw takes three favour from the lower, in the open', () => {
    const st = fight('beauty', 3, 1)
    expect(E.pub(st).results.contests[0]).toMatchObject({ a: 'a', b: 'c', av: 3, bv: 1, winner: 'a' })
    expect([day(st, 'a').parts.contest, day(st, 'c').parts.contest]).toEqual([E.GAIN.contest, -E.GAIN.contest])
  })
  it('the lower shot wins the shuttlecock, and a draw changes nothing', () => {
    expect(fight('shuttle', 1, 3).results.contests[0].winner).toBe('a')
    expect(fight('poem', 2, 2).results.contests[0].winner).toBeNull()
  })
  it('snatching snacks moves silver, not favour', () => {
    const st = fight('snack', 3, 1)
    expect(day(st, 'c').coins.snack).toBe(-E.GAIN.snack)
    expect(day(st, 'a').coins.snack).toBe(E.GAIN.snack)
    expect(day(st, 'a').parts.contest).toBeUndefined()
  })
})

describe('silver and alliances', () => {
  it('buys one card a day', () => {
    const st = make(4)
    seat(st, two)
    st.silver.a = 500
    expect(act(st, 'a', { a: 'buy' })).toBeNull()
    expect([st.silver.a, st.hand.a.length]).toEqual([400, 1])
    expect(act(st, 'a', { a: 'buy' })).toMatch(/一天/)
    st.silver.b = 0
    expect(act(st, 'b', { a: 'buy' })).toMatch(/银两/)
  })
  it('silver buys a point on the errand, once a day', () => {
    const st = make(4)
    seat(st, two, 1)
    st.silver.a = 900
    expect(act(st, 'a', { a: 'tip', kind: 'push' })).toBeNull()
    act(st, 'a', { a: 'tip', kind: 'push' })
    expect(st.silver.a).toBe(900 - E.TIPS.push.price)
    play(st)
    expect(day(st, 'a').v).toBe(2)
    expect(day(st, 'b').v).toBe(1)
  })
  it('silver buys lots for the Emperor, but not for yesterday’s favourite', () => {
    const st = make(4)
    seat(st, two)
    st.silver.a = 900
    st.silver.b = 900
    st.hot = 'b'
    expect(act(st, 'b', { a: 'tip', kind: 'lots' })).toMatch(/得宠/)
    act(st, 'a', { a: 'tip', kind: 'lots' })
    play(st)
    expect(day(st, 'a').lots).toBe(2 + E.TIPS.lots.add)
  })
  it('the two highest ranks and empty purses cannot buy help', () => {
    const st = make(4)
    seat(st, two)
    st.silver.a = 900
    st.rank.a = E.TOP
    expect(act(st, 'a', { a: 'tip', kind: 'push' })).toMatch(/位份/)
    st.silver.b = 0
    expect(act(st, 'b', { a: 'tip', kind: 'push' })).toMatch(/银两/)
    expect(st.silver.a).toBe(900)
  })
  it('savings stop at the purse limit, and the record says so', () => {
    const st = make(4)
    seat(st, two)
    st.silver.a = E.PURSE - 10
    play(st)
    expect(st.silver.a).toBe(E.PURSE)
    expect(Object.values(day(st, 'a').coins).reduce((x, y) => x + y, 0)).toBe(10)
  })
  it('sworn sisters are from Concubine up, once, and lose less together', () => {
    const st = make(6)
    seat(st, [['a', 'b'], ['c', 'd'], ['e', 'f']], 1)
    expect(act(st, 'a', { a: 'invite', p: 'b' })).toMatch(/嫔/)
    st.order.forEach((p) => { st.rank[p] = E.PIN; st.merit[p] = need(st)[E.PIN] + 3 })
    expect(act(st, 'a', { a: 'invite', p: 'b' })).toBeNull()
    act(st, 'b', { a: 'answer', yes: true })
    expect(E.friends(st, 'a')).toEqual(['b'])
    play(st)
    expect(day(st, 'a').parts.errand).toBe(-2)
    expect(day(st, 'c').parts.errand).toBe(-E.TIERS.mid.fail)
  })
  it('a faction holds three at most and sees its own choices', () => {
    const st = make(6, { edition: 'advanced' })
    seat(st, [['a', 'b'], ['c', 'd'], ['e', 'f']])
    st.order.forEach((p) => { st.rank[p] = E.PIN; st.merit[p] = need(st)[E.PIN] })
    act(st, 'a', { a: 'invite', p: 'b' }); act(st, 'b', { a: 'answer', yes: true })
    act(st, 'b', { a: 'invite', p: 'c' }); act(st, 'c', { a: 'answer', yes: true })
    expect(E.friends(st, 'a').sort()).toEqual(['b', 'c'])
    expect(act(st, 'c', { a: 'invite', p: 'd' })).toMatch(/3/)
    act(st, 'b', { a: 'act', do: 'work' })
    expect(E.priv(st, 'a').friendActs).toEqual([{ p: 'b', do: 'work', card: null }])
    expect(E.priv(st, 'd').friendActs).toEqual([])
  })
})

describe('rank', () => {
  it('moves one step a day, and a golden pardon stops a fall', () => {
    const st = make(4, { edition: 'advanced' })
    seat(st, two)
    st.merit.a = 100
    st.rank.c = 4; st.merit.c = 0; st.rank.d = 4; st.merit.d = 0
    give(st, 'd', 'pardon')
    st.draw.c = st.draw.d = 1
    st.tasks.forEach((t) => { t.tier = 'mid' })
    play(st)
    expect(st.rank.a).toBe(1)
    expect(st.rank.c).toBe(3)
    expect(st.rank.d).toBe(4)
    expect(st.hand.d).toHaveLength(0)
  })
  it('crowns only a woman who was already Imperial Consort that morning', () => {
    const fresh = make(4)
    seat(fresh, two)
    fresh.rank.a = E.TOP - 1; fresh.merit.a = 100
    play(fresh)
    expect([fresh.rank.a, fresh.empress]).toEqual([E.TOP, null])

    const st = make(4)
    seat(st, two)
    st.rank.a = E.TOP; st.merit.a = need(st)[E.EMPRESS]
    play(st)
    expect([st.empress, st.rank.a, st.power, st.reign]).toEqual(['a', E.EMPRESS, E.powerFor(4, false), 0])
    expect(st.results.crowned).toBe('a')
    expect(st.phase).toBe('reveal')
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

describe('the battle for the throne', () => {
  const court = (n = 4) => {
    const st = make(n)
    crown(st, 'a')
    seat(st, n === 4 ? two : [['a', 'b'], ['c', 'd'], ['e']])
    st.merit.b = st.merit.c = st.merit.d = 4
    return st
  }
  it('three days on the throne make her Empress Dowager, and the winner', () => {
    const st = court()
    for (let i = 0; i < E.REIGN; i++) {
      if (i) { next(st); seat(st, two) }
      play(st)
    }
    expect(st.phase).toBe('over')
    expect([st.winner, st.rank.a]).toEqual(['a', E.DOWAGER])
  })
  it('a carried petition pays its signers and costs her a point', () => {
    const st = court()
    const power = st.power
    expect(E.petitionNeed(4)).toBe(2)
    play(st, { b: { sign: true }, c: { sign: true } })
    expect(st.results.petition).toMatchObject({ count: 2, carried: true, signers: [] })
    expect(day(st, 'b').parts.petition).toBe(E.SIGN)
    expect(st.power).toBe(power - 1)
  })
  it('a failed petition names and punishes those who signed', () => {
    const st = court()
    play(st, { b: { sign: true } })
    expect(E.pub(st).results.petition).toMatchObject({ count: 1, carried: false, signers: ['b'] })
    expect(day(st, 'b').parts.petition).toBe(-E.SIGN)
    expect(st.power).toBe(E.powerFor(4, false))
  })
  it('with no standing left she falls, and whoever struck is rewarded', () => {
    const st = court()
    st.power = 1
    play1(st, 'c', 'tattle', { p: 'a' })
    play(st)
    expect(st.results.dethroned).toEqual({ p: 'a', by: 'card' })
    expect([st.empress, st.rank.a, st.merit.a]).toEqual([null, E.TOP - 1, E.needAt(E.TOP - 1, 1)])
    expect(day(st, 'c').parts.blow).toBe(E.LAST_BLOW)
  })
  it('a golden pardon keeps her on the throne once', () => {
    const st = court()
    st.power = 1
    give(st, 'a', 'pardon')
    play1(st, 'c', 'tattle', { p: 'a' })
    play(st)
    expect([st.empress, st.power]).toEqual(['a', 1])
    expect(st.results.throne.saved).toBe(true)
  })
  it('five or more need two different blows on the same day', () => {
    expect([E.knocksFor(4), E.knocksFor(5), E.knocksFor(8)]).toEqual([1, 2, 2])
    const one = court(5)
    const power = one.power
    play1(one, 'c', 'tattle', { p: 'a' })
    play(one)
    expect(one.power).toBe(power)
    const both = court(5)
    play1(both, 'c', 'tattle', { p: 'a' })
    play(both, { b: { sign: true }, d: { sign: true }, e: { sign: true } })
    expect(both.results.throne.knocks.sort()).toEqual(['card', 'petition'])
    expect(both.power).toBe(power - 1)
  })
  it('the confined cannot play or sign, and not the same one two days running', () => {
    const st = make(4)
    crown(st, 'a')
    act(st, 'a', { a: 'confine', p: 'b' })
    seat(st, two)
    expect(play1(st, 'b', 'pearl')).toMatch(/禁足/)
    expect(act(st, 'b', { a: 'buy' })).toMatch(/禁足/)
    st.hand.b = []
    play(st, { b: { sign: true } })
    expect(st.results.petition.count).toBe(0)
    next(st)
    expect(act(st, 'a', { a: 'confine', p: 'b' })).toMatch(/两天/)
  })
  it('she may double or stop one stipend', () => {
    const st = make(4)
    crown(st, 'a')
    st.event = null
    act(st, 'a', { a: 'money', p: 'b', kind: 'dock' })
    act(st, 'a', { a: 'confine', p: 'c' })
    seat(st, two)
    play(st)
    expect(day(st, 'b').coins.pay).toBeUndefined()
    expect(day(st, 'd').coins.pay).toBe(E.RANKS[0].pay)
  })
})

describe('events', () => {
  const morning = (k, n = 4) => {
    const st = make(n, { edition: 'advanced' })
    seat(st, two)
    play(st)
    st.merit.a = 0
    st.deck.push({ u: serial++, k })
    next(st)
    return st
  }
  it('happen when drawn in the morning, never into a hand', () => {
    const st = morning('dowager')
    expect(st.event).toBe('dowager')
    st.order.forEach((p) => st.hand[p].forEach((c) => expect(E.CARDS[c.k].kind).not.toBe('event')))
  })
  it('an amnesty gives everyone three favour and a fire takes a card', () => {
    const st = morning('amnesty')
    expect(st.merit.a).toBe(3)
    const fire = morning('fire')
    fire.order.forEach((p) => expect(E.priv(fire, p).notes.some((n) => n.k === 'burnt')).toBe(true))
  })
  it('a right diagnosis pays, and the answer stays hidden until the reveal', () => {
    const st = morning('doctor')
    const answer = st.eventData.answer
    expect(E.pub(st).eventData).toEqual({})
    act(st, 'a', { a: 'guess', g: answer })
    next(st)
    play(st)
    expect(day(st, 'a').coins.guess).toBe(E.GUESS_PAY)
    expect(E.pub(st).eventData.answer).toBe(answer)
  })
})

describe('secrets', () => {
  it('publishes favour and the number of cards, but never hands, silver or choices before the end', () => {
    const st = make(5, { edition: 'advanced' })
    seat(st, [['a', 'b'], ['c', 'd'], ['e']])
    st.rank.a = E.PIN
    st.tasks.forEach((t) => { t.tier = 'mid' })
    play1(st, 'e', 'spy', { p: 'a' })
    const seen = JSON.stringify(E.pub(st))
    expect(E.pub(st).merit).toEqual(st.merit)
    for (const word of ['"silver"', '"hand"', '"truth"', '"owed"', '"acts"', '"deck"', '"spy"', '"shooters"']) expect(seen).not.toContain(word)
    play(st)
    const after = JSON.stringify(E.pub(st))
    for (const word of ['"silver"', '"hand"', '"acts"', '"owed"', '"spy"', '"truth"']) expect(after).not.toContain(word)
    expect(E.priv(st, 'e').notes.find((n) => n.k === 'spy')).toMatchObject({ p: 'a', do: 'work' })
  })
  it('keeps her own record of each day', () => {
    const st = make(4)
    seat(st, two)
    play(st)
    expect(day(st, 'a')).toMatchObject({ round: 1, pass: true, from: 0, to: st.merit.a, parts: { errand: 5 }, coins: { pay: E.RANKS[0].pay }, lots: 2, did: 'work', v: 3, sum: 6, need: 3, mates: 1 })
    expect(E.priv(st, 'a').was).toBe(0)
  })
})

describe('a table of nine or ten', () => {
  it.each([9, 10])('%i: two decks, three errands with room for all, and a standing of 3 that takes two blows', (n) => {
    const st = make(n), big = make(n, { edition: 'advanced' })
    expect(st.deck.length + st.discard.length + st.order.reduce((a, p) => a + st.hand[p].length, 0)).toBe(60)
    expect(big.deck.length + big.discard.length + big.order.reduce((a, p) => a + big.hand[p].length, 0)).toBe(104)
    expect(new Set([...st.deck, ...st.discard, ...st.order.flatMap((p) => st.hand[p])].map((c) => c.u)).size).toBe(60)
    expect(E.slotsFor(n)).toBe(n === 9 ? 3 : 4)
    expect([E.powerFor(n, false), E.knocksFor(n)]).toEqual([3, 2])
  })
  it('needs half of the others to sign at nine and ten, more than half at smaller tables', () => {
    expect([3, 4, 5, 6, 7, 8, 9, 10].map(E.petitionNeed)).toEqual([2, 2, 3, 3, 4, 4, 4, 5])
  })
})

describe('computer players', () => {
  it.each([[3, {}], [4, { edition: 'advanced' }], [5, {}], [8, { edition: 'advanced' }], [8, {}], [9, {}], [9, { edition: 'advanced' }], [10, {}], [10, { edition: 'advanced' }]])('%i of them finish a game (%o)', (n, settings) => {
    for (let game = 0; game < 8; game++) {
      const st = E.create(ids(n), settings, ctx)
      let guard = 0
      while (st.phase !== 'over' && guard++ < 3000) {
        let moved = false
        for (const p of st.order) {
          const m = E.botMove(st, p)
          if (m) { expect(E.handle(st, p, m, ctx)).toBeNull(); moved = true }
        }
        if (!moved) next(st)
        st.order.forEach((p) => { expect(st.silver[p]).toBeGreaterThanOrEqual(0); expect(st.hand[p].length).toBeLessThanOrEqual(E.HAND) })
      }
      expect(st.phase).toBe('over')
      expect(st.winner).toBeTruthy()
      expect(JSON.parse(JSON.stringify(st))).toEqual(st)
    }
  })
})

describe('the art', () => {
  it('has a picture for every card, bulletin and the Dowager', () => {
    const wanted = [...Object.keys(E.CARDS).map((k) => `phx-${k}`), `harem-${E.DOWAGER}`, ...['border', 'drought', 'harvest', 'dark'].map((k) => `court-${k}`)]
    expect(wanted.filter((name) => !existsSync(`public/assets/sprites/${name}.webp`))).toEqual([])
  })
})
