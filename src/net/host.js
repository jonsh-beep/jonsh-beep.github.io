import { RELAY } from './relay'
import { normAvatar } from '../components/art/Avatars'
import Peer from 'peerjs'
import * as P from '../poker/engine'
import * as U from '../undercover/engine'
import * as T from '../territory/engine'
import { MINI } from '../mini/registry'
import { BOTS, territoryPlan } from '../mini/bots'
import { waitKey } from '../mini/waits'
import { WORD_PAIRS } from '../data/undercoverWords'
import { World } from './world'
import { loadStats, countPlay } from './stats'
import { botIdentity } from './botNames'

export const ICE = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, ...RELAY],
}
export const peerIdFor = (room) => 'partyhub-' + room
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('')
const SAVE = 'ph_tv_state'
const USED = 'ph_uc_used'

// built-in names such as "toString" pass "is this a key?" checks; no screen ever sends one except as typed text
const BUILTIN = new Set(Object.getOwnPropertyNames(Object.prototype))
const WRONG_COUNT = '人数不适合这个游戏，请在大厅调整 / Wrong number of players for this game – adjust in the lobby'
const fishy = (m) => Object.entries(m).some(([k, v]) => k !== 'text' && k !== 'word' && typeof v === 'string' && BUILTIN.has(v))

