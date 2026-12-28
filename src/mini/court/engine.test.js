import { describe, expect, it } from 'vitest'
import * as E from './engine'

const ctx = { isHost: false, timer() {} }
const host = { ...ctx, isHost: true }
const ids = (n) => ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'].slice(0, n)
const make = (n = 5) => E.create(ids(n), {}, ctx)
const role = (st, r) => st.officials.find((p) => st.roles[p] === r)
const loyal = (st) => st.officials.filter((p) => !st.traitors.includes(p))
const decree = (st, over = {}) => ({ a: 'decree', ...E.autoDecree(st), ...over })
const next = (st) => E.handle(st, st.order[0], { a: 'next' }, host)
const send = (st, over = {}) => expect(E.handle(st, E.dutyOf(st), decree(st, over), ctx)).toBeNull()
// everyone votes; `how` says what each one adds to a plain yes
const ballot = (st, how = () => ({})) => st.officials.forEach((p) => { if (st.phase === 'vote') E.handle(st, p, { a: 'vote', ok: true, ...how(p) }, ctx) })
// send the officials out, then fix what each one drew so a test controls the result
const work = (st, { base = 3, sab = [], how, over, news = null } = {}) => {
  st.bulletin = news
  send(st, over)
  ballot(st, how)
  Object.values(st.jobs).forEach((list) => list.forEach((j) => { j.base = base }))
  st.officials.forEach((p) => st.jobs[p].slice().forEach((j) => E.handle(st, p, { a: 'work', k: j.k, sab: sab.includes(p) }, ctx)))
}
const night = (st, gates = {}) => {
  next(st) // result -> night
  const eunuch = role(st, 'eunuch')
  E.handle(st, eunuch, { a: 'spy', p: st.officials.find((p) => p !== eunuch) }, ctx)
  st.officials.forEach((p) => E.handle(st, p, { a: 'gate', gate: gates[p] || 'heart' }, ctx))
}
const toDay = (st, day) => {
  while (st.day < day && st.phase !== 'over') {
    if (st.phase === 'court') work(st); else if (st.phase === 'result') night(st); else next(st)
    if (st.phase === 'court') E.STATS.forEach((s) => { st.stats[s] = E.START })
  }
}

describe('seats', () => {
  it.each([4, 5, 6, 7, 8, 9, 10])('%i players are all officials, with one chancellor, one eunuch and the right number of traitors', (n) => {
    const st = make(n)
    expect(st.officials).toEqual(ids(n))
    expect(Object.values(st.roles).filter((r) => r === 'chancellor')).toHaveLength(1)
    expect(Object.values(st.roles).filter((r) => r === 'eunuch')).toHaveLength(1)
    expect(st.traitors).toHaveLength({ 4: 1, 5: 1, 6: 2, 7: 2, 8: 2, 9: 3, 10: 3 }[n])
    expect(st.checks).toBe(n >= 6 ? 2 : 1)
    expect(st.stats).toEqual(n === 4 ? { gold: 3, army: 5, heart: 4 } : { gold: n === 9 ? 5 : 4, army: n === 7 || n >= 9 ? 4 : 3, heart: n === 6 ? 3 : 4 }) // tuned so neither side is favoured
    expect(E.daysFor(n)).toBe(n === 4 ? 8 : 7)
    expect(st.bulletin).toBeNull()
  })
  it('refuses the wrong table size', () => {
    expect(make(3).error).toBeTruthy()
    expect(E.create([...ids(10), 'k'], {}, ctx).error).toBeTruthy()
  })
})

