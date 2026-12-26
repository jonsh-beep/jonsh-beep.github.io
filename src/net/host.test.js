import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('peerjs', () => ({ default: class { on() {} destroy() {} reconnect() {} } }))
const { Host } = await import('./host')

// a link as the TV sees it: what it sent, and a way to deliver a message to the TV
const link = (host) => {
  const sent = [], on = {}
  const c = { open: true, send: (m) => sent.push(m), close() {}, on: (k, f) => { on[k] = f } }
  host.onConn(c)
  return { sent, say: (m) => on.data(m), drop: () => on.close(), last: (type) => [...sent].reverse().find((m) => m.type === type) }
}
const player = (host, pid) => { const l = link(host); l.say({ type: 'hello', pid, name: pid, avatar: '🦊' }); return l }

describe('host', () => {
  let host
  beforeEach(() => {
    const store = new Map()
    globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) }
    vi.useFakeTimers()
    host = new Host()
  })
  afterEach(() => { vi.useRealTimers(); delete globalThis.localStorage })

  it('shows a second screen the room without making it a player', () => {
    const a = player(host, 'a'), w = link(host)
    w.say({ type: 'watch' })
    expect(w.last('state').pub.players.map((p) => p.id)).toEqual(['a'])
    expect(w.last('state').me).toBeUndefined()
    w.say({ type: 'hostGame', game: 'market' }) // a watcher can change nothing
    expect(host.game).toBe('poker')
    a.say({ type: 'hostGame', game: 'market' })
    expect(w.last('state').pub.game).toBe('market')
    w.drop()
    expect(host.watchers.size).toBe(0)
  })
  it('sends narration only to phones that asked', () => {
    const a = player(host, 'a'), b = player(host, 'b')
    b.say({ type: 'narrate', on: true })
    host.narrate({ text: '开始', lang: 'zh', priority: 2 })
    expect(b.last('say')).toEqual({ type: 'say', text: '开始', lang: 'zh', priority: 2 })
    expect(a.last('say')).toBeUndefined()
  })
  it('lets only the host phone act on the TV, and reload only from the lobby', () => {
    const a = player(host, 'a'), b = player(host, 'b')
    const act = vi.fn(); host.tvAct = act
    b.say({ type: 'hostTv', act: 'voiceOn' })
    a.say({ type: 'hostTv', act: 'voiceOn' })
    host.stage = 'game'
    a.say({ type: 'hostTv', act: 'reload' })
    expect(act.mock.calls).toEqual([['voiceOn']])
    host.setTvStatus({ sound: 'blocked', update: true })
    expect(a.last('state').pub).toMatchObject({ tvSound: 'blocked', tvUpdate: true })
  })
  it('keeps the list of who is in the voice call', () => {
    const a = player(host, 'a'), b = player(host, 'b')
    a.say({ type: 'voice', on: true, id: 'peer-a', muted: false })
    expect(b.last('state').pub.voice).toEqual({ a: { id: 'peer-a', muted: false } })
    a.drop()
    expect(b.last('state').pub.voice).toEqual({})
  })
})
