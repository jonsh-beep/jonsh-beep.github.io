import { afterEach, describe, expect, it, vi } from 'vitest'
import * as E from './engine'
import { DRAGON, NIGHTS, START_CASH } from './data'
import { botMove } from './ai'

const ctx = (pid, isHost = false) => ({ pid, isHost, timer() {} })
const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + i)
const send = (st, pid, m) => E.handle(st, pid, m, ctx(pid))
const next = (st) => E.handle(st, 'p0', { a: 'next' }, ctx('p0', true))
const ok = (st, pid, m) => expect(send(st, pid, m), JSON.stringify(m)).toBeNull()
// a building job on a later night
const build = (st, pid, area) => { st.p[pid].built = 0; ok(st, pid, { a: 'build', area }) }
// a game at the first night's preparation, with a quiet night and known hands
function started(n = 3, settings = {}) {
  const st = E.create(ids(n), settings, ctx())
  for (const id of st.ids) st.p[id].hand = []
  next(st)
  return st
}
const inn = (st, pid, ...areas) => { ok(st, pid, { a: 'inn' }); for (const area of areas) build(st, pid, area) }
// run a whole game with computer players; returns the state
function play(n, settings = {}) {
  const st = E.create(ids(n), settings, ctx())
  for (let i = 0; i < 40000 && st.phase !== 'over'; i++) {
    let acted = false
    for (const id of st.ids) {
      const m = botMove(st, id)
      if (m) { const err = send(st, id, m); expect(err, `${st.phase} ${JSON.stringify(m)}`).toBeNull(); acted = true }
    }
    if (!acted) E.onTimer(st, 't', ctx())
  }
  return st
}
afterEach(() => vi.restoreAllMocks())

