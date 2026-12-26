// Shared overworld simulation for the TV lobby (plain JS, no React). Phones send lightweight input packets
// ({type:'move', vx, vy, facing, sprint}); the TV integrates them at 60fps, keeps everyone on the roads and open
// ground, and lerps the drawn position toward the simulated one so there is no jitter.
import { walkable, ZONES, zoneById, zoneAt, spawnPoint, landing, nearestNode, route, NODES } from './valley'

export const SPEED = 320, SPRINT = 470
const EMOTES = ['wave', 'heart', 'laugh']
const TURNS = [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35] // try the wanted heading, then slide along the edge of the road

// a copy of the walking map for another screen: the host TV sends where everyone is, this glides between updates
export class MirrorWorld {
  constructor() { this.p = {}; this.ls = new Set() }
  on(fn) { this.ls.add(fn); return () => this.ls.delete(fn) }
  fire(kind, d) { this.ls.forEach((f) => f(kind, d)) }
  set(list) {
    for (const [id, x, y, face, flags] of list) {
      const q = this.p[id] || (this.p[id] = { dx: x, dy: y })
      Object.assign(q, { x, y, face, moving: !!(flags & 1), sprint: !!(flags & 2) })
    }
  }
  step(dt) { const k = Math.min(1, dt * 14); for (const q of Object.values(this.p)) { q.dx += (q.x - q.dx) * k; q.dy += (q.y - q.dy) * k } }
  portals() { return {} } // the host TV decides who is in which district
}

export class World {
  constructor() { this.p = {}; this.ls = new Set(); this.ai = { bots: new Set(), host: () => null }; this.aiS = {} }
  on(fn) { this.ls.add(fn); return () => this.ls.delete(fn) }
  fire(kind, d) { this.ls.forEach((f) => f(kind, d)) }
  ensure(pid) {
    if (this.p[pid]) return this.p[pid]
    const { x, y } = spawnPoint(Object.keys(this.p).length)
    return (this.p[pid] = { x, y, dx: x, dy: y, vx: 0, vy: 0, face: 1, last: 0, sprint: false, puffAt: 0, moving: false })
  }
  input(pid, m, now = performance.now()) {
    const q = this.ensure(pid)
    if (m.type === 'move') {
      q.vx = Math.max(-1, Math.min(1, Number(m.vx) || 0)); q.vy = Math.max(-1, Math.min(1, Number(m.vy) || 0)); q.last = now
      q.sprint = !!m.sprint
      if (m.facing === 1 || m.facing === -1) q.face = m.facing
    } else if (m.type === 'teleport') this.teleport(pid, m.zone)
    else if (m.type === 'emote') this.fire('emote', { pid, k: EMOTES.includes(m.k) ? m.k : 'wave' })
  }
  teleport(pid, zoneId) {
    const z = zoneById(zoneId)
    if (!z) return
    const q = this.ensure(pid), to = landing(z, Object.keys(this.p).indexOf(pid))
    this.fire('sparkle', { x: q.x, y: q.y })
    Object.assign(q, { x: to.x, y: to.y, dx: to.x, dy: to.y, vx: 0, vy: 0 })
    this.fire('sparkle', { x: to.x, y: to.y })
  }
  // computer players stroll between districts along the roads, and go where the host goes
  aiTick(now) {
    const hq = this.p[this.ai.host()], hz = hq && zoneAt(hq.x, hq.y)
    const follow = hz && hz.id !== 'plaza' ? hz : null
    let k = 0
    for (const id of this.ai.bots) {
      const q = this.ensure(id), a = (this.aiS[id] = this.aiS[id] || { rest: now + 800 * k, path: [], goal: null, spot: null })
      k++
      const go = (z) => {
        a.goal = z.id
        a.path = route(nearestNode(q.x, q.y), z.hub).map((n) => NODES[n])
        a.spot = z.id === 'plaza' ? spawnPoint(k + 2) : { x: NODES[z.hub].x + Math.cos(k * 2.4) * 34, y: NODES[z.hub].y + Math.sin(k * 2.4) * 22 }
        if (walkable(a.spot.x, a.spot.y)) a.path.push(a.spot)
        a.since = now
      }
      if (follow && a.goal !== follow.id) go(follow)
      else if (!follow && !a.path.length && now >= a.rest) {
        const choices = ZONES.filter((z) => z.id !== a.goal)
        go(choices[Math.floor(Math.random() * choices.length)])
        if (Math.random() < 0.3) this.fire('emote', { pid: id, k: EMOTES[Math.floor(Math.random() * 3)] })
      }
      const to = a.path[0]
      let vx = 0, vy = 0
      if (to) {
        const dx = to.x - q.x, dy = to.y - q.y, d = Math.hypot(dx, dy)
        if (d < 16) { a.path.shift(); a.since = now; if (!a.path.length) a.rest = now + 2500 + Math.random() * 4000 }
        else if (now - a.since > 4000) { q.x = to.x; q.y = to.y; a.since = now } // never stay snagged on a corner
        else { vx = (dx / d) * 0.7; vy = (dy / d) * 0.7 }
      }
      this.input(id, { type: 'move', vx, vy, facing: vx > 0.05 ? 1 : vx < -0.05 ? -1 : undefined }, now)
    }
  }
  step(dt, now = performance.now()) {
    if (this.ai.bots.size) this.aiTick(now)
    for (const q of Object.values(this.p)) {
      if (now - q.last > 450) { q.vx = 0; q.vy = 0 }
      const len = Math.hypot(q.vx, q.vy), sp = (q.sprint ? SPRINT : SPEED) * Math.min(1, len)
      q.moving = len > 0.12
      if (q.moving) {
        const heading = Math.atan2(q.vy, q.vx)
        for (const turn of TURNS) {
          const step = sp * dt * Math.cos(turn), nx = q.x + Math.cos(heading + turn) * step, ny = q.y + Math.sin(heading + turn) * step
          if (walkable(nx, ny)) { q.x = nx; q.y = ny; break }
        }
        if (Math.abs(q.vx) > 0.2) q.face = q.vx > 0 ? 1 : -1
        if (q.sprint && now >= q.puffAt) { q.puffAt = now + 170; this.fire('dust', { x: q.x, y: q.y }) }
      }
      const k = Math.min(1, dt * 14)
      q.dx += (q.x - q.dx) * k; q.dy += (q.y - q.dy) * k
    }
  }
  portals(ids) { // which present players stand inside each district
    const out = {}
    ids.forEach((id) => { const q = this.p[id], z = q && zoneAt(q.x, q.y); if (z) (out[z.id] = out[z.id] || []).push(id) })
    return out
  }
}