describe('duty and the vote', () => {
  it('only lets the official on duty write a complete decree', () => {
    const st = make()
    const other = st.officials.find((p) => p !== E.dutyOf(st))
    expect(E.handle(st, other, decree(st), ctx)).toBeTruthy()
    const d = E.autoDecree(st)
    expect(E.handle(st, E.dutyOf(st), decree(st, { tasks: d.tasks.slice(0, 1) }), ctx)).toMatch('2')
    expect(E.handle(st, E.dutyOf(st), decree(st, { teams: [d.teams[0], d.teams[1].slice(0, 1)] }), ctx)).toBeTruthy()
    expect(E.handle(st, E.dutyOf(st), decree(st, { watch: d.watch.slice(0, 1) }), ctx)).toBeTruthy()
    expect(st.phase).toBe('court')
    send(st)
    expect(st.phase).toBe('vote')
  })
  it('passes the duty on by seat each day', () => {
    const st = make()
    const first = st.order.indexOf(E.dutyOf(st))
    toDay(st, 2)
    expect(st.order.indexOf(E.dutyOf(st))).toBe((first + 1) % 5)
  })
  it('keeps the ballots shut until all are in, then lays them open', () => {
    const st = make()
    send(st)
    E.handle(st, st.officials[0], { a: 'vote', ok: true }, ctx)
    expect(E.pub(st).voted).toEqual([st.officials[0]])
    expect(E.pub(st).voteLog).toEqual([])
    ballot(st)
    expect(st.phase).toBe('task')
    expect(Object.keys(E.pub(st).voteLog[0].ballots)).toHaveLength(5)
  })
  it('turns a decree down on a majority, once a day, and counts the duty official as yes', () => {
    const st = make()
    const first = E.dutyOf(st)
    send(st)
    ballot(st, () => ({ ok: false }))
    expect(st.phase).toBe('court')
    expect(st.rejected).toBe(true)
    expect(E.dutyOf(st)).not.toBe(first)
    expect(st.voteLog[0].ballots[first].ok).toBe(true)
    send(st)
    ballot(st, () => ({ ok: false }))
    expect(st.phase).toBe('task')
  })
  it('lets the host skip both the writing and the vote', () => {
    const st = make(8)
    next(st)
    expect(st.phase).toBe('vote')
    next(st)
    expect(st.phase).toBe('task')
  })
  it('locks an official up on a majority, from day 2 and never twice running', () => {
    const st = make()
    const [x] = st.officials
    send(st)
    expect(E.handle(st, st.officials[1], { a: 'vote', jail: x }, ctx)).toBeTruthy()
    ballot(st)
    toDay(st, 2)
    send(st)
    ballot(st, () => ({ jail: x }))
    expect(st.jailed).toBe(x)
    expect(st.jobs[x]).toEqual([])
    expect(st.decree.teams.flat()).not.toContain(x)
    Object.values(st.jobs).forEach((list) => list.forEach((j) => { j.base = 3 }))
    st.officials.forEach((p) => st.jobs[p].slice().forEach((j) => E.handle(st, p, { a: 'work', k: j.k }, ctx)))
    expect(st.phase).toBe('result')
    night(st)
    expect(st.picks[x]).toBeUndefined()
    next(st)
    send(st)
    expect(E.handle(st, st.officials[1], { a: 'vote', jail: x }, ctx)).toBeTruthy()
  })
})

describe('the verdict', () => {
  it('cannot be voted before day 3, or day 4 at a big table', () => {
    const st = make()
    send(st)
    expect(E.handle(st, loyal(st)[0], { a: 'vote', convict: st.traitors[0] }, ctx)).toBeTruthy()
    const big = make(7)
    toDay(big, 3)
    send(big)
    expect(E.handle(big, loyal(big)[0], { a: 'vote', convict: big.traitors[0] }, ctx)).toBeTruthy()
  })
  it('needs a majority, then wins or loses at once', () => {
    const st = make()
    toDay(st, 3)
    send(st)
    const t = st.traitors[0], two = loyal(st).slice(0, 2)
    ballot(st, (p) => (two.includes(p) ? { convict: t } : {}))
    expect(st.phase).toBe('task')
    const right = make()
    toDay(right, 3)
    send(right)
    ballot(right, (p) => (p !== right.traitors[0] ? { convict: right.traitors[0] } : {}))
    expect([right.winner, right.why]).toEqual(['court', 'caught'])
    const wrong = make()
    toDay(wrong, 3)
    send(wrong)
    const x = loyal(wrong)[0]
    ballot(wrong, (p) => (p !== x ? { convict: x } : {}))
    expect([wrong.winner, wrong.why, wrong.accused]).toEqual(['traitor', 'wrong', x])
  })
})

describe('the work', () => {
  it('passes when the team averages two points, reads out the total and charges the petition left aside', () => {
    const st = make()
    const before = { ...st.stats }
    work(st, { base: 2 })
    expect(st.phase).toBe('result')
    st.results.tasks.forEach((t) => { expect(t.pass).toBe(true); expect(t.total).toBeGreaterThanOrEqual(t.need) })
    const moved = (card) => st.stats[E.CARDS[card].stat] - before[E.CARDS[card].stat]
    st.results.tasks.forEach((t) => expect(moved(t.card)).toBe(1))
    expect(moved(st.results.ignored)).toBe(-1)
  })
  it('only a traitor can sabotage, and a skill point still counts when they do', () => {
    const st = make()
    work(st, { sab: st.officials })
    st.officials.forEach((p) => {
      const g = st.truth[0].given[p][0]
      expect(g.sab).toBe(st.traitors.includes(p))
      if (g.sab) expect(g.v).toBe(E.bonus(st.roles[p], E.CARDS[g.card].stat))
    })
    expect(st.sabotaged).toBe(true)
  })
})