describe('jianghu inn', () => {
  it('buys an inn, builds up to the slots and hires the missing hands', () => {
    const st = started()
    inn(st, 'p0', 'kitchen', 'tea')
    const p = st.p.p0
    expect([p.cash, p.spent]).toEqual([START_CASH - 40 - 20 - 12, 32])
    expect(E.unkept(p)).toEqual(['rooms', 'tea']) // only the owner: the kitchen is filled first
    ok(st, 'p0', { a: 'hire', job: 'hand' })
    ok(st, 'p0', { a: 'hire', job: 'hand' })
    expect(E.unkept(p)).toEqual([])
    expect(send(st, 'p0', { a: 'build', area: 'casino' })).toMatch(/每晚只能/)
    p.built = 0
    p.cash = 5
    expect(send(st, 'p0', { a: 'build', area: 'casino' })).toMatch(/银两不够/)
  })

  it('allows one building job a night, and the store grows with the goods areas', () => {
    const st = started()
    ok(st, 'p0', { a: 'inn' })
    expect(E.storeOf(st.p.p0)).toBe(20)
    ok(st, 'p0', { a: 'build', area: 'kitchen' })
    expect(send(st, 'p0', { a: 'build', area: 'rooms' })).toMatch(/每晚只能/)
    next(st); next(st); next(st); next(st) // the next night's preparation
    ok(st, 'p0', { a: 'build', area: 'kitchen' })
    expect(E.storeOf(st.p.p0)).toBe(30)
    expect(E.storeOf({ lv: { rooms: 5, kitchen: 5, wine: 5, tea: 5, counter: 5 } })).toBe(20 + 20 + 100)
  })

  it('charges the best price the inn has earned', () => {
    const p = { lv: { rooms: 2, kitchen: 2, tea: 1 }, rep: 3 }
    expect(E.tierOf(p)).toBe(1)
    expect(E.tierOf({ ...p, rep: 2 })).toBe(0)
    expect(E.tierOf({ lv: { rooms: 3, kitchen: 2, tea: 2, wine: 1 }, rep: 6 })).toBe(2)
  })

  it('serves the diners, pays the night’s bills and counts a shortage', () => {
    const st = started()
    inn(st, 'p0', 'kitchen')
    ok(st, 'p0', { a: 'hire', job: 'hand' })
    ok(st, 'p0', { a: 'goods', n: 2 })
    next(st) // to the turns
    next(st) // nobody else has an inn, so the doors open
    const r = st.report.players.p0
    expect(r.sales).toEqual([{ area: 'kitchen', n: 2, unit: 5, sum: 10, short: true }])
    expect(r.rooms).toBe(2 * 3) // two rooms, two of the five lodgers
    expect([r.wages, r.upkeep]).toEqual([3, 6])
    expect(r.cash).toBe(START_CASH - 40 - 20 - 6 - 4 + 16 - 9)
    expect(st.p.p0.rep).toBe(0)
  })

  it('keeps lodgers for a second night and pays for them again', () => {
    const st = started()
    inn(st, 'p0')
    next(st); next(st); next(st) // turns, result, next night
    expect(st.night).toBe(2)
    next(st); next(st); next(st)
    expect(st.report.players.p0.rooms).toBe(6)
    expect(st.report.players.p0.lodgers).toBe(0) // both rooms are still taken
  })

  it('turns unpaid bills into debt that grows', () => {
    const st = started()
    inn(st, 'p0', 'kitchen')
    st.p.p0.cash = 0
    st.p.p0.lv.rooms = 0.0001 // no lodgers to pay with
    next(st); next(st)
    expect(st.p.p0.debt).toBeGreaterThanOrEqual(4)
    expect(st.p.p0.cash).toBe(0)
  })

  it('a talisman stops a poisoning, and nobody hears who poured it', () => {
    const st = started()
    for (const id of ['p0', 'p1']) inn(st, id, 'kitchen')
    st.night = 2
    next(st)
    const [a, b] = st.order.filter((id) => st.p[id].inn)
    st.p[a].hand = ['poison']
    st.p[b].hand = ['ward']
    ok(st, a, { a: 'play', card: 'poison', args: { target: b, area: 'kitchen' } })
    expect(E.pub(st).log.some((l) => l.zh.includes('下毒'))).toBe(false)
    ok(st, a, { a: 'done' })
    ok(st, b, { a: 'done' })
    expect(st.poisoned).toEqual([expect.objectContaining({ by: a, target: b, blocked: true })])
    expect(E.pub(st).poisons).toBeNull()
    expect(st.p[b].hand).toEqual([])
  })

  it('takes a rival’s worker for the hiring price, and protects them after', () => {
    const st = started()
    for (const id of ['p0', 'p1']) { inn(st, id); ok(st, id, { a: 'hire', job: 'hand' }) }
    next(st)
    const [a, b] = st.order.filter((id) => st.p[id].inn)
    st.p[a].hand = ['poach', 'poach']
    const cash = st.p[b].cash
    ok(st, a, { a: 'play', card: 'poach', args: { target: b, job: 'hand' } })
    expect(st.p[b].cash).toBe(cash + 6)
    expect(st.p[b].staff).toEqual([])
    expect(st.p[a].staff).toEqual(['hand', 'hand'])
    st.p[b].staff = ['hand']
    expect(send(st, a, { a: 'play', card: 'poach', args: { target: b, job: 'hand' } })).toMatch(/保护/)
  })

  it('raids an open dice room that is too hot, and cools a shut one', () => {
    const st = started()
    inn(st, 'p0', 'casino')
    st.p.p0.heat = 8
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    next(st); next(st)
    expect(st.report.players.p0.casino.caught).toBe(true)
    expect(st.report.players.p0.fine).toBe(30)
    expect(st.p.p0.heat).toBe(2)
    next(st); next(st) // to the next night's preparation
    ok(st, 'p0', { a: 'casino', open: false })
    next(st); next(st)
    expect(st.report.players.p0.casino).toEqual({ open: false })
    expect(st.p.p0.heat).toBe(0)
  })

  it('a famine halves the stores and shuts the market, but players can still trade', () => {
    const st = started()
    for (const id of ['p0', 'p1']) inn(st, id, 'kitchen')
    ok(st, 'p0', { a: 'goods', n: 10 })
    st.p.p0.cash = 100
    st.events = ['famine']
    next(st); while (st.phase === 'turns') next(st)
    const before = st.p.p0.goods
    next(st)
    expect(st.p.p0.goods).toBe(Math.floor(before / 2))
    next(st)
    expect(send(st, 'p1', { a: 'goods', n: 1 })).toMatch(/官市关门/)
    st.p.p0.goods = 4
    ok(st, 'p0', { a: 'list', qty: 3, price: 7 })
    ok(st, 'p1', { a: 'buyFrom', from: 'p0', n: 2 })
    expect([st.p.p1.goods, st.p.p0.goods, st.p.p0.listing.qty]).toEqual([2, 1, 1])
  })

  it('plays queued cards the moment the turn comes, and ends the turn', () => {
    const st = started()
    for (const id of ['p0', 'p1']) inn(st, id, 'kitchen')
    for (const id of ['p0', 'p1']) { st.p[id].hand = ['feast']; ok(st, id, { a: 'queue', plays: [{ card: 'feast' }] }) }
    next(st)
    expect(st.phase).toBe('result')
    expect([st.p.p0.feast, st.p.p1.feast]).toEqual([1, 1])
  })

  it('lets the hand be cut to five before preparing', () => {
    const st = E.create(ids(2), {}, ctx())
    st.p.p0.hand = ['order', 'feast', 'lure', 'poach', 'poison', 'ward']
    ok(st, 'p0', { a: 'discard', card: 'poison' })
    expect(st.p.p0.hand).toHaveLength(5)
    expect(send(st, 'p0', { a: 'discard', card: 'ward' })).toBeTruthy()
  })

  it('hides hands, goods and poisoners from the television', () => {
    const st = started()
    const seen = JSON.stringify(E.pub(st))
    for (const key of ['"hand":[', '"goods":', '"queue"', '"rumor"', '"poisons":[']) expect(seen).not.toContain(key)
  })

  it('computer players finish the full game at every table size', () => {
    for (const n of [2, 5, 10]) {
      const st = play(n)
      expect(st.phase).toBe('over')
      expect(st.night).toBe(NIGHTS)
      expect(st.rank).toHaveLength(n)
      expect(st.p[st.winner].inn).toBe(true)
    }
  })

  it('Dragon Gate ends when somebody calls it, or at the last night', () => {
    for (const n of [2, 6, 10]) {
      const st = play(n, { version: 'longmen' })
      expect(st.phase).toBe('over')
      expect(st.night).toBeLessThanOrEqual(DRAGON.max)
      if (st.night < DRAGON.max) expect(st.caller.length).toBeGreaterThan(0)
    }
  })
})
