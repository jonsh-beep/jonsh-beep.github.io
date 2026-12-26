import Peer from 'peerjs'
import { ICE, peerIdFor } from './host'
import { MirrorWorld } from './world'

// `&as=2` in the URL gives a separate identity, so two phones can be tested in one browser
const KEY = 'ph_player' + (new URLSearchParams(location.hash.split('?')[1] || '').get('as') || '')
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2))
// `key` never leaves this phone except to the TV: it proves a later "hello" comes from the same phone
export function loadProfile() {
  try {
    const p = JSON.parse(localStorage.getItem(KEY))
    if (p?.pid) {
      if (!p.key) { p.key = newId(); localStorage.setItem(KEY, JSON.stringify(p)) }
      return p
    }
  } catch {}
  return null
}
export function saveProfile(name, avatar) {
  const old = loadProfile()
  const p = { pid: old?.pid || newId(), key: old?.key || newId(), name, avatar }
  localStorage.setItem(KEY, JSON.stringify(p))
  return p
}

export function clearProfile() { localStorage.removeItem(KEY) }

// Phone side. Reconnects automatically when iOS suspends the page or the link drops.
export class Client {
  constructor(room, profile, onUpdate, onSay) {
    this.room = room; this.profile = profile; this.onUpdate = onUpdate; this.onSay = onSay
    this.narrate = false
    this.world = new MirrorWorld(); this.map = false // the walking map, for a second screen
    this.data = { conn: 'connecting', pub: null, me: null, error: null }
    this.stopped = false
    this.retry = 0
    this.vis = () => { if (document.visibilityState === 'visible') this.ensure() }
    document.addEventListener('visibilitychange', this.vis)
    window.addEventListener('online', this.vis)
    window.addEventListener('pageshow', this.vis)
    this.timer = setInterval(() => this.ensure(), 4000)
    this.connect()
  }
  set(patch) { this.data = { ...this.data, ...patch }; this.onUpdate(this.data) }
  ensure() {
    if (this.stopped) return
    if (!this.conn || !this.conn.open) this.connect()
  }
  connect() {
    if (this.stopped || this.connecting) return
    this.connecting = true
    this.set({ conn: 'connecting' })
    const old = this.peer
    this.peer = null // so whatever the old one still reports is ignored
    try { old?.destroy() } catch {}
    const peer = new Peer({ config: ICE, debug: 1 })
    this.peer = peer
    let done = false
    const fail = (e) => {
      // one failure per attempt: destroying a peer reports again, and a dead attempt's timers still fire
      if (done || this.peer !== peer) return
      done = true
      this.connecting = false
      this.set({ conn: 'offline', why: e?.type === 'peer-unavailable' ? 'room' : 'network', tries: this.retry + 1 })
      try { peer.destroy() } catch {}
      if (!this.stopped) setTimeout(() => this.ensure(), Math.min(1000 * ++this.retry, 5000))
    }
    peer.on('error', (e) => { if (!this.conn?.open) fail(e) }) // a failed voice call must not drop the room
    peer.on('call', (call) => (this.onCall ? this.onCall(call) : call.close()))
    peer.on('disconnected', () => { if (!this.conn?.open) fail() })
    peer.on('open', () => {
      const conn = peer.connect(peerIdFor(this.room), { reliable: true })
      this.conn = conn
      const guard = setTimeout(() => { if (!conn.open) fail() }, 8000)
      conn.on('open', () => {
        clearTimeout(guard)
        this.connecting = false
        this.retry = 0
        conn.send(this.profile ? { type: 'hello', ...this.profile } : { type: 'watch' }) // no profile: a second screen
        if (this.narrate) conn.send({ type: 'narrate', on: true })
        if (this.map) conn.send({ type: 'map', on: true })
        this.set({ conn: 'online', error: null, tries: 0 })
        this.onOpen?.()
      })
      conn.on('data', (m) => {
        if (m.type === 'state') this.set({ pub: m.pub, me: m.me })
        else if (m.type === 'say') this.onSay?.(m)
        else if (m.type === 'world') this.world.set(m.p)
        else if (m.type === 'wfx') this.world.fire(m.kind, m.d)
        else if (m.type === 'error') { this.set({ error: m.msg }); setTimeout(() => this.set({ error: null }), 2500) }
        else if (m.type === 'kicked') { this.stopped = true; this.set({ conn: 'kicked', why: m.why }) }
      })
      conn.on('close', fail)
      conn.on('error', fail)
    })
  }
  send(m) { if (this.conn?.open) this.conn.send(m) }
  setMap(on) { this.map = on; this.send({ type: 'map', on }) }
  setNarrate(on) { this.narrate = on; this.send({ type: 'narrate', on }) }
  updateProfile(p) { this.profile = p; this.send({ type: 'hello', ...p }) }
  logout() { this.send({ type: 'logout' }); this.stopped = true }
  destroy() {
    this.stopped = true
    clearInterval(this.timer)
    document.removeEventListener('visibilitychange', this.vis)
    window.removeEventListener('online', this.vis)
    window.removeEventListener('pageshow', this.vis)
    try { this.peer?.destroy() } catch {}
  }
}
