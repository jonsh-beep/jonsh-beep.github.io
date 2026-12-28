import { describe, expect, it } from 'vitest'
import * as E from './engine'

const ctx = { isHost: false, timer() {} }
const host = { ...ctx, isHost: true }
const ids = (n) => ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].slice(0, n)
const make = (n = 5, extra = {}) => E.create(ids(n), {}, { ...ctx, ...extra })
const role = (st, r) => st.officials.find((p) => st.roles[p] === r)
const loyal = (st) => st.officials.filter((p) => !st.traitors.includes(p))
const decree = (st, over = {}) => ({ a: 'decree', ...E.autoDecree(st), ...over })
const next = (st) => E.handle(st, st.order[0], { a: 'next' }, host)
// send the officials out, then fix what each one rolled so a test controls the result
const work = (st, { base = 3, sab = [] } = {}) => {
  expect(E.handle(st, st.emperor, decree(st), ctx)).toBeNull()
  Object.values(st.jobs).forEach((list) => list.forEach((j) => { j.base = base }))
  st.officials.forEach((p) => st.jobs[p].slice().forEach((j) => E.handle(st, p, { a: 'work', k: j.k, sab: sab.includes(p) }, ctx)))
}
const night = (st, gates = {}) => {
  next(st) // result -> night
  const eunuch = role(st, 'eunuch')
  if (eunuch) E.handle(st, eunuch, { a: 'spy', p: st.officials.find((p) => p !== eunuch) }, ctx)
  st.officials.forEach((p) => E.handle(st, p, { a: 'gate', gate: gates[p] || 'heart' }, ctx))
}
const toDay = (st, day) => { while (st.day < day && st.phase !== 'over') { if (st.phase === 'court') work(st); else if (st.phase === 'result') night(st); else next(st); if (st.phase === 'court') E.STATS.forEach((s) => { st.stats[s] = E.START }) } }

describe('seats', () => {
  it.each([4, 5, 6, 7, 8])('%i players get one emperor, one chancellor and the right number of traitors', (n) => {
    const st = make(n)
    expect(st.officials).toHaveLength(n - 1)
    expect(st.officials).not.toContain(st.emperor)
    expect(st.traitors).toHaveLength(n >= 7 ? 2 : 1)
    expect(st.traitors).not.toContain(st.emperor)
    expect(st.officials.filter((p) => st.roles[p] === 'chancellor')).toHaveLength(1)
    expect(st.officials.filter((p) => st.roles[p] === 'eunuch')).toHaveLength(n >= 5 ? 1 : 0)
    expect(st.checks).toBe(n >= 5 ? 2 : 1)
  })
  it('never makes a computer the emperor', () => {
    for (let i = 0; i < 30; i++) expect(make(5, { bot: (p) => p !== 'c' }).emperor).toBe('c')
  })
  it('refuses the wrong table size', () => {
    expect(E.create(ids(3), {}, ctx).error).toBeTruthy()
  })
})

describe('the morning court', () => {
  it('starts at 4, with a fuller treasury from five players up, and one petition for each stat', () => {
    const st = make()
    expect(make(4).stats).toEqual({ gold: 4, army: 4, heart: 4 })
    expect(st.stats).toEqual({ gold: 5, army: 4, heart: 4 })
    expect(st.cards.map((c) => E.CARDS[c].stat)).toEqual(E.STATS)
  })
  it('only lets the emperor issue a complete decree', () => {
    const st = make()
    expect(E.handle(st, st.officials[0], decree(st), ctx)).toBeNull()
    expect(st.phase).toBe('court')
    const d = E.autoDecree(st)
    expect(E.handle(st, st.emperor, decree(st, { tasks: d.tasks.slice(0, 1) }), ctx)).toMatch('2')
    expect(E.handle(st, st.emperor, decree(st, { teams: [d.teams[0], d.teams[1].slice(0, 1)] }), ctx)).toBeTruthy()
    expect(E.handle(st, st.emperor, decree(st, { watch: d.watch.slice(0, 1) }), ctx)).toBeTruthy()
    expect(st.phase).toBe('court')
    expect(E.handle(st, st.emperor, decree(st), ctx)).toBeNull()
    expect(st.phase).toBe('task')
  })
  it('gives one of three officials both petitions', () => {
    const st = make(4)
    const d = E.checkDecree(st, E.autoDecree(st))
    expect(d.teams.map((t) => t.length)).toEqual([2, 2])
    expect(new Set(d.teams.flat()).size).toBe(3)
  })
  it('sends the court out by itself when time is up', () => {
    const st = make(8)
    next(st)
    expect(st.phase).toBe('task')
  })
})

