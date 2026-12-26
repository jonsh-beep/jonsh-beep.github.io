// Shared overworld simulation for the TV lobby (plain JS, no React). Phones send lightweight input packets
// ({type:'move', vx, vy, facing, sprint}); the TV integrates them at 60fps, keeps everyone on the roads and open
// ground, and lerps the drawn position toward the simulated one so there is no jitter.
import { walkable, ZONES, zoneById, zoneAt, spawnPoint, landing, nearestNode, route, NODES } from './valley'

export const SPEED = 320, SPRINT = 470
// the big button: hold to pick up whoever is beside you, let go to throw them
export const GRAB = { reach: 85, carryMs: 4000, throw: 260, flyMs: 600, dizzyMs: 900, safeMs: 3000, lift: 58, arc: 150 }
const EMOTES = ['wave', 'heart', 'laugh', 'call'] // computer players pick from the first three
const TURNS = [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35] // try the wanted heading, then slide along the edge of the road

// a copy of the walking map for another screen: the host TV sends where everyone is, this glides between updates
export class MirrorWorld {
  constructor() { this.p = {}; this.ls = new Set() }
  on(fn) { this.ls.add(fn); return () => this.ls.delete(fn) }
  fire(kind, d) { this.ls.forEach((f) => f(kind, d)) }
  set(list) {
    for (const [id, x, y, face, flags, lift] of list) {
      const q = this.p[id] || (this.p[id] = { dx: x, dy: y })
      Object.assign(q, { x, y, face, moving: !!(flags & 1), sprint: !!(flags & 2) })
      q.lift = lift || 0; q.carry = !!(flags & 4)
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
    return (this.p[pid] = { x, y, dx: x, dy: y, vx: 0, vy: 0, face: 1, last: 0, sprint: false, puffAt: 0, moving: false, lift: 0, carry: null, by: null, fly: null, reach: 0, got: false, busyUntil: 0, safeUntil: 0 })
  }
  input(pid, m, now = performance.now()) {
    const q = this.ensure(pid)
    if (m.type === 'move') {
      q.vx = Math.max(-1, Math.min(1, Number(m.vx) || 0)); q.vy = Math.max(-1, Math.min(1, Number(m.vy) || 0)); q.last = now
      q.sprint = !!m.sprint
      if (m.facing === 1 || m.facing === -1) q.face = m.facing
    } else if (m.type === 'teleport') this.teleport(pid, m.zone)
    else if (m.type === 'grab') this.grab(pid, !!m.on, now)
    else if (m.type === 'emote') this.fire('emote', { pid, k: EMOTES.includes(m.k) ? m.k : 'wave' })
  }
  teleport(pid, zoneId) {
    const z = zoneById(zoneId)
    if (!z) return
    const q = this.ensure(pid), to = landing(z, Object.keys(this.p).indexOf(pid))
    this.fire('sparkle', { x: q.x, y: q.y })
    this.letGo(q)
    Object.assign(q, { x: to.x, y: to.y, dx: to.x, dy: to.y, vx: 0, vy: 0 })
    this.fire('sparkle', { x: to.x, y: to.y })
  }
  // holding the button keeps the hands out, so walking into someone picks them up
  grab(pid, on, now) {
    const q = this.ensure(pid)
    if (on) { if (!q.by && !q.fly) { q.reach = now + GRAB.carryMs + 2000; q.got = false; this.tryGrab(pid, now) } }
    else {
      if (q.carry) this.throwIt(pid, now)
      else if (q.reach && !q.got) this.fire('emote', { pid, k: 'miss' })
      q.reach = 0
    }
  }
  tryGrab(pid, now) {
    const q = this.p[pid]
    if (q.carry || q.by || q.fly || now < q.busyUntil) return
    let best = null, near = GRAB.reach
    for (const [id, o] of Object.entries(this.p)) {
      if (id === pid || o.by || o.fly || o.carry || now < o.safeUntil) continue
      const d = Math.hypot(o.x - q.x, o.y - q.y)
      if (d <= near) { best = id; near = d }
    }
    if (!best) return
    q.carry = best; q.got = true; q.heldAt = now
    Object.assign(this.p[best], { by: pid, reach: 0, moving: false })
    this.fire('emote', { pid: best, k: 'grab' })
  }
  // fly the way the thrower is heading (or facing), and come down on the furthest open ground
  throwIt(pid, now) {
    const q = this.p[pid], id = q.carry, o = this.p[id]
    q.carry = null; q.reach = 0
    if (!o) return
    const len = Math.hypot(q.vx, q.vy), ux = len > 0.2 ? q.vx / len : q.face, uy = len > 0.2 ? q.vy / len : 0
    let to = { x: q.x, y: q.y }
    for (let d = GRAB.throw; d > 0; d -= 20) if (walkable(q.x + ux * d, q.y + uy * d)) { to = { x: q.x + ux * d, y: q.y + uy * d }; break }
    o.by = null
    o.fly = { x: q.x, y: q.y, to, at: now }
    this.fire('sparkle', { x: q.x, y: q.y })
  }
  // both hands free, nothing left hanging: used when someone jumps to another district
  letGo(q) {
    const o = q.carry && this.p[q.carry], holder = q.by && this.p[q.by]
    if (o) Object.assign(o, { by: null, lift: 0 })
    if (holder) holder.carry = null
    Object.assign(q, { carry: null, by: null, fly: null, lift: 0, reach: 0 })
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
      if (q.by) continue // carried: the carrier's turn below places them
      if (q.fly) continue
      if (now < q.busyUntil) { q.vx = 0; q.vy = 0 }
      const len = Math.hypot(q.vx, q.vy), sp = (q.sprint ? SPRINT : SPEED) * Math.min(1, len) * (q.carry ? 0.75 : 1)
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
    this.hands(now)
  }
  hands(now) {
    for (const [id, q] of Object.entries(this.p)) {
      if (q.by && !this.p[q.by]) Object.assign(q, { by: null, lift: 0 }) // the carrier left the room
      if (q.carry && !this.p[q.carry]) q.carry = null
      if (q.reach) { if (now > q.reach) q.reach = 0; else this.tryGrab(id, now) }
      if (q.carry) {
        const o = this.p[q.carry]
        Object.assign(o, { x: q.x, y: q.y, dx: q.dx, dy: q.dy + 1, lift: GRAB.lift })
        if (now - q.heldAt > GRAB.carryMs) this.throwIt(id, now) // nobody is held for ever
      }
      if (q.fly) {
        const f = q.fly, k = Math.min(1, (now - f.at) / GRAB.flyMs)
        q.x = q.dx = f.x + (f.to.x - f.x) * k; q.y = q.dy = f.y + (f.to.y - f.y) * k
        q.lift = GRAB.lift * (1 - k) + GRAB.arc * 4 * k * (1 - k)
        if (k === 1) {
          Object.assign(q, { fly: null, lift: 0, busyUntil: now + GRAB.dizzyMs, safeUntil: now + GRAB.safeMs })
          if (this.aiS[id]) Object.assign(this.aiS[id], { path: [], goal: null, rest: now + 1500 })
          this.fire('dust', { x: q.x, y: q.y })
          this.fire('emote', { pid: id, k: 'dizzy' })
        }
      }
    }
  }
  portals(ids) { // which present players stand inside each district
    const out = {}
    ids.forEach((id) => { const q = this.p[id], z = q && zoneAt(q.x, q.y); if (z) (out[z.id] = out[z.id] || []).push(id) })
    return out
  }
}
