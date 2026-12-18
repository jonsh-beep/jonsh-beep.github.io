// 领地争夺战: secret-bid territory game (pure logic, runs on the TV host)
import { ZONES, START_ORDER, zonePoints } from './map'
import { shuffle } from '../poker/engine'

export const PLAN_SECONDS = 75
export const TRAP_COST = 2
export const TRAP_PENALTY = 3
export const START_ENERGY = 8
export const REVEAL_STEP_MS = 2400

export function create(ids, { rounds = 7 } = {}) {
  const order = shuffle(ids)
  const zones = ZONES.map((z) => ({ id: z.id, owner: null, trap: null }))
  const players = {}
  order.forEach((id, i) => {
    zones[START_ORDER[i]].owner = id
    players[id] = { energy: START_ENERGY, locked: false, bids: {}, trap: null }
  })
  return { phase: 'plan', round: 1, rounds: Math.max(6, Math.min(8, rounds)), order, zones, players, resolve: null, winner: null }
}

export const ownedBy = (st, pid) => st.zones.filter((z) => z.owner === pid)
export const income = (st, pid) => {
  const mine = ownedBy(st, pid)
  return 4 + Math.floor(mine.length / 2) + 2 * mine.filter((z) => ZONES[z.id].bonus === 'energy').length
}
export const scoreOf = (st, pid) => ownedBy(st, pid).reduce((s, z) => s + zonePoints(z.id), 0)

// zones this player may bid on: own zones (defence) or any zone next to their territory
export function legalZones(st, pid) {
  const mine = new Set(ownedBy(st, pid).map((z) => z.id))
  return st.zones.filter((z) => mine.has(z.id) || ZONES[z.id].adj.some((a) => mine.has(a))).map((z) => z.id)
}

export function submit(st, pid, bids, trap) {
  const p = st.players[pid]
  if (st.phase !== 'plan' || !p) return 'not planning'
  if (p.locked) return 'already locked'
  const legal = new Set(legalZones(st, pid))
  const clean = {}
  let sum = 0
  for (const [k, v] of Object.entries(bids || {})) {
    const id = Number(k), n = Math.floor(Number(v))
    if (!Number.isInteger(id) || !st.zones[id] || !(n >= 1)) continue
    if (!legal.has(id)) return 'zone not reachable'
    clean[id] = n
    sum += n
  }
  let t = null
  if (trap !== null && trap !== undefined) {
    t = Number(trap)
    if (!st.zones[t] || st.zones[t].owner !== pid || st.zones[t].trap) return 'bad trap'
    sum += TRAP_COST
  }
  if (sum > p.energy) return 'not enough energy'
  p.bids = clean; p.trap = t; p.locked = true
  if (st.order.every((id) => st.players[id].locked)) resolve(st)
  return null
}

export function resolve(st) {
  if (st.phase !== 'plan') return
  const ids = st.order
  ids.forEach((id) => { const p = st.players[id]; if (!p.locked) { p.bids = {}; p.trap = null } })
  const counts = Object.fromEntries(ids.map((id) => [id, ownedBy(st, id).length]))
  ids.forEach((id) => { const p = st.players[id]; if (p.trap !== null) { p.energy -= TRAP_COST; st.zones[p.trap].trap = id } })
  const penalties = {}
  const events = []
  st.zones.forEach((z) => {
    const att = ids.filter((id) => id !== z.owner && st.players[id].bids[z.id]).map((id) => ({ pid: id, amount: st.players[id].bids[z.id] }))
    if (!att.length) return // uncontested: defence bid is simply refunded
    const defBid = z.owner ? st.players[z.owner].bids[z.id] || 0 : 0
    const shield = z.owner && ZONES[z.id].bonus === 'shield' ? 2 : 0
    const D = z.owner ? defBid + shield : 0
    const trapOwner = z.trap
    const trapHit = trapOwner ? att.map((a) => a.pid) : []
    trapHit.forEach((pid) => { penalties[pid] = (penalties[pid] || 0) + TRAP_PENALTY })
    if (trapOwner) z.trap = null
    const M = Math.max(...att.map((a) => a.amount))
    const top = att.filter((a) => a.amount === M).map((a) => a.pid)
    let winner = null, tie = null
    if (!z.owner || M > D) {
      if (top.length === 1) winner = top[0]
      else {
        const minC = Math.min(...top.map((p) => counts[p]))
        const c = top.filter((p) => counts[p] === minC)
        if (c.length === 1) { winner = c[0]; tie = { tied: top, method: 'fewer' } }
        else { winner = c[Math.floor(Math.random() * c.length)]; tie = { tied: top, method: 'coin' } }
      }
    }
    events.push({ zone: z.id, prevOwner: z.owner, bids: att, defense: D, defBid, shield, trapHit, trapOwner, winner, tie, held: !winner })
    if (winner) { st.players[winner].energy -= M; z.owner = winner }
    else if (z.owner) st.players[z.owner].energy -= defBid
  })
  Object.entries(penalties).forEach(([pid, n]) => { st.players[pid].energy = Math.max(0, st.players[pid].energy - n) })
  st.resolve = { round: st.round, events }
  if (st.round >= st.rounds) { st.phase = 'over'; st.winner = ranking(st)[0].pid } else st.phase = 'reveal'
}

export function nextRound(st) {
  if (st.phase !== 'reveal') return
  st.round++
  st.phase = 'plan'
  st.resolve = null
  st.order.forEach((id) => {
    const p = st.players[id]
    p.energy += income(st, id)
    p.locked = false; p.bids = {}; p.trap = null
  })
}

export function ranking(st) {
  return st.order
    .map((pid) => ({ pid, zones: ownedBy(st, pid).length, score: scoreOf(st, pid), energy: st.players[pid].energy }))
    .sort((a, b) => b.score - a.score || b.energy - a.energy)
}