describe('urgent news', () => {
  it('asks one more point of morale work in a drought', () => {
    expect(E.needFor(['a', 'b'], 'relief', 'drought')).toBe(5)
    expect(E.needFor(['a', 'b'], 'tax', 'drought')).toBe(4)
  })
  it('doubles a passed treasury task at harvest', () => {
    const st = make()
    st.stats = { gold: 1, army: 9, heart: 9 }
    work(st, { news: 'harvest' })
    expect(st.stats.gold).toBe(3)
  })
  it('costs two on the enemy meter when a gate falls at war', () => {
    const st = make()
    work(st, { sab: st.traitors, news: 'border' })
    st.decree.watch = []
    night(st, { [st.traitors[0]]: 'gold' })
    expect(st.news).toEqual({ kind: 'raid', gate: 'gold', worse: true })
    expect(st.enemy).toBe(2)
  })
  it('allows only one watchman on a moonless night', () => {
    const st = make()
    st.bulletin = 'dark'
    expect(E.handle(st, E.dutyOf(st), { a: 'decree', ...E.autoDecree(st), watch: st.officials.slice(0, 2) }, ctx)).toBeTruthy()
    send(st)
    expect(st.draft.watch).toHaveLength(1)
  })
})

describe('the night', () => {
  it('has no raid on a day nobody sabotaged', () => {
    const st = make()
    work(st)
    night(st, Object.fromEntries(st.officials.map((p) => [p, 'gold'])))
    expect(st.news).toEqual({ kind: 'quiet' })
    expect(st.enemy).toBe(0)
  })
  it('is turned back by a loyal watchman, but not by a traitor on watch', () => {
    const st = make()
    work(st, { sab: st.traitors })
    const t = st.traitors[0], guard = loyal(st)[0]
    st.decree.watch = [guard, t]
    night(st, { [t]: 'gold', [guard]: 'gold' })
    expect(st.news.kind).toBe('guarded')
    const again = make()
    work(again, { sab: again.traitors })
    again.decree.watch = [again.traitors[0], loyal(again)[0]]
    night(again, { [again.traitors[0]]: 'gold', [loyal(again)[0]]: 'army' })
    expect(again.news.kind).toBe('raid')
    expect(again.enemy).toBe(1)
  })
  it('names one traitor among two people the first time a big table holds a gate', () => {
    const st = make(7)
    work(st, { sab: st.traitors })
    const guard = loyal(st)[0]
    st.decree.watch = [guard, loyal(st)[1]]
    night(st, Object.fromEntries([...st.traitors, guard].map((p) => [p, 'army'])))
    expect(st.clue).toHaveLength(2)
    expect(st.clue.filter((p) => st.traitors.includes(p))).toHaveLength(1)
  })
})

describe('the chancellor and the frame', () => {
  it('sees what one official really gave yesterday, a limited number of times', () => {
    const st = make()
    const chancellor = role(st, 'chancellor'), other = st.officials.find((p) => p !== chancellor)
    toDay(st, 2)
    E.handle(st, chancellor, { a: 'check', p: other }, ctx)
    expect(st.notes[0].values[0].v).toBe(st.truth[0].given[other][0].v)
    expect(st.checks).toBe(0)
  })
  it('lets the traitors make one official’s work read as nothing, once a game', () => {
    const st = make()
    const chancellor = role(st, 'chancellor'), t = st.traitors[0]
    const mark = st.officials.find((p) => p !== chancellor && p !== t)
    work(st)
    next(st)
    E.handle(st, st.officials.find((p) => !st.traitors.includes(p)), { a: 'frame', p: mark }, ctx)
    expect(st.framed).toBeNull()
    E.handle(st, t, { a: 'frame', p: mark }, ctx)
    E.handle(st, t, { a: 'frame', p: chancellor }, ctx)
    expect(st.framed.p).toBe(mark)
    expect(E.checkedValues({ ...st, day: 2 }, mark)[0].v).toBe(0)
    expect(E.checkedValues({ ...st, day: 2 }, chancellor)[0].v).toBeGreaterThan(0)
    expect(JSON.stringify(E.pub(st))).not.toContain('framed')
  })
})

describe('claims', () => {
  const failedDay = () => {
    const st = make()
    work(st, { base: 0, sab: st.traitors })
    night(st)
    next(st)
    return st
  }
  it('doubts claims that come to more than the total read out', () => {
    const st = failedDay()
    st.history[0].tasks[0].team.forEach((p) => E.handle(st, p, { a: 'say', k: 'gave', task: 0, v: 3 }, ctx))
    expect(E.pub(st).claims.every((c) => c.doubt)).toBe(true)
  })
  it('keeps what was said, doubts and all, in that day’s public record', () => {
    const st = failedDay()
    st.history[0].tasks[0].team.forEach((p) => E.handle(st, p, { a: 'say', k: 'gave', task: 0, v: 3 }, ctx))
    const said = E.pub(st).claims
    work(st)
    night(st)
    expect(E.pub(st).history[1].claims).toEqual(said)
    expect(E.pub(st).history[0].claims).toEqual([])
  })
  it('rejects a number the official could not have drawn', () => {
    const st = make()
    toDay(st, 2)
    const p = role(st, 'chancellor')
    E.handle(st, p, { a: 'say', k: 'gave', task: st.truth[0].given[p][0].k, v: 4 }, ctx)
    expect(st.claims).toEqual([])
  })
})

