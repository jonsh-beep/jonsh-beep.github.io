// Spirit Arena Brawl – authoritative ring-out physics. Runs on the TV (60fps); phones only send {dx,dy,act} at 20Hz.
export const W = 1280, H = 720, CX = 640, CY = 367, RX = 307, RY = 274
export const PILLARS = [[486, 209], [794, 209], [486, 490], [794, 490]], PR = 38
export const PADS = [[640, 137], [640, 598], [384, 367], [896, 367]]
export const CD = { strike: 0.4, dash: 1.8, wave: 2.5 }
export const R = 24
export const BUFFS = { speed: ['⚡', '极速符'], power: ['🔥', '巨力符'], shield: ['🛡️', '护体罩'], bomb: ['🌀', '灵力炸弹'] }
const SD_START = 60, SD_LEN = 45, MAX_T = 240

export const inside = (x, y, s = 1, m = 0) => { const u = (x - CX) / (RX * s + m), v = (y - CY) / (RY * s + m); return Math.abs(u) <= 1 && Math.abs(v) <= 1 && Math.abs(u) + Math.abs(v) <= 1.5 }
const len = (x, y) => Math.hypot(x, y) || 1e-6

export class Sim {
  constructor(ids, { lives = 3 } = {}) {
    this.ids = ids.slice(); this.t = 0; this.cd = 3; this.over = false; this.winner = null; this.lastOut = null
    this.p = {}; this.proj = []; this.orbs = []; this.fx = []; this.events = []; this.shake = 0; this.hitstop = 0; this.orbT = 6; this.syncT = 0
    this.hooks = {}
    ids.forEach((id, i) => {
      const a = (i / ids.length) * Math.PI * 2 - Math.PI / 2
      this.p[id] = { id, x: CX + Math.cos(a) * 150, y: CY + Math.sin(a) * 120, kx: 0, ky: 0, dx: 0, dy: 0, fx: Math.cos(a + Math.PI), fy: Math.sin(a + Math.PI), pct: 0, lives, ult: 0, inv: 0, cs: 0, cdash: 0, cw: 0, dashT: 0, ddx: 0, ddy: 0, bumped: null, speed: 0, power: 0, shield: 0, bomb: false, state: 'alive', respawn: 0, flash: 0, slashT: 0, lastInput: 0 }
    })
  }
  input(pid, dx, dy, act) {
    const p = this.p[pid]; if (!p || p.state !== 'alive' || this.over) return
    const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l }
    p.dx = +dx || 0; p.dy = +dy || 0; p.lastInput = this.t
    if (l > 0.12) { p.fx = dx / l; p.fy = dy / l }
    if (this.cd > 0) return
    if (act === 'strike') this.strike(p); else if (act === 'dash') this.dash(p); else if (act === 'wave') this.wave(p); else if (act === 'ult') this.ult(p)
  }
  ev(k, x, y) { this.events.push({ k, x, y }) }
  alive() { return this.ids.filter((i) => this.p[i].state !== 'out') }
  scale() { return this.t > SD_START ? 1 - Math.min(1, (this.t - SD_START) / SD_LEN) * 0.55 : 1 }
  bombBlast(p) { if (!p.bomb) return; p.bomb = false; this.ring(p.x, p.y, 135, p, 14, 1.2) }
  strike(p) {
    if (p.cs > 0) return
    p.cs = CD.strike; p.slashT = 0.18
    this.bombBlast(p)
    const ang = Math.atan2(p.fy, p.fx)
    this.fx.push({ k: 'slash', x: p.x, y: p.y, a: ang, t: 0.18, max: 0.18 }); this.ev('slash', p.x, p.y)
    for (const id of this.ids) {
      const v = this.p[id]; if (v === p || v.state !== 'alive') continue
      const dx = v.x - p.x, dy = v.y - p.y, d = len(dx, dy)
      if (d < 84 + R) { let da = Math.atan2(dy, dx) - ang; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) < 1.15) this.hit(v, p, 12, dx / d, dy / d, 1) }
    }
    this.proj = this.proj.filter((q) => { if (q.owner === p.id) return true; const dx = q.x - p.x, dy = q.y - p.y, d = len(dx, dy); if (d > 100) return true; let da = Math.atan2(dy, dx) - ang; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) < 1.2) { this.fx.push({ k: 'pop', x: q.x, y: q.y, t: 0.25, max: 0.25 }); return false } return true })
  }
  dash(p) {
    if (p.cdash > 0) return
    p.cdash = CD.dash * (p.speed > 0 ? 0.5 : 1); p.dashT = 0.18; p.bumped = new Set()
    const l = Math.hypot(p.dx, p.dy); p.ddx = l > 0.12 ? p.dx / l : p.fx; p.ddy = l > 0.12 ? p.dy / l : p.fy
    p.inv = Math.max(p.inv, 0.22); this.bombBlast(p); this.ev('dash', p.x, p.y)
  }
  wave(p) {
    if (p.cw > 0) return
    p.cw = CD.wave; this.bombBlast(p)
    this.proj.push({ x: p.x + p.fx * 30, y: p.y + p.fy * 30, vx: p.fx * 440, vy: p.fy * 440, owner: p.id, life: 1.6 }); this.ev('wave', p.x, p.y)
  }
  ult(p) {
    if (p.ult < 100) return
    p.ult = 0; this.ring(p.x, p.y, 195, p, 22, 1.9); this.hitstop = 0.1; this.shake = Math.max(this.shake, 16); this.ev('ult', p.x, p.y)
  }
  ring(x, y, r, p, dmg, power) {
    this.fx.push({ k: 'ring', x, y, r, t: 0.45, max: 0.45 })
    for (const id of this.ids) { const v = this.p[id]; if (v === p || v.state !== 'alive') continue; const dx = v.x - x, dy = v.y - y, d = len(dx, dy); if (d < r + R) this.hit(v, p, dmg, dx / d, dy / d, power) }
  }
  hit(v, a, dmg, dx, dy, power) {
    if (v.inv > 0) return false
    if (v.shield > 0) { v.shield--; this.fx.push({ k: 'pop', x: v.x, y: v.y, t: 0.3, max: 0.3, c: '#74c69d' }); this.ev('shield', v.x, v.y); return false }
    v.pct += dmg; v.flash = 0.25
    const s = (320 + v.pct * 7.5) * power * (a.power > 0 ? 2 : 1)
    v.kx = dx * s; v.ky = dy * s
    a.ult = Math.min(100, a.ult + dmg * 0.9); v.ult = Math.min(100, v.ult + dmg * 0.5)
    this.fx.push({ k: 'spark', x: v.x, y: v.y, t: 0.25, max: 0.25 }); this.ev('hit', v.x, v.y); this.shake = Math.max(this.shake, 4 + Math.min(10, v.pct / 20))
    return true
  }
  ko(p) {
    // project onto the rim for the splash
    const dx = p.x - CX, dy = p.y - CY
    this.fx.push({ k: 'splash', x: p.x, y: p.y, t: 0.9, max: 0.9 }); this.ev('ko', p.x, p.y); this.shake = Math.max(this.shake, 18); this.hitstop = Math.max(this.hitstop, 0.06)
    p.lives--; p.pct = 0; p.kx = p.ky = 0; p.dashT = 0; p.speed = p.power = p.shield = 0; p.bomb = false
    this.lastOut = p.id
    if (p.lives <= 0) { p.state = 'out'; p.x = -999; p.y = -999 } else { p.state = 'respawn'; p.respawn = 1.2; p.x = CX; p.y = CY }
  }
  step(dt) {
    if (this.over) { this.fx = this.fx.filter((f) => (f.t -= dt) > 0); return }
    this.fx = this.fx.filter((f) => (f.t -= dt) > 0)
    this.shake *= Math.exp(-9 * dt)
    if (this.cd > 0) { this.cd -= dt; return }
    if (this.hitstop > 0) { this.hitstop -= dt; return }
    this.t += dt
    const sc = this.scale()
    this.orbT -= dt
    if (this.orbT <= 0) {
      this.orbT = 8
      const free = PADS.filter((q) => !this.orbs.some((o) => o.x === q[0] && o.y === q[1]))
      if (free.length) { const q = free[Math.floor(Math.random() * free.length)]; const kind = Object.keys(BUFFS)[Math.floor(Math.random() * 4)]; this.orbs.push({ x: q[0], y: q[1], kind }); this.ev('orb', q[0], q[1]) }
    }
    for (const id of this.ids) {
      const p = this.p[id]
      if (p.state === 'out') continue
      if (p.state === 'respawn') { p.respawn -= dt; if (p.respawn <= 0) { p.state = 'alive'; p.inv = 2; p.x = CX; p.y = CY; p.kx = p.ky = 0 } continue }
      p.cs = Math.max(0, p.cs - dt); p.cdash = Math.max(0, p.cdash - dt); p.cw = Math.max(0, p.cw - dt)
      p.inv = Math.max(0, p.inv - dt); p.flash = Math.max(0, p.flash - dt); p.slashT = Math.max(0, p.slashT - dt)
      p.speed = Math.max(0, p.speed - dt); p.power = Math.max(0, p.power - dt)
      if (this.t - p.lastInput > 0.5) { p.dx = 0; p.dy = 0 }
      const spd = 245 * (p.speed > 0 ? 1.25 : 1)
      let mx = p.dx * spd, my = p.dy * spd
      if (p.dashT > 0) {
        p.dashT -= dt; mx = p.ddx * 760; my = p.ddy * 760
        this.fx.push({ k: 'trail', x: p.x, y: p.y, t: 0.25, max: 0.25 })
        for (const oid of this.ids) {
          const o = this.p[oid]; if (o === p || o.state !== 'alive' || p.bumped.has(oid)) continue
          if (Math.hypot(o.x - p.x, o.y - p.y) < R * 2 + 6) { p.bumped.add(oid); if (o.inv <= 0 && o.shield <= 0) { o.pct += 6; o.kx = p.ddx * (420 + o.pct * 4); o.ky = p.ddy * (420 + o.pct * 4); o.flash = 0.2; p.ult = Math.min(100, p.ult + 6); this.ev('hit', o.x, o.y); this.shake = Math.max(this.shake, 6) } else if (o.shield > 0) { o.shield--; this.ev('shield', o.x, o.y) } }
        }
      }
      const k = Math.exp(-3.2 * dt); p.kx *= k; p.ky *= k
      p.x += (mx + p.kx) * dt; p.y += (my + p.ky) * dt
      for (const [px, py] of PILLARS) { const dx = p.x - px, dy = p.y - py, d = len(dx, dy); if (d < PR + R) { const nx = dx / d, ny = dy / d; p.x = px + nx * (PR + R); p.y = py + ny * (PR + R); const dot = p.kx * nx + p.ky * ny; if (dot < 0) { p.kx -= 1.7 * dot * nx; p.ky -= 1.7 * dot * ny } if (p.dashT > 0) p.dashT = 0 } }
      for (const oid of this.ids) { if (oid <= id) continue; const o = this.p[oid]; if (o.state !== 'alive') continue; const dx = o.x - p.x, dy = o.y - p.y, d = len(dx, dy); if (d < R * 2) { const push = (R * 2 - d) / 2; p.x -= (dx / d) * push; p.y -= (dy / d) * push; o.x += (dx / d) * push; o.y += (dy / d) * push } }
      if (this.t > SD_START && !inside(p.x, p.y, sc)) { p.pct += 26 * dt; const dx = CX - p.x, dy = CY - p.y, d = len(dx, dy); p.kx += (dx / d) * 380 * dt; p.ky += (dy / d) * 380 * dt }
      if (!inside(p.x, p.y, 1, 16)) this.ko(p)
    }
    for (const q of this.proj) {
      q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt
      if (PILLARS.some(([px, py]) => Math.hypot(q.x - px, q.y - py) < PR + 10)) { q.life = 0; this.fx.push({ k: 'pop', x: q.x, y: q.y, t: 0.25, max: 0.25 }) }
      if (!inside(q.x, q.y, 1.15)) q.life = 0
      const a = this.p[q.owner]
      for (const id of this.ids) { const v = this.p[id]; if (v === a || v.state !== 'alive' || q.life <= 0) continue; if (Math.hypot(v.x - q.x, v.y - q.y) < R + 14) { const l = len(q.vx, q.vy); if (a) { if (a.bomb) { a.bomb = false; this.ring(q.x, q.y, 135, a, 14, 1.2) } this.hit(v, a, 10, q.vx / l, q.vy / l, 1.1) } q.life = 0 } }
    }
    this.proj = this.proj.filter((q) => q.life > 0)
    this.orbs = this.orbs.filter((o) => {
      for (const id of this.ids) { const p = this.p[id]; if (p.state === 'alive' && Math.hypot(p.x - o.x, p.y - o.y) < 36) { if (o.kind === 'speed') p.speed = 6; else if (o.kind === 'power') p.power = 6; else if (o.kind === 'shield') p.shield = 2; else p.bomb = true; this.fx.push({ k: 'pop', x: o.x, y: o.y, t: 0.4, max: 0.4, c: '#f4a261' }); this.ev('pick', o.x, o.y); return false } }
      return true
    })
    const al = this.alive()
    if ((this.ids.length >= 2 && al.length <= 1) || this.t > MAX_T) {
      this.over = true
      this.winner = al.length === 1 ? al[0] : [...al].sort((a, b) => this.p[b].lives - this.p[a].lives || this.p[a].pct - this.p[b].pct)[0] || this.lastOut
      this.ev('over', CX, CY); this.hooks.finish?.()
    }
    this.syncT -= dt; if (this.syncT <= 0) { this.syncT = 0.5; this.hooks.sync?.() }
  }
  summary() { return Object.fromEntries(this.ids.map((i) => { const p = this.p[i]; return [i, { lives: p.lives, pct: Math.round(p.pct), ult: Math.round(p.ult), state: p.state, shield: p.shield, bomb: p.bomb, speed: p.speed > 0, power: p.power > 0 }] })) }
}
