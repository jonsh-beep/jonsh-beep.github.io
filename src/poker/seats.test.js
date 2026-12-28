import { describe, expect, it, vi } from 'vitest'
import { MAX_SEATS, createTable, addPlayer, sit, startHand, cutDeck, act } from './engine'

vi.mock('peerjs', () => ({ default: class { on() {} destroy() {} reconnect() {} } }))

const ids = Array.from({ length: 10 }, (_, i) => 'p' + i)
const full = (stack = () => 100) => {
  const t = createTable({ sb: 1, bb: 2 })
  ids.forEach((id, i) => { addPlayer(t, { id, name: id, avatar: '🙂' }); expect(sit(t, id, i, stack(i))).toBe(null) })
  return t
}

describe('ten-seat table', () => {
  it('seats ten and no more', () => {
    expect(MAX_SEATS).toBe(10)
    const t = full()
    addPlayer(t, { id: 'x', name: 'x', avatar: '🙂' })
    expect(sit(t, 'x', 10, 100)).toBe('seat taken')
  })
  it('deals twenty different cards and keeps every chip', () => {
    const t = full((i) => 100 + i * 10)
    const total = ids.reduce((s, id) => s + t.players[id].stack, 0)
    expect(startHand(t)).toBe(null)
    cutDeck(t, 20)
    expect(new Set(ids.flatMap((id) => t.players[id].hole)).size).toBe(20)
    let guard = 0
    while (t.toAct && guard++ < 40) act(t, t.toAct, 'allin') || null
    while (t.toAct && guard++ < 80) act(t, t.toAct, 'call')
    expect(t.phase).toBe('showdown')
    expect(t.board.length).toBe(5)
    expect(ids.reduce((s, id) => s + t.players[id].stack, 0)).toBe(total)
  })
  it('the button goes round all ten seats', () => {
    const t = full()
    const seen = []
    for (let h = 0; h < 11; h++) {
      expect(startHand(t)).toBe(null)
      seen.push(t.dealer)
      cutDeck(t, 20)
      while (t.toAct) act(t, t.toAct, 'fold')
    }
    expect(seen).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0])
  })
  it('a table saved with nine seats gains the tenth when the TV reloads', async () => {
    const store = new Map()
    globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) }
    vi.useFakeTimers()
    const { Host } = await import('../net/host')
    const a = new Host()
    a.table.seats = a.table.seats.slice(0, 9)
    a.save()
    const b = new Host()
    expect(b.table.seats).toEqual(Array(10).fill(null))
    vi.useRealTimers(); delete globalThis.localStorage
  })
})