describe('the work', () => {
  it('passes when the team averages two points, and the petition left aside costs one', () => {
    const st = make()
    const before = { ...st.stats }
    work(st, { base: 2 })
    expect(st.phase).toBe('result')
    expect(st.results.tasks.map((t) => t.pass)).toEqual([true, true])
    const moved = (card) => st.stats[E.CARDS[card].stat] - before[E.CARDS[card].stat]
    st.results.tasks.forEach((t) => expect(moved(t.card)).toBe(1))
    expect(moved(st.results.ignored)).toBe(-1)
  })
  it('only a traitor can work for the enemy', () => {
    const st = make()
    work(st, { sab: st.officials })
    st.officials.forEach((p) => expect(st.truth[0].given[p][0].sab).toBe(st.traitors.includes(p)))
    expect(st.sabotaged).toBe(true)
  })
  it('counts silence as honest work', () => {
    const st = make()
    E.handle(st, st.emperor, decree(st), ctx)
    next(st)
    expect(st.sabotaged).toBe(false)
  })
})

describe('the night', () => {
  it('has no raid on a day nobody worked for the enemy', () => {
    const st = make()
    work(st)
    night(st, Object.fromEntries(st.officials.map((p) => [p, 'gold'])))
    expect(st.news).toEqual({ kind: 'quiet' })
    expect(st.enemy).toBe(0)
  })
  it('loses a point at an unguarded gate', () => {
    const st = make()
    work(st, { sab: st.traitors })
    const t = st.traitors[0]
    st.decree.watch = loyal(st).slice(0, 2)
    const before = st.stats.gold
    night(st, { ...Object.fromEntries(loyal(st).map((p) => [p, 'army'])), [t]: 'gold' })
    expect(st.news).toEqual({ kind: 'raid', gate: 'gold' })
    expect(st.stats.gold).toBe(before - 1)
    expect(st.enemy).toBe(1)
  })
  it('is turned back by a loyal watchman, but not by a traitor on watch', () => {
    const st = make()
    work(st, { sab: st.traitors })
    const t = st.traitors[0], guard = loyal(st)[0]
    st.decree.watch = [guard, t]
    night(st, { [t]: 'gold', [guard]: 'gold' })
    expect(st.news.kind).toBe('guarded')
    expect(st.enemy).toBe(0)
    expect(st.clue).toBeNull() // one traitor: no captured messenger
    const again = make()
    work(again, { sab: again.traitors })
    again.decree.watch = [again.traitors[0], loyal(again)[0]]
    night(again, { [again.traitors[0]]: 'gold', [loyal(again)[0]]: 'army' })
    expect(again.news.kind).toBe('raid')
  })
  it('names one traitor among two people the first time a big table holds a gate', () => {
    const st = make(7)
    work(st, { sab: st.traitors })
    const guard = loyal(st)[0]
    st.decree.watch = [guard, loyal(st)[1]]
    night(st, Object.fromEntries([...st.traitors, guard].map((p) => [p, 'army'])))
    expect(st.clue).toHaveLength(2)
    expect(st.clue.filter((p) => st.traitors.includes(p))).toHaveLength(1)
    expect(st.clue).not.toContain(st.emperor)
  })
  it('shows the eunuch which gate the watched official tapped', () => {
    const st = make()
    work(st)
    next(st)
    const eunuch = role(st, 'eunuch'), target = st.officials.find((p) => p !== eunuch)
    E.handle(st, eunuch, { a: 'spy', p: target }, ctx)
    st.officials.forEach((p) => E.handle(st, p, { a: 'gate', gate: p === target ? 'army' : 'gold' }, ctx))
    expect(E.priv(st, eunuch).reports).toEqual([{ day: 1, p: target, gate: 'army' }])
    expect(E.priv(st, target).reports).toEqual([])
  })
})

