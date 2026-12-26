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

  it('keeps a seat for the phone that took it, even after a TV reload', () => {
    const l = link(host)
    l.say({ type: 'hello', pid: 'a', key: 'mine', name: 'a', avatar: '🦊' })
    for (const h of [host, (host.save(), new Host())]) {
      const thief = link(h)
      thief.say({ type: 'hello', pid: 'a', name: 'x', avatar: '🦊' })
      thief.say({ type: 'hello', pid: 'a', key: 'wrong', name: 'x', avatar: '🦊' })
      expect(thief.last('kicked').why).toBe('seat')
      expect(h.table.players.a.name).toBe('a')
      const back = link(h)
      back.say({ type: 'hello', pid: 'a', key: 'mine', name: 'a', avatar: '🦊' })
      expect(back.last('kicked')).toBeUndefined()
    }
  })

  it('will not start a game for the wrong number of players, and goes back to the lobby', () => {
    const a = player(host, 'a'); ['b', 'c', 'd', 'e'].forEach((p) => player(host, p))
    a.say({ type: 'hostGame', game: 'avalon' }); a.say({ type: 'hostRules' })
    expect(host.stage).toBe('rules')
    for (const p of ['d', 'e']) host.dropPlayer(p)
    a.say({ type: 'hostStart' })
    expect([host.stage, host.mg]).toEqual(['lobby', null])
    expect(a.last('error').msg).toMatch(/Wrong number/)
  })

  it('takes a kicked computer player or person out completely', () => {
    const a = player(host, 'a'), b = player(host, 'b')
    b.say({ type: 'voice', on: true, id: 'v1' })
    a.say({ type: 'hostGame', game: 'market' }); a.say({ type: 'hostAddBot' })
    a.say({ type: 'hostKick', pid: 'b' }); a.say({ type: 'hostKick', pid: 'bot-1' })
    expect([Object.keys(host.voice), [...host.bots], [...host.ready], Object.keys(host.table.players)]).toEqual([[], [], [], ['a']])
  })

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
  it('tells a second screen where everyone is walking', () => {
    const a = player(host, 'a'), w = link(host)
    w.say({ type: 'watch' })
    host.world.input('a', { type: 'emote', k: 'heart' })
    vi.advanceTimersByTime(250)
    expect(w.last('world').p.map((q) => q[0])).toEqual(['a'])
    expect(w.last('wfx')).toEqual({ type: 'wfx', kind: 'emote', d: { pid: 'a', k: 'heart' } })
    expect(a.last('world')).toBeUndefined() // a phone is told only while it shows the big screen
    a.say({ type: 'map', on: true })
    vi.advanceTimersByTime(250)
    expect(a.last('world')).toBeDefined()
    w.drop(); a.say({ type: 'map', on: false })
    vi.advanceTimersByTime(250)
    expect(host.mapTimer).toBe(null)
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
  it('keeps computer players playing after the TV page reloads', () => {
    const a = player(host, 'a')
    a.say({ type: 'hostGame', game: 'worksite' }); a.say({ type: 'hostAddBot' }); a.say({ type: 'hostRules' }); a.say({ type: 'hostStart' })
    host.mgClear(); clearInterval(host.botTimer)
    const again = new Host()
    try {
      expect(again.mg.phase).toBe('pick')
      vi.advanceTimersByTime(3000)
      const bot = [...again.bots][0]
      expect([again.mg.p[bot].char, again.mg.p[bot].ready]).toEqual(['brick', true])
    } finally { again.mgClear(); clearInterval(again.botTimer) }
  })
  it('runs a realtime game in frames, sends phones only changes, and pauses when one drops', () => {
    vi.useFakeTimers()
    try {
      const a = player(host, 'a'), b = player(host, 'b')
      a.say({ type: 'hostGame', game: 'worksite' }); a.say({ type: 'hostRules' }); a.say({ type: 'hostStart' })
      a.say({ type: 'mg', a: 'pick', c: 'brick' }); b.say({ type: 'mg', a: 'pick', c: 'pip' })
      a.say({ type: 'mg', a: 'ready' }); b.say({ type: 'mg', a: 'ready' })
      vi.advanceTimersByTime(3200)
      expect(host.mg.phase).toBe('play')
      const before = a.sent.length
      let screen = 0
      const off = host.subscribe(() => screen++)
      a.say({ type: 'mg', a: 'dir', d: 'down', rt: true })
      vi.advanceTimersByTime(2000)
      off()
      expect(screen).toBeGreaterThan(15) // the TV follows every tick
      expect(a.sent.length - before).toBeLessThan(10) // the phone does not
      b.drop()
      expect([host.mg.phase, host.mg.why]).toEqual(['paused', 'away'])
    } finally { host.mgClear(); vi.useRealTimers() }
  })
  it('moves past a waiting screen only when every person in the game is ready', () => {
    const a = player(host, 'a'), b = player(host, 'b'), c = player(host, 'c')
    a.say({ type: 'hostGame', game: 'trivia' })
    a.say({ type: 'hostRules' }); a.say({ type: 'hostStart' })
    expect(a.last('state').pub.skip).toBe(null) // players are still answering
    a.say({ type: 'mg', a: 'next' })
    for (let i = 0; i < 5 && host.mg.phase !== 'reveal'; i++) a.say({ type: 'mg', a: 'next' })
    expect(host.mg.phase).toBe('reveal')
    expect(a.last('state').pub.skip).toEqual({ ids: ['a', 'b', 'c'], on: [] })
    a.say({ type: 'skipWait' }); b.say({ type: 'skipWait' })
    b.say({ type: 'skipWait', on: false })
    expect([host.mg.phase, a.last('state').pub.skip.on]).toEqual(['reveal', ['a']])
    b.say({ type: 'skipWait' })
    c.drop() // someone leaving must not leave the others stuck
    expect(host.mg.phase).not.toBe('reveal')
  })
  it('pops the call invitation on the TV like any other emote', () => {
    const a = player(host, 'a'), w = link(host)
    w.say({ type: 'watch' })
    a.say({ type: 'emote', k: 'call' })
    expect(w.last('wfx')).toEqual({ type: 'wfx', kind: 'emote', d: { pid: 'a', k: 'call' } })
  })
  it('checks or folds a poker player who has been away for thirty seconds', () => {
    const links = {}
    ;['a', 'b', 'c'].forEach((id, seat) => { links[id] = player(host, id); links[id].say({ type: 'sit', seat, buyIn: host.table.settings?.buyIn ?? 1000 }) })
    host.stage = 'game'; host.game = 'poker'
    host.deal()
    vi.advanceTimersByTime(25000) // nobody cuts, so the deck is dealt as it is
    const who = host.table.toAct
    expect(who).toBeTruthy()
    links[who].drop()
    vi.advanceTimersByTime(29000)
    expect(host.table.toAct).toBe(who)
    vi.advanceTimersByTime(2000)
    expect(host.table.toAct).not.toBe(who)
  })
})