describe('the end', () => {
  it('gives the court the game after seven days', () => {
    const st = make()
    toDay(st, E.DAYS)
    work(st); night(st); next(st)
    expect([st.winner, st.why]).toEqual(['court', 'survived'])
  })
  it('gives the traitor the game when a stat runs out or the enemy arrives', () => {
    const st = make()
    st.stats = { gold: 1, army: 1, heart: 1 }
    work(st, { base: 0 })
    next(st)
    expect([st.winner, st.why]).toEqual(['traitor', 'collapse'])
    const raided = make()
    work(raided, { sab: raided.traitors })
    raided.enemy = 2
    raided.decree.watch = []
    night(raided)
    next(raided)
    expect([raided.winner, raided.why]).toEqual(['traitor', 'invasion'])
  })
  it('keeps traitors and draws off the shared screen until the end, then hands out the titles', () => {
    const st = make(7)
    work(st, { sab: st.traitors })
    next(st)
    E.handle(st, loyal(st)[0], { a: 'gate', gate: 'gold' }, ctx)
    const shared = E.pub(st), text = JSON.stringify(shared)
    expect(shared.traitors).toBeUndefined()
    expect(shared.truth).toBeUndefined()
    expect(text).not.toContain('"sab"')
    expect(text).not.toContain('"picks"')
    expect(text).not.toContain('"base"')
    expect(E.priv(st, st.traitors[0]).mates).toEqual([st.traitors[1]])
    st.phase = 'over'
    expect(E.pub(st).traitors).toEqual(st.traitors)
    expect(E.pub(st).titles.merit).toBeTruthy()
  })
})

describe('a table of nine or ten', () => {
  it.each([9, 10])('%i: the three traitors know each other, and catching any one wins', (n) => {
    const st = make(n)
    st.traitors.forEach((p) => expect(E.priv(st, p).mates).toEqual(st.traitors.filter((q) => q !== p)))
    loyal(st).forEach((p) => expect(E.priv(st, p).mates).toEqual([]))
    toDay(st, 3)
    send(st)
    expect(E.handle(st, loyal(st)[0], { a: 'vote', convict: st.traitors[2] }, ctx)).toBeTruthy() // not before day 4
    ballot(st)
    Object.values(st.jobs).forEach((list) => list.forEach((j) => { j.base = 3 }))
    st.officials.forEach((p) => st.jobs[p].slice().forEach((j) => E.handle(st, p, { a: 'work', k: j.k }, ctx)))
    night(st); next(st)
    send(st)
    const x = st.traitors[2], voters = st.officials.filter((p) => p !== x).slice(0, E.majority(n))
    ballot(st, (p) => (voters.includes(p) ? { convict: x } : {}))
    expect([st.winner, st.why, st.accused]).toEqual(['court', 'caught', x])
  })
  it.each([9, 10])('%i: every official gets work, the Chancellor checks twice, and a held gate catches a messenger', (n) => {
    const st = make(n)
    expect(E.priv(st, role(st, 'chancellor')).checks).toBe(2)
    work(st, { sab: st.traitors })
    expect(st.officials.every((p) => st.jobs[p].length === 1)).toBe(true)
    const guard = loyal(st)[0]
    st.decree.watch = [guard, loyal(st)[1]]
    night(st, Object.fromEntries([...st.traitors, guard].map((p) => [p, 'army'])))
    expect(st.news.kind).toBe('guarded')
    expect(st.clue.filter((p) => st.traitors.includes(p))).toHaveLength(1)
  })
})

describe('computer players', () => {
  it.each([4, 6, 8, 9, 10])('%i computers can play a whole game', (n) => {
    for (let game = 0; game < 40; game++) {
      const st = make(n)
      for (let step = 0; step < 800 && st.phase !== 'over'; step++) {
        let moved = false
        for (const p of st.order) {
          const msg = E.botMove(st, p)
          if (msg) { E.handle(st, p, msg, ctx); moved = true; if (st.phase === 'over') break }
        }
        if (st.phase !== 'over' && (!moved || ['result', 'news'].includes(st.phase))) next(st)
      }
      expect(st.phase).toBe('over')
      expect(['court', 'traitor']).toContain(st.winner)
    }
  })
})