describe('the chancellor', () => {
  it('sees what one official really gave yesterday, a limited number of times', () => {
    const st = make()
    const chancellor = role(st, 'chancellor'), other = st.officials.find((p) => p !== chancellor)
    expect(E.handle(st, chancellor, { a: 'check', p: other }, ctx)).toBeNull()
    expect(st.notes).toEqual([]) // nothing to look at on day 1
    toDay(st, 2)
    E.handle(st, chancellor, { a: 'check', p: other }, ctx)
    expect(st.notes[0].values[0].v).toBe(st.truth[0].given[other][0].v)
    expect(st.checks).toBe(1)
    E.handle(st, chancellor, { a: 'read', i: 0, task: st.notes[0].values[0].task, v: 0 }, ctx)
    expect(E.pub(st).claims).toEqual([expect.objectContaining({ pid: chancellor, k: 'read', p: other, v: 0 })])
  })
})

describe('claims', () => {
  it('doubts claims that add up to a pass on a task that failed', () => {
    const st = make()
    work(st, { base: 0, sab: st.traitors })
    night(st)
    next(st)
    const team = st.history[0].tasks[0].team
    expect(st.history[0].tasks[0].pass).toBe(false)
    team.forEach((p) => E.handle(st, p, { a: 'say', k: 'gave', task: 0, v: 2 }, ctx))
    expect(E.pub(st).claims.every((c) => c.doubt)).toBe(true)
  })
  it('keeps what was said, doubts and all, in that day’s public record', () => {
    const st = make()
    work(st, { base: 0, sab: st.traitors })
    night(st)
    next(st)
    st.history[0].tasks[0].team.forEach((p) => E.handle(st, p, { a: 'say', k: 'gave', task: 0, v: 2 }, ctx))
    const said = E.pub(st).claims
    work(st)
    night(st)
    expect(E.pub(st).history[1].claims).toEqual(said)
    expect(E.pub(st).history[0].claims).toEqual([])
  })
  it('rejects a number the official could not have rolled', () => {
    const st = make()
    toDay(st, 2)
    const p = role(st, 'chancellor')
    E.handle(st, p, { a: 'say', k: 'gave', task: st.truth[0].given[p][0].k, v: 4 }, ctx)
    expect(st.claims).toEqual([])
  })
})

describe('the verdict', () => {
  it('cannot be given before day 3', () => {
    const st = make()
    expect(E.handle(st, st.emperor, { a: 'accuse', p: st.traitors[0] }, ctx)).toBeTruthy()
    expect(st.phase).toBe('court')
  })
  it('wins for the court when right and for the traitor when wrong', () => {
    const right = make()
    toDay(right, 3)
    E.handle(right, right.emperor, { a: 'accuse', p: right.traitors[0] }, ctx)
    expect([right.winner, right.why]).toEqual(['court', 'caught'])
    const wrong = make()
    toDay(wrong, 3)
    E.handle(wrong, wrong.emperor, { a: 'accuse', p: loyal(wrong)[0] }, ctx)
    expect([wrong.winner, wrong.why]).toEqual(['traitor', 'wrong'])
  })
  it('gives the court the game after seven days', () => {
    const st = make()
    toDay(st, E.DAYS)
    work(st); night(st); next(st)
    expect([st.winner, st.why]).toEqual(['court', 'survived'])
  })
  it('gives the traitor the game when a stat runs out or the enemy arrives', () => {
    const st = make()
    st.stats.gold = 1; st.stats.army = 1; st.stats.heart = 1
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
})

describe('secrets', () => {
  it('keeps traitors, points and taps off the shared screen until the end', () => {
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
    expect(E.priv(st, loyal(st)[1]).traitor).toBe(false)
    expect(E.priv(st, st.traitors[0]).mates).toEqual([st.traitors[1]])
  })
  it('opens the books when the game is over', () => {
    const st = make()
    toDay(st, 3)
    E.handle(st, st.emperor, { a: 'accuse', p: st.traitors[0] }, ctx)
    expect(E.pub(st).traitors).toEqual(st.traitors)
    expect(E.pub(st).truth.length).toBeGreaterThan(0)
  })
})

describe('computer players', () => {
  it.each([4, 6, 8])('%i computers can play a whole game', (n) => {
    for (let game = 0; game < 40; game++) {
      const st = make(n)
      for (let step = 0; step < 600 && st.phase !== 'over'; step++) {
        let moved = false
        for (const p of st.order) {
          const msg = E.botMove(st, p)
          if (msg) { expect(E.handle(st, p, msg, ctx) || null).not.toBe('invalid'); moved = true; if (st.phase === 'over') break }
        }
        if (!moved || st.phase === 'court') next(st)
      }
      expect(st.phase).toBe('over')
      expect(['court', 'traitor']).toContain(st.winner)
    }
  })
})