// The TV is the authoritative server. Private data (hole cards) is only ever sent
// down the one DataConnection that belongs to that player.
export class Host {
  constructor() {
    this.world = new World(); this.portals = {}; this.stats = loadStats()
    this.world.ai.host = () => this.hostId
    this.world.on?.((kind, d) => this.sendMap({ type: 'wfx', kind, d }))
    const saved = (() => { try { return JSON.parse(localStorage.getItem(SAVE)) } catch { return null } })()
    this.room = saved?.room || newCode()
    this.table = saved?.table || P.createTable({ sb: 1, bb: 2 })
    while (this.table.seats.length < P.MAX_SEATS) this.table.seats.push(null) // a table saved with fewer chairs
    this.stage = saved?.stage || 'lobby' // lobby | rules | game
    this.hostId = saved?.hostId || null
    this.hostLang = saved?.hostLang || null // the host phone's language; the TV follows it
    setTimeout(() => this.checkHost(), 25000) // restored room: if the saved host never comes back, pass the crown on
    this.order = saved?.order || [] // join order
    this.keys = saved?.keys || {} // pid -> the secret of the phone that holds that seat
    this.game = saved?.game || 'poker' // poker | undercover
    this.uc = saved?.uc || null
    this.ucSettings = saved?.ucSettings || { spies: 1, white: false }
    this.custom = null // one-shot custom word pair
    this.tr = saved?.tr || null
    this.trSettings = saved?.trSettings || { rounds: 7 }
    this.trKey = null
    this.trDeadline = null
    this.mg = saved?.mg || null // state of a plug-in mini game
    this.mgIds = saved?.mgIds || [] // who was dealt into it
    this.skip = { key: null, on: new Set() } // who has pressed ready on the current waiting screen
    this.mgSettings = saved?.mgSettings || {}
    this.votes = saved?.votes || {} // pid -> game the player asked for
    this.mgTimers = {}
    this.mgDue = {} // timer name -> when it fires, saved so a reloaded TV can set it again
    this.awayKey = null; this.awayTimer = null // poker: the absent player we are counting down for
    this.bots = new Set(saved?.bots || [])
    this.world.ai.bots = this.bots; this.bots.forEach((b) => this.world.ensure(b))
    this.botTimer = null
    this.speakKey = null
    this.speakDeadline = null
    this.ready = new Set()
    this.conns = {} // pid -> DataConnection
    this.watchers = new Set() // second screens: they see what the TV sees and can send nothing
    this.voice = {} // pid -> { id, muted }: who is in the voice call and how to reach them
    this.narrators = new Set() // phones that speak the narration themselves
    this.mapPhones = new Set(); this.mapTimer = null // phones showing the big screen; see mapLoop
    this.tvSound = 'ok'; this.tvUpdate = false // reported by the TV page, shown on the host's phone
    this.tvAct = null // set by the TV page: acts on what the host's phone asks of the TV
    this.cutDeadline = null
    this.fx = null // last egg: {n, from, to}
    this.eggN = 0
    this.eggAt = {}
    this.listeners = new Set()
    this.sent = {}; this.savedAt = 0 // for realtime frames
    this.status = 'connecting'
    this.tries = 0
    this.open()
    if (this.mg) this.mgRestore(saved?.mgDue || {}) // a game restored from storage needs its clock again
    this.ucAfter(); this.trAfter() // and so do the speaking and bidding countdowns
    if (this.bots.size) this.startBotLoop() // and restored computer players need to keep playing
  }
  open() {
    const peer = new Peer(peerIdFor(this.room), { config: ICE, debug: 1 })
    this.peer = peer
    peer.on('open', () => { this.status = 'ready'; this.emit() })
    peer.on('connection', (c) => this.onConn(c))
    peer.on('disconnected', () => { try { peer.reconnect() } catch {} })
    peer.on('error', (e) => {
      if (e.type === 'unavailable-id') {
        // stale registration from a page reload: retry shortly, then fall back to a new code
        if (++this.tries > 4) { this.room = newCode(); this.tries = 0 }
        setTimeout(() => { try { peer.destroy() } catch {}; this.open() }, 1500)
      } else { this.status = 'error:' + e.type; this.emit() }
    })
  }
  // second screens draw the walking map too, so while one is looking they are told where everyone is
  sendMap(msg) {
    for (const c of [...this.watchers, ...[...this.mapPhones].map((p) => this.conns[p])]) if (c?.open) c.send(msg)
  }
  mapLoop() {
    if (this.mapTimer) return
    this.mapTimer = setInterval(() => {
      if (!this.watchers.size && !this.mapPhones.size) { clearInterval(this.mapTimer); this.mapTimer = null; return }
      if (this.stage !== 'lobby') return
      this.sendMap({ type: 'world', p: Object.entries(this.world.p).map(([id, q]) => [id, Math.round(q.dx), Math.round(q.dy), q.face, (q.moving ? 1 : 0) | (q.sprint ? 2 : 0) | (q.carry ? 4 : 0), Math.round(q.lift || 0)]) })
    }, 100)
  }
  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn) }
  emit() {
    this.pokerAway()
    this.save()
    this.listeners.forEach((f) => f(this.publicView()))
    Object.entries(this.conns).forEach(([pid, c]) => { if (c.open) c.send({ type: 'state', pub: this.publicView(), me: this.privateView(pid) }) })
    this.watchers.forEach((c) => { if (c.open) c.send({ type: 'state', pub: this.publicView() }) })
  }
  save() {
    if (this.dead) return // a host that has been taken down must not overwrite what comes after it
    try { localStorage.setItem(SAVE, JSON.stringify({ bots: [...this.bots], hostLang: this.hostLang, room: this.room, table: this.table, stage: this.stage, hostId: this.hostId, order: this.order, game: this.game, uc: this.uc, ucSettings: this.ucSettings, tr: this.tr, trSettings: this.trSettings, mg: this.mg, mgDue: this.mgDue, mgIds: this.mgIds, mgSettings: this.mgSettings, votes: this.votes, keys: this.keys })) } catch {}
  }
  // a tick of a realtime game: the screens get every frame, each phone only when something on it changed
  frame() {
    const now = Date.now()
    if (now - this.savedAt > 2000) { this.savedAt = now; this.save() }
    const view = this.publicView()
    this.listeners.forEach((f) => f(view))
    this.watchers.forEach((c) => { if (c.open) c.send({ type: 'state', pub: view }) })
    for (const [pid, c] of Object.entries(this.conns)) {
      if (!c.open) continue
      const me = this.privateView(pid), k = JSON.stringify([me.mg, view.mg?.phase, view.mg?.level])
      if (this.sent[pid] !== k) { this.sent[pid] = k; c.send({ type: 'state', pub: view, me }) }
    }
  }
  presence(pid, on) { const G = MINI[this.game]; if (this.mg && G?.presence) G.presence(this.mg, pid, on) }
  setTvStatus({ sound, update }) {
    if (sound === this.tvSound && update === this.tvUpdate) return
    this.tvSound = sound; this.tvUpdate = update
    this.emit()
  }
  narrate(line) { for (const pid of this.narrators) { const c = this.conns[pid]; if (c?.open) c.send({ type: 'say', ...line }) } }
  resetRoom() {
    localStorage.removeItem(SAVE)
    location.reload()
  }
  onConn(c) {
    let pid = null
    c.on('data', (m) => {
      if (m.type === 'hello') {
        if (typeof m.pid !== 'string' || !m.pid || BUILTIN.has(m.pid) || this.bots.has(m.pid)) { c.close(); return } // not a phone's id
        // player ids are visible to everyone, so taking a seat back also needs that phone's own key
        if (this.keys[m.pid] && this.keys[m.pid] !== m.key) { c.send({ type: 'kicked', why: 'seat' }); setTimeout(() => c.close(), 200); return }
        if (m.key) this.keys[m.pid] = String(m.key)
        pid = m.pid
        const old = this.conns[pid]
        if (old && old !== c) { try { old.close() } catch {} }
        this.conns[pid] = c
        if (!this.order.includes(pid)) this.order.push(pid)
        if (!this.hostId || !this.table.players[this.hostId] && !this.order.includes(this.hostId)) this.hostId = pid
        this.world.ensure(pid)
        P.addPlayer(this.table, { id: pid, name: String(m.name || '玩家').slice(0, 10), avatar: normAvatar(m.avatar) })
        delete this.sent[pid]
        this.presence(pid, true)
        this.emit()
        return
      }
      if (!pid && m.type === 'watch') { this.watchers.add(c); c.send({ type: 'state', pub: this.publicView() }); this.mapLoop(); return }
      if (pid && m.type === 'map') { if (m.on) { this.mapPhones.add(pid); this.mapLoop() } else this.mapPhones.delete(pid); return }
      if (pid && (m.type === 'move' || m.type === 'teleport' || m.type === 'emote' || m.type === 'grab')) { this.world.input(pid, m); return } // overworld input: high-rate, never re-broadcast state
      if (pid && m.type === 'mg' && m.rt) { const G = MINI[this.game]; if (G?.rt && this.mg) G.rt(this.mg, pid, m); return } // realtime game input: never re-broadcast
      if (pid) this.handle(pid, m)
    })
    c.on('close', () => { this.watchers.delete(c); if (pid && this.conns[pid] === c) { delete this.conns[pid]; delete this.voice[pid]; this.presence(pid, false); this.checkSkip(); this.emit(); if (pid === this.hostId) this.scheduleHostCheck(8000) } })
    c.on('error', () => {})
  }
  // ---- computer players: fill empty seats; each game may export bot(st, pid) -> message | null ----
  addBot() {
    const G = MINI[this.game]
    if (!(BOTS[this.game] || this.game === 'territory') || this.stage !== 'lobby' && this.stage !== 'rules') return
    if (Object.keys(this.table.players).length >= (G ? G.max : 8)) return
    let n = 1; while (this.table.players['bot-' + n]) n++
    const id = 'bot-' + n
    const { name, avatar } = botIdentity(Object.values(this.table.players), Math.random, this.hostLang || 'zh')
    this.bots.add(id); this.order.push(id); this.world.ensure(id)
    P.addPlayer(this.table, { id, name, avatar })
    this.ready.add(id)
    this.startBotLoop(); this.emit()
  }
  removeBots() {
    for (const id of this.bots) { delete this.world.p[id]; P.leave(this.table, id); delete this.table.players[id]; this.order = this.order.filter((x) => x !== id); this.ready.delete(id) }
    this.bots.clear(); this.emit()
  }
  botTerritory(pid) {
    const st = this.tr, p = st?.players[pid]
    if (!st || st.phase !== 'plan' || !p || p.locked) return false
    const { bids, trap } = territoryPlan(st, pid)
    return !T.submit(st, pid, bids, trap) || !T.submit(st, pid, bids, null)
  }
  startBotLoop() {
    if (this.botTimer) return
    this.botTimer = setInterval(() => {
      if (!this.bots.size) { clearInterval(this.botTimer); this.botTimer = null; return }
      const G = MINI[this.game]
      if (this.game === 'territory' && this.stage === 'game' && this.tr) {
        let any = false
        for (const id of this.bots) { try { if (this.botTerritory(id)) any = true } catch (e) { console.warn('tr bot', e) } }
        if (any) { this.trAfter(); this.emit() }
        return
      }
      if (this.stage !== 'game' || !BOTS[this.game] || !this.mg) return
      let acted = false
      for (const id of this.bots) {
        let msg = null
        try { msg = BOTS[this.game](this.mg, id) } catch (e) { console.warn('bot', e) }
        if (msg) { try { G.handle(this.mg, id, { type: 'mg', ...msg }, this.mgCtx(id)); acted = true } catch (e) { console.warn('bot act', e) } }
      }
      if (acted) this.emit()
    }, 1300)
  }
  isHost(pid) { return pid === this.hostId }
  // A player logged out: free their slot and pass the crown on if they held it.
  dropPlayer(pid) {
    P.leave(this.table, pid)
    this.order = this.order.filter((x) => x !== pid)
    this.ready.delete(pid)
    delete this.world.p[pid]
    delete this.conns[pid]
    if (this.hostId === pid) this.hostId = this.order.find((p) => this.conns[p] && this.table.players[p]) || null
  }
  // If the host stays disconnected, hand the crown to the next connected player (first joined first).
  scheduleHostCheck(ms) { clearTimeout(this.hostTimer); this.hostTimer = setTimeout(() => this.checkHost(), ms) }
  checkHost() {
    if (this.hostId && this.conns[this.hostId]) return
    const next = this.order.find((p) => p !== this.hostId && this.conns[p] && this.table.players[p])
    if (next) { this.hostId = next; this.emit() } else if (this.hostId) this.scheduleHostCheck(5000)
  }
  handle(pid, m) {
    const t = this.table
    let err = null
    switch (m.type) {
      case 'sit': err = P.sit(t, pid, m.seat, Math.floor(Number(m.buyIn))); break
      case 'rebuy': err = P.rebuy(t, pid, Math.floor(Number(m.amount))); break
      case 'act': err = P.act(t, pid, m.action, m.amount); this.afterChange(); break
      case 'cut': if (t.phase === 'cut') { err = P.cutDeck(t, m.index); this.afterChange() } break
      case 'ready': this.ready.add(pid); break
      case 'voice': if (m.on && typeof m.id === 'string') this.voice[pid] = { id: m.id.slice(0, 64), muted: !!m.muted }; else delete this.voice[pid]; break
      case 'narrate': if (m.on) this.narrators.add(pid); else this.narrators.delete(pid); break
      case 'hostTv': if (this.isHost(pid) && (m.act === 'voiceOn' || m.act === 'reload' && this.stage === 'lobby')) this.tvAct?.(m.act); break
      case 'egg': {
        // throw an egg at whoever we are waiting on (2.5s cooldown per thrower)
        const to = t.toAct
        if (to && to !== pid && Date.now() - (this.eggAt[pid] || 0) > 2500) {
          this.eggAt[pid] = Date.now()
          this.fx = { n: ++this.eggN, from: pid, to }
        }
        break
      }
      case 'leave': P.leave(t, pid); break
      case 'wish': {
        if (m.game === null) delete this.votes[pid]
        else if (['poker', 'undercover', 'territory'].includes(m.game) || MINI[m.game]) this.votes[pid] = m.game
        break
      }
      case 'logout': if (this.stage !== 'game') this.dropPlayer(pid); break
      case 'hostLang': if (this.isHost(pid) && (m.lang === 'zh' || m.lang === 'en')) this.hostLang = m.lang; break
      case 'hostSettings': if (this.isHost(pid) && ['waiting', 'showdown'].includes(t.phase)) { t.sb = Math.max(1, Math.floor(m.sb) || 1); t.bb = Math.max(t.sb, Math.floor(m.bb) || 2) } break
      case 'hostGame': if (this.isHost(pid) && this.stage === 'lobby' && (['poker', 'undercover', 'territory'].includes(m.game) || MINI[m.game])) { this.game = m.game; if (this.bots.size && !BOTS[m.game] && m.game !== 'territory') this.removeBots() } break
      case 'hostUcSettings': if (this.isHost(pid)) this.ucSettings = { spies: Math.max(1, Math.min(3, Math.floor(m.spies) || 1)), white: !!m.white }; break
      case 'hostUcCustom': if (this.isHost(pid)) { const a = String(m.a || '').trim().slice(0, 12), b = String(m.b || '').trim().slice(0, 12); this.custom = a && b && a !== b ? { a, b } : null; if (m.a || m.b) { if (!this.custom) err = 'need two different words' } } break
      case 'hostUcReset': if (this.isHost(pid)) { localStorage.removeItem(USED); this.usedNote = null } break
      case 'hostTrSettings': if (this.isHost(pid)) this.trSettings = { rounds: Math.max(6, Math.min(8, Math.floor(m.rounds) || 7)) }; break
      case 'hostMgSettings': if (this.isHost(pid) && MINI[this.game]) this.mgSettings[this.game] = { ...(this.mgSettings[this.game] || {}), ...m.settings }; break
      case 'skipWait': { const s = this.skipState(); if (s?.ids.includes(pid)) { if (m.on === false) this.skip.on.delete(pid); else this.skip.on.add(pid); this.checkSkip(pid) } break }
      case 'mg': { const G = MINI[this.game]; if (G && this.mg && !fishy(m)) { try { err = G.handle(this.mg, pid, m, this.mgCtx(pid)) || null } catch (e) { console.warn('mg', this.game, e); err = 'invalid' } } break }
      case 'hostMgAgain': if (this.isHost(pid) && this.mg?.phase === 'over') {
        if (!this.canStart()) { this.stage = 'lobby'; this.mgClear(); err = WRONG_COUNT; break } // someone joined or left since
        this.mgStart(); if (this.stage === 'game') this.countRound()
      } break
      case 'tLock': if (this.tr) err = T.submit(this.tr, pid, m.bids, m.trap); break
      case 'hostTrNext': if (this.isHost(pid) && this.tr) { if (this.tr.phase === 'plan') T.resolve(this.tr); else if (this.tr.phase === 'reveal') T.nextRound(this.tr) } break
      case 'hostTrAgain': if (this.isHost(pid) && this.tr?.phase === 'over') { this.trStart(); this.countRound() } break
      case 'ucSeen': if (this.uc) U.seen(this.uc, pid); break
      case 'ucDone': if (this.uc && (U.speaker(this.uc) === pid || this.isHost(pid))) U.doneSpeaking(this.uc); break
      case 'ucVote': if (this.uc) err = U.vote(this.uc, pid, m.target); break
      case 'ucGuess': if (this.uc) err = U.guess(this.uc, pid, m.text); break
      case 'hostUcNext': if (this.isHost(pid) && this.uc) { const u = this.uc; if (u.phase === 'reveal') U.forceStart(u); else if (u.phase === 'speak') U.doneSpeaking(u); else if (u.phase === 'vote') U.forceTally(u); else if (u.phase === 'guess') U.skipGuess(u); else if (u.phase === 'result') U.nextRound(u) } break
      case 'hostUcAgain': if (this.isHost(pid) && this.uc?.phase === 'over') { this.ucStart(); if (this.stage === 'game') this.countRound() } break
      case 'hostRules': if (this.isHost(pid) && this.canStart()) { this.stage = 'rules'; this.ready = new Set([pid, ...this.bots]) } break
      case 'hostAddBot': if (this.isHost(pid)) this.addBot(); break
      case 'hostFillBots': if (this.isHost(pid)) { const G = MINI[this.game] || { min: 2 }; while ((BOTS[this.game] || this.game === 'territory') && (Object.keys(this.table.players).length < G.min || G.counts && !G.counts.includes(Object.keys(this.table.players).length))) { const n = Object.keys(this.table.players).length; this.addBot(); if (Object.keys(this.table.players).length === n) break } } break
      case 'hostRemoveBots': if (this.isHost(pid)) this.removeBots(); break
      case 'hostStart': if (this.isHost(pid) && this.stage === 'rules') {
        if (MINI[this.game] && !this.canStart()) { this.stage = 'lobby'; err = WRONG_COUNT; break }
        this.stage = 'game'; for (const k in this.votes) if (this.votes[k] === this.game) delete this.votes[k]; if (this.game === 'undercover') this.ucStart(); else if (this.game === 'territory') this.trStart(); else if (MINI[this.game]) this.mgStart(); else this.deal(); if (this.stage === 'game') this.countRound() } break
      case 'hostNext': if (this.isHost(pid) && this.stage === 'game') this.deal(); break
      case 'hostDealNow': if (this.isHost(pid) && t.phase === 'cut') { P.dealHole(t); this.afterChange() } break
      case 'hostLobby': if (this.isHost(pid)) { this.stage = 'lobby'; this.uc = null; this.tr = null; this.mgClear(); if (!['waiting', 'showdown'].includes(t.phase)) this.abortHand() } break
      case 'hostTransfer': if (this.isHost(pid) && m.pid !== pid && this.conns[m.pid] && !this.bots.has(m.pid) && t.players[m.pid]) { this.hostId = m.pid; this.emit() } break
      case 'hostKick': if (this.isHost(pid) && m.pid !== pid) {
        const c = this.conns[m.pid], bot = this.bots.delete(m.pid)
        P.leave(t, m.pid); if (bot) delete t.players[m.pid]
        // nothing of them stays behind: seat, voice line, walking character, ready tick
        this.order = this.order.filter((x) => x !== m.pid); this.ready.delete(m.pid); this.narrators.delete(m.pid)
        delete this.voice[m.pid]; delete this.world.p[m.pid]; delete this.votes[m.pid]
        if (c) { c.send({ type: 'kicked' }); setTimeout(() => c.close(), 200); delete this.conns[m.pid] }
        this.presence(m.pid, false); this.checkSkip()
      } break
    }
    if (err) this.conns[pid]?.send({ type: 'error', msg: err })
    this.ucAfter()
    this.trAfter()
    this.emit()
  }
  mgCtx(pid = null) {
    return { pid, isHost: pid === this.hostId, now: Date.now(), online: (id) => !!this.conns[id] || this.bots.has(id), bot: (id) => this.bots.has(id), timer: (name, ms) => this.mgTimer(name, ms) }
  }
  mgTimer(name, ms) {
    clearTimeout(this.mgTimers[name]); delete this.mgDue[name]
    if (ms == null) return
    this.mgDue[name] = Date.now() + ms
    this.mgTimers[name] = setTimeout(() => {
      delete this.mgDue[name]
      const G = MINI[this.game]
      if (!G || !this.mg) return
      if (G.onTimer?.(this.mg, name, this.mgCtx()) === 'frame') this.frame()
      else this.emit()
    }, ms)
  }
  // Realtime games know how to restart themselves. The rest get their countdown back, with at least
  // ten seconds on it so that phones have time to reconnect.
  mgRestore(due) {
    const G = MINI[this.game]
    if (G?.resume) return G.resume(this.mg, this.mgCtx())
    for (const [name, at] of Object.entries(due)) {
      const ms = Math.max(10000, at - Date.now())
      if (this.mg.deadline) this.mg.deadline = Date.now() + ms
      this.mgTimer(name, ms)
    }
  }
  // poker has no turn clock, so a player who has dropped off must not freeze the hand:
  // after 30 seconds away they check if that is free, and fold if it is not
  pokerAway() {
    const t = this.table, who = t.toAct
    const away = this.stage === 'game' && this.game === 'poker' && who && !this.bots.has(who) && !this.conns[who] && ['preflop', 'flop', 'turn', 'river'].includes(t.phase)
    const key = away ? who : null
    if (key === this.awayKey) return
    clearTimeout(this.awayTimer); this.awayKey = key
    if (!away) return
    this.awayTimer = setTimeout(() => {
      this.awayKey = null
      if (this.table.toAct !== who || this.conns[who]) return
      P.act(this.table, who, P.legal(this.table, who)?.canCheck ? 'check' : 'fold')
      this.emit()
    }, 30000)
  }
  // ---- waiting screens: once every person in the game is ready, move on without waiting for the clock ----
  skipState() {
    const key = this.stage === 'game' ? waitKey(this.game, this.mg) : null
    if (!key) return null
    if (this.skip.key !== key) this.skip = { key, on: new Set() }
    const ids = this.mgIds.filter((p) => this.conns[p] && this.table.players[p] && !this.bots.has(p))
    return ids.length ? { ids, on: ids.filter((p) => this.skip.on.has(p)) } : null
  }
  checkSkip(last) {
    const s = this.skipState()
    if (!s || s.on.length < s.ids.length) return
    const pid = last || s.ids[0]
    MINI[this.game].handle(this.mg, pid, { type: 'mg', a: 'next' }, { ...this.mgCtx(pid), isHost: true })
  }
  mgClear() { Object.values(this.mgTimers).forEach(clearTimeout); this.mgTimers = {}; this.mgDue = {}; this.mg = null }
  countRound() { this.stats = countPlay(this.stats, this.game, this.order.filter((id) => this.table.players[id] && !this.bots.has(id)).length) }
  mgStart() {
    const G = MINI[this.game]
    this.mgClear()
    const ids = this.order.filter((id) => this.table.players[id])
    let st
    try { st = G.create(ids, { ...G.defaults, ...(this.mgSettings[this.game] || {}) }, this.mgCtx()) } catch (e) { console.warn('start', this.game, e); st = { error: WRONG_COUNT } }
    if (st.error) { this.stage = 'lobby'; this.conns[this.hostId]?.send({ type: 'error', msg: st.error }); return }
    this.mg = st
    this.mgIds = ids
  }
  canStart() {
    const MG = MINI[this.game]
    if (MG) { const n = Object.keys(this.table.players).length; return MG.counts ? MG.counts.includes(n) : n >= MG.min && n <= MG.max }
    if (this.game === 'territory') { const n = Object.keys(this.table.players).length; return n >= 2 && n <= 8 }
    if (this.game === 'undercover') {
      const n = Object.keys(this.table.players).length
      return n >= 3 && this.ucSettings.spies + (this.ucSettings.white ? 1 : 0) <= U.maxBad(n)
    }
    return P.canStart(this.table)
  }
  pickPair() {
    let used = []
    try { used = JSON.parse(localStorage.getItem(USED)) || [] } catch {}
    let a, b, id = null
    this.usedNote = null
    if (this.custom) { ;({ a, b } = this.custom); this.custom = null; return { pair: [a, b], id } } else {
      let pool = WORD_PAIRS.filter((p) => !used.includes(p.id))
      if (!pool.length) { used = []; pool = WORD_PAIRS; this.usedNote = 'reset' }
      const pick = pool[Math.floor(Math.random() * pool.length)]
      ;({ a, b, id } = pick)
      used.push(id)
      try { localStorage.setItem(USED, JSON.stringify(used)) } catch {}
    }
    return { pair: Math.random() < 0.5 ? [a, b] : [b, a], id } // random swap of civilian / undercover word
  }
  ucStart() {
    const ids = this.order.filter((id) => this.table.players[id])
    const { pair, id } = this.pickPair()
    const st = U.create(ids, this.ucSettings, pair, id)
    if (st.error) { this.stage = 'lobby'; this.conns[this.hostId]?.send({ type: 'error', msg: st.error }); return }
    this.uc = st
    this.speakKey = null
  }
  ucAfter() {
    // per-speaker countdown; auto-advance when time runs out
    const u = this.uc
    if (!u || u.phase !== 'speak') { clearTimeout(this.speakTimer); this.speakKey = null; this.speakDeadline = null; return }
    const key = u.round + '-' + u.turn
    if (key === this.speakKey) return
    this.speakKey = key
    this.speakDeadline = Date.now() + U.SPEAK_SECONDS * 1000
    clearTimeout(this.speakTimer)
    this.speakTimer = setTimeout(() => {
      if (this.uc && this.uc.phase === 'speak' && this.speakKey === key) { U.doneSpeaking(this.uc); this.ucAfter(); this.emit() }
    }, U.SPEAK_SECONDS * 1000)
  }
  trStart() {
    const ids = this.order.filter((id) => this.table.players[id]).slice(0, 8)
    this.tr = T.create(ids, this.trSettings)
    this.trKey = null
  }
  trAfter() {
    const s = this.tr
    if (!s) { clearTimeout(this.trTimer); this.trKey = null; this.trDeadline = null; return }
    const key = s.phase + '-' + s.round
    if (key === this.trKey) return
    this.trKey = key
    clearTimeout(this.trTimer)
    if (s.phase === 'plan') {
      this.trDeadline = Date.now() + T.PLAN_SECONDS * 1000
      this.trTimer = setTimeout(() => { if (this.tr && this.tr.phase === 'plan' && this.trKey === key) { T.resolve(this.tr); this.trAfter(); this.emit() } }, T.PLAN_SECONDS * 1000)
    } else {
      this.trDeadline = null
      if (s.phase === 'reveal') {
        const ms = Math.min(32000, (s.resolve.events.length + 1) * T.REVEAL_STEP_MS + 3500)
        this.trTimer = setTimeout(() => { if (this.tr && this.tr.phase === 'reveal' && this.trKey === key) { T.nextRound(this.tr); this.trAfter(); this.emit() } }, ms)
      }
    }
  }
  trPublic() {
    const s = this.tr
    if (!s) return null
    const over = s.phase === 'over'
    return {
      phase: s.phase, round: s.round, rounds: s.rounds, order: s.order, owners: s.zones.map((z) => z.owner),
      locked: s.order.filter((id) => s.players[id].locked), deadline: this.trDeadline, resolve: s.resolve, winner: s.winner,
      ranking: T.ranking(s).map((r) => ({ pid: r.pid, zones: r.zones, score: r.score, energy: over ? r.energy : null })),
    }
  }
  ucPublic() {
    const u = this.uc
    if (!u) return null
    const over = u.phase === 'over'
    const showVotes = u.phase === 'result' || over
    return {
      phase: u.phase, round: u.round, seen: u.seen, order: u.order, turn: u.turn, speaker: U.speaker(u),
      speakDeadline: this.speakDeadline, voted: Object.keys(u.votes), candidates: u.candidates, note: u.note, elim: u.elim,
      winner: u.winner, guess: u.guess, lastVotes: showVotes ? u.lastVotes : null,
      pair: over ? u.pair : null, spyCount: u.players.filter((p) => p.role === 'spy').length, hasWhite: u.players.some((p) => p.role === 'white'),
      players: u.players.map((p) => ({ id: p.id, alive: p.alive, role: !p.alive || over ? p.role : null, word: over ? p.word : null })),
    }
  }
  deal() {
    const t = this.table
    if (!['waiting', 'showdown'].includes(t.phase)) return
    if (P.startHand(t) === null) this.armCut()
  }
  armCut() {
    // phase 'cut': any player can cut; if nobody does within 20s the deck is dealt as shuffled.
    clearTimeout(this.cutTimer)
    this.cutDeadline = Date.now() + 20000
    this.cutTimer = setTimeout(() => { if (this.table.phase === 'cut') { P.dealHole(this.table); this.emit() } }, 20000)
  }
  afterChange() {}
  abortHand() {
    // return committed chips and go back to waiting
    const t = this.table
    Object.values(t.players).forEach((p) => { p.stack += p.total; p.total = 0; p.bet = 0; p.hole = [] })
    t.phase = 'waiting'; t.toAct = null; t.board = []
  }
  setPortals(map) { const a = JSON.stringify(map); if (a !== JSON.stringify(this.portals)) { this.portals = map; this.emit() } }
  publicView() {
    const t = this.table
    const rev = t.results?.revealed || {}
    const players = Object.values(t.players).filter((p) => !p.left).map((p) => ({
      id: p.id, name: p.name, avatar: p.avatar, seat: p.seat, stack: p.stack, buyIn: p.buyIn, bet: p.bet, total: p.total,
      folded: p.folded, allIn: p.allIn, inHand: p.inHand, lastAction: p.lastAction,
      connected: !!this.conns[p.id] || this.bots.has(p.id), bot: this.bots.has(p.id), hasCards: p.hole.length > 0, hole: rev[p.id]?.hole || null,
    }))
    return {
      tvSound: this.tvSound, tvUpdate: this.tvUpdate, voice: { ...this.voice }, skip: this.skipState(),
      room: this.room, status: this.status, stage: this.stage, hostId: this.hostId, hostLang: this.hostLang, portals: this.portals,
      ready: [...this.ready], stats: this.stats, players, seats: t.seats, sb: t.sb, bb: t.bb, phase: t.phase,
      dealer: t.dealer, sbId: t.sbId, bbId: t.bbId, board: t.board, pot: P.potTotal(t), currentBet: t.currentBet,
      toAct: t.toAct, handNo: t.handNo, results: t.results, cutDeadline: this.cutDeadline,
      canStart: this.canStart(), botSupport: BOTS[this.game] || this.game === 'territory' ? 'full' : 'humanOnly', botCount: this.bots.size, fx: this.fx,
      game: this.game, votes: this.votes, ucSettings: this.ucSettings, uc: this.ucPublic(), tr: this.trPublic(), trSettings: this.trSettings,
      mg: this.mg && MINI[this.game] ? MINI[this.game].pub(this.mg) : null,
      mgSettings: MINI[this.game] ? { ...MINI[this.game].defaults, ...(this.mgSettings[this.game] || {}) } : null,
      ucUsed: (() => { try { return (JSON.parse(localStorage.getItem(USED)) || []).length } catch { return 0 } })(), ucTotal: WORD_PAIRS.length,
      ucNote: this.usedNote || null, ucCustom: !!this.custom,
    }
  }
  privateView(pid) {
    const t = this.table
    const p = t.players[pid]
    return {
      pid, isHost: this.isHost(pid), hole: p?.hole || [], legal: P.legal(t, pid), canRebuy: P.canRebuy(t, pid),
      seated: p ? p.seat !== null : false,
      mg: this.mg && MINI[this.game] ? MINI[this.game].priv(this.mg, pid) : null,
      tr: (() => {
        const s = this.tr, q = s?.players[pid]
        return q ? { energy: q.energy, locked: q.locked, bids: q.bids, trap: q.trap, trapZones: s.zones.filter((z) => z.trap === pid).map((z) => z.id), legal: T.legalZones(s, pid), income: T.income(s, pid) } : null
      })(),
      uc: (() => {
        const q = this.uc?.players.find((x) => x.id === pid)
        return q ? { word: q.word, white: q.role === 'white', alive: q.alive, role: this.uc.phase === 'over' ? q.role : null } : null
      })(),
    }
  }
  destroy() { this.dead = true; clearTimeout(this.cutTimer); clearTimeout(this.awayTimer); clearInterval(this.mapTimer); try { this.peer.destroy() } catch {} }
}
