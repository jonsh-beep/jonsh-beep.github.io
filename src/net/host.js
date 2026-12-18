import Peer from 'peerjs'
import * as P from '../poker/engine'

export const ICE = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }],
}
export const peerIdFor = (room) => 'partyhub-' + room
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('')
const SAVE = 'ph_tv_state'

// The TV is the authoritative server. Private data (hole cards) is only ever sent
// down the one DataConnection that belongs to that player.
export class Host {
  constructor() {
    const saved = (() => { try { return JSON.parse(localStorage.getItem(SAVE)) } catch { return null } })()
    this.room = saved?.room || newCode()
    this.table = saved?.table || P.createTable({ sb: 1, bb: 2 })
    this.stage = saved?.stage || 'lobby' // lobby | rules | game
    this.hostId = saved?.hostId || null
    this.order = saved?.order || [] // join order
    this.ready = new Set()
    this.conns = {} // pid -> DataConnection
    this.cutDeadline = null
    this.fx = null // last egg: {n, from, to}
    this.eggN = 0
    this.eggAt = {}
    this.listeners = new Set()
    this.status = 'connecting'
    this.tries = 0
    this.open()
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
  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn) }
  emit() {
    this.save()
    this.listeners.forEach((f) => f(this.publicView()))
    Object.entries(this.conns).forEach(([pid, c]) => { if (c.open) c.send({ type: 'state', pub: this.publicView(), me: this.privateView(pid) }) })
  }
  save() {
    try { localStorage.setItem(SAVE, JSON.stringify({ room: this.room, table: this.table, stage: this.stage, hostId: this.hostId, order: this.order })) } catch {}
  }
  resetRoom() {
    localStorage.removeItem(SAVE)
    location.reload()
  }
  onConn(c) {
    let pid = null
    c.on('data', (m) => {
      if (m.type === 'hello') {
        pid = m.pid
        const old = this.conns[pid]
        if (old && old !== c) { try { old.close() } catch {} }
        this.conns[pid] = c
        if (!this.order.includes(pid)) this.order.push(pid)
        if (!this.hostId || !this.table.players[this.hostId] && !this.order.includes(this.hostId)) this.hostId = pid
        P.addPlayer(this.table, { id: pid, name: String(m.name || '玩家').slice(0, 10), avatar: m.avatar || '🙂' })
        this.emit()
        return
      }
      if (pid) this.handle(pid, m)
    })
    c.on('close', () => { if (pid && this.conns[pid] === c) { delete this.conns[pid]; this.emit() } })
    c.on('error', () => {})
  }
  isHost(pid) { return pid === this.hostId }
  handle(pid, m) {
    const t = this.table
    let err = null
    switch (m.type) {
      case 'sit': err = P.sit(t, pid, m.seat, Math.floor(Number(m.buyIn))); break
      case 'rebuy': err = P.rebuy(t, pid, Math.floor(Number(m.amount))); break
      case 'act': err = P.act(t, pid, m.action, m.amount); this.afterChange(); break
      case 'cut': if (t.phase === 'cut') { err = P.cutDeck(t, m.index); this.afterChange() } break
      case 'ready': this.ready.add(pid); break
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
      case 'hostSettings': if (this.isHost(pid) && t.phase === 'waiting') { t.sb = Math.max(1, Math.floor(m.sb) || 1); t.bb = Math.max(t.sb, Math.floor(m.bb) || 2) } break
      case 'hostRules': if (this.isHost(pid) && P.canStart(t)) { this.stage = 'rules'; this.ready = new Set([pid]) } break
      case 'hostStart': if (this.isHost(pid) && this.stage === 'rules') { this.stage = 'game'; this.deal() } break
      case 'hostNext': if (this.isHost(pid) && this.stage === 'game') this.deal(); break
      case 'hostDealNow': if (this.isHost(pid) && t.phase === 'cut') { P.dealHole(t); this.afterChange() } break
      case 'hostLobby': if (this.isHost(pid)) { this.stage = 'lobby'; if (!['waiting', 'showdown'].includes(t.phase)) this.abortHand() } break
      case 'hostKick': if (this.isHost(pid) && m.pid !== pid) { const c = this.conns[m.pid]; P.leave(t, m.pid); this.order = this.order.filter((x) => x !== m.pid); if (c) { c.send({ type: 'kicked' }); setTimeout(() => c.close(), 200); delete this.conns[m.pid] } } break
    }
    if (err) this.conns[pid]?.send({ type: 'error', msg: err })
    this.emit()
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
  publicView() {
    const t = this.table
    const rev = t.results?.revealed || {}
    const players = Object.values(t.players).map((p) => ({
      id: p.id, name: p.name, avatar: p.avatar, seat: p.seat, stack: p.stack, buyIn: p.buyIn, bet: p.bet, total: p.total,
      folded: p.folded, allIn: p.allIn, inHand: p.inHand, lastAction: p.lastAction,
      connected: !!this.conns[p.id], hasCards: p.hole.length > 0, hole: rev[p.id]?.hole || null,
    }))
    return {
      room: this.room, status: this.status, stage: this.stage, hostId: this.hostId,
      ready: [...this.ready], players, seats: t.seats, sb: t.sb, bb: t.bb, phase: t.phase,
      dealer: t.dealer, sbId: t.sbId, bbId: t.bbId, board: t.board, pot: P.potTotal(t), currentBet: t.currentBet,
      toAct: t.toAct, handNo: t.handNo, results: t.results, cutDeadline: this.cutDeadline,
      canStart: P.canStart(t), fx: this.fx,
    }
  }
  privateView(pid) {
    const t = this.table
    const p = t.players[pid]
    return {
      pid, isHost: this.isHost(pid), hole: p?.hole || [], legal: P.legal(t, pid), canRebuy: P.canRebuy(t, pid),
      seated: p ? p.seat !== null : false,
    }
  }
  destroy() { clearTimeout(this.cutTimer); try { this.peer.destroy() } catch {} }
}
