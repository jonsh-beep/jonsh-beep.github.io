// Shared overworld simulation for the TV lobby (plain JS, no React). The phone sends lightweight input packets
// ({type:'move', x, y, vx, vy, facing}); the TV integrates them at 60fps, keeps everyone inside walkable ground,
// and lerps the drawn position toward the simulated one so there is no jitter.
export const W = 1280, H = 720
const R = (a, b, c, d) => [a * W, b * H, c * W, d * H]
// non-walkable rectangles (house, pond, fountain, big trees, market stall) in stage pixels
export const BLOCKS = [R(0.01, 0.02, 0.40, 0.38), R(0.69, 0.06, 0.97, 0.39), R(0.44, 0.40, 0.56, 0.60), R(0, 0.52, 0.09, 0.86), R(0.91, 0.55, 1, 0.92), R(0.82, 0.73, 0.95, 0.90)]
export const BOUNDS = [0.03 * W, 0.14 * H, 0.97 * W, 0.96 * H]
// the six glowing portal circles on the map
export const PORTALS = [
  { id: 'cards', x: 0.60 * W, y: 0.275 * H, icon: '🃏', zh: '扑克牌桌', en: 'Card Table', games: ['poker', 'doudizhu', 'mahjong', 'take5'], color: '#f4a261' },
  { id: 'tavern', x: 0.7475 * W, y: 0.44 * H, icon: '🍻', zh: '骗子酒馆', en: "Liar's Tavern", games: ['liars', 'coup', 'cashguns'], color: '#f2d45c' },
  { id: 'deduce', x: 0.2425 * W, y: 0.667 * H, icon: '🕵️', zh: '推理推演', en: 'Deduction', games: ['undercover', 'werewolf', 'avalon', 'codenames', 'fakeartist'], color: '#6f8cff' },
  { id: 'party', x: 0.7575 * W, y: 0.671 * H, icon: '🎉', zh: '派对游戏', en: 'Party', games: ['quiplash', 'trivia', 'likely', 'justone', 'idiom', 'telephone', 'wavelength', 'quicktap', 'wits', 'guessnum', 'ducks'], color: '#56d6d0' },
  { id: 'action', x: 0.3825 * W, y: 0.84 * H, icon: '💣', zh: '行动·炸弹', en: 'Action / Bomb', games: ['bomb', 'chaos', 'thief', 'mirror', 'camel', 'territory', 'stack', 'battleship'], color: '#f08a3a' },
  { id: 'all', x: 0.6325 * W, y: 0.84 * H, icon: '🎲', zh: '全部游戏', en: 'All Games', games: [], color: '#b27cf0' },
]
export const PORTAL_R = 54
const blocked = (x, y) => x < BOUNDS[0] || x > BOUNDS[2] || y < BOUNDS[1] || y > BOUNDS[3] || BLOCKS.some(([a, b, c, d]) => x > a - 8 && x < c + 8 && y > b - 4 && y < d + 4)
const SPEED = 230, DASH = 540

export class World {
  constructor() { this.p = {}; this.ls = new Set(); this.ai = { bots: new Set(), host: () => null }; this.aiS = {} }
  on(fn) { this.ls.add(fn); return () => this.ls.delete(fn) }
  fire(kind, d) { this.ls.forEach((f) => f(kind, d)) }
  ensure(pid) {
    if (this.p[pid]) return this.p[pid]
    const i = Object.keys(this.p).length
    const x = 640 + ((i % 8) - 3.5) * 58, y = 480 + (i % 2) * 44 + Math.floor(i / 8) * 40
    return (this.p[pid] = { x, y, dx: x, dy: y, vx: 0, vy: 0, face: 1, last: 0, dashUntil: 0, dashReady: 0, moving: false })
  }
  input(pid, m, now = performance.now()) {
    const q = this.ensure(pid)
    if (m.type === 'move') {
      const vx = Math.max(-1, Math.min(1, Number(m.vx) || 0)), vy = Math.max(-1, Math.min(1, Number(m.vy) || 0))
      q.vx = vx; q.vy = vy; q.last = now
      if (m.facing === 1 || m.facing === -1) q.face = m.facing
    } else if (m.type === 'dash') {
      if (now >= q.dashReady) { q.dashUntil = now + 350; q.dashReady = now + 1200; this.fire('dust', { x: q.x, y: q.y }); setTimeout(() => this.fire('dust', { x: q.x, y: q.y }), 160) }
    } else if (m.type === 'emote') this.fire('emote', { pid, k: ['wave', 'heart', 'laugh'].includes(m.k) ? m.k : 'wave' })
  }
  // computer players wander the plaza (new target every 3-6s, sometimes an emote) and follow the host into a portal
  aiTick(now) {
    const hq = this.p[this.ai.host()]
    const hp = hq && PORTALS.find((P) => Math.hypot(hq.x - P.x, hq.y - P.y) < PORTAL_R * 1.2)
    let k = 0
    for (const id of this.ai.bots) {
      const q = this.ensure(id), a = (this.aiS[id] = this.aiS[id] || { next: 0, tx: q.x, ty: q.y })
      k++
      if (hp) { a.tx = hp.x + Math.cos(k * 2.4) * 26; a.ty = hp.y + Math.sin(k * 2.4) * 22; a.next = now + 1500; a.at = hp.id }
      else if (now >= a.next || a.at) {
        a.at = null; a.next = now + 3000 + Math.random() * 3000
        for (let i = 0; i < 30; i++) { const x = BOUNDS[0] + Math.random() * (BOUNDS[2] - BOUNDS[0]), y = BOUNDS[1] + Math.random() * (BOUNDS[3] - BOUNDS[1]); if (!blocked(x, y)) { a.tx = x; a.ty = y; break } }
        if (Math.random() < 0.3) this.fire('emote', { pid: id, k: ['wave', 'heart', 'laugh'][Math.floor(Math.random() * 3)] })
      }
      const dx = a.tx - q.x, dy = a.ty - q.y, d = Math.hypot(dx, dy)
      this.input(id, { type: 'move', vx: d > 10 ? (dx / d) * 0.55 : 0, vy: d > 10 ? (dy / d) * 0.55 : 0, facing: dx > 2 ? 1 : dx < -2 ? -1 : undefined }, now)
    }
  }
  step(dt, now = performance.now()) {
    if (this.ai.bots.size) this.aiTick(now)
    for (const q of Object.values(this.p)) {
      if (now - q.last > 450) { q.vx = 0; q.vy = 0 }
      const len = Math.hypot(q.vx, q.vy), sp = (now < q.dashUntil ? DASH : SPEED) * Math.min(1, len)
      q.moving = len > 0.12
      if (q.moving) {
        const nx = q.x + (q.vx / len) * sp * dt, ny = q.y + (q.vy / len) * sp * dt
        if (!blocked(nx, ny)) { q.x = nx; q.y = ny } else if (!blocked(nx, q.y)) q.x = nx; else if (!blocked(q.x, ny)) q.y = ny
        if (Math.abs(q.vx) > 0.2) q.face = q.vx > 0 ? 1 : -1
      }
      const k = Math.min(1, dt * 14)
      q.dx += (q.x - q.dx) * k; q.dy += (q.y - q.dy) * k
    }
  }
  portals(ids) { // which present players stand inside each portal circle
    const out = {}
    PORTALS.forEach((P) => { const m = ids.filter((id) => { const q = this.p[id]; return q && Math.hypot(q.x - P.x, q.y - P.y) < PORTAL_R }); if (m.length) out[P.id] = m })
    return out
  }
}
