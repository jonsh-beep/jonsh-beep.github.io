import { describe, it, expect } from 'vitest'
import * as T from './engine'
import { ZONES } from './map'

const mk = (n = 2) => T.create(['a', 'b', 'c'].slice(0, n), { rounds: 6 })
const own = (st, pid) => st.zones.filter((z) => z.owner === pid).map((z) => z.id)
const neighbourOf = (st, pid) => { const mine = own(st, pid); return ZONES[mine[0]].adj.find((a) => !mine.includes(a)) }

describe('territory', () => {
  it('map has 15 connected zones', () => {
    expect(ZONES.length).toBe(15)
    ZONES.forEach((z) => z.adj.forEach((a) => expect(ZONES[a].adj).toContain(z.id)))
  })
  it('starts with a capital each, 8 energy, only reachable zones are legal', () => {
    const st = mk()
    expect(st.zones.filter((z) => z.owner).length).toBe(2)
    expect(st.players.a.energy).toBe(8)
    const far = st.zones.find((z) => !T.legalZones(st, 'a').includes(z.id))
    expect(T.submit(st, 'a', { [far.id]: 1 }, null)).toBe('zone not reachable')
  })
  it('rejects over-budget bids', () => {
    const st = mk(); const z = neighbourOf(st, 'a')
    expect(T.submit(st, 'a', { [z]: 99 }, null)).toBe('not enough energy')
  })
  it('highest bid captures a neutral zone and pays for it', () => {
    const st = mk(); const z = neighbourOf(st, 'a')
    T.submit(st, 'a', { [z]: 5 }, null)
    T.submit(st, 'b', {}, null)
    expect(st.zones[z].owner).toBe('a')
    expect(st.players.a.energy).toBe(3)
    expect(st.phase).toBe('reveal')
    expect(st.resolve.events[0].winner).toBe('a')
  })
  it('defender wins ties; losing attackers are not charged', () => {
    const st = mk(); const bz = own(st, 'b')[0]
    const aTarget = ZONES[bz].adj.find((x) => T.legalZones(st, 'a').includes(x))
    if (aTarget === undefined) return // not adjacent on this random layout
    st.zones[bz].owner = 'b'; st.zones[aTarget].owner = 'a'
    T.submit(st, 'a', { [bz]: 3 }, null); T.submit(st, 'b', { [bz]: 3 }, null)
    expect(st.zones[bz].owner).toBe('b')
    expect(st.players.a.energy).toBe(8)
    expect(st.players.b.energy).toBe(5)
  })
  it('trap penalises every attacker and is consumed', () => {
    const st = mk(); const bz = own(st, 'b')[0]
    const az = ZONES[bz].adj[0]; st.zones[az].owner = 'a'
    T.submit(st, 'b', {}, bz)
    T.submit(st, 'a', { [bz]: 1 }, null)
    expect(st.resolve.events[0].trapHit).toEqual(['a'])
    expect(st.players.a.energy).toBe(8 - 1 - 3) // paid 1 for the capture, lost 3 to the trap
    expect(st.players.b.energy).toBe(6)
    expect(st.zones[bz].trap).toBe(null)
  })
  it('tie among attackers goes to the player with fewer zones', () => {
    const st = T.create(['a', 'b', 'c'], { rounds: 6 })
    st.zones.forEach((z) => (z.owner = null))
    st.zones[0].owner = 'a'; st.zones[1].owner = 'a'; st.zones[5].owner = 'b'
    st.zones[3].owner = 'c'; // c is far from zone 2? zone 2 adj: 1,3,7
    T.submit(st, 'a', { 2: 2 }, null); T.submit(st, 'c', { 2: 2 }, null); T.submit(st, 'b', {}, null)
    expect(st.zones[2].owner).toBe('c')
    expect(st.resolve.events[0].tie.method).toBe('fewer')
  })
  it('income, rounds and final ranking', () => {
    const st = mk()
    expect(T.income(st, 'a')).toBe(4 + 0)
    for (let r = 1; r <= 6; r++) {
      T.submit(st, 'a', {}, null); T.submit(st, 'b', {}, null)
      if (st.phase === 'reveal') T.nextRound(st)
    }
    expect(st.phase).toBe('over')
    expect(T.ranking(st).length).toBe(2)
  })
})
