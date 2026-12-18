// Canvas particle overlay. Mount once; trigger from anywhere with fx.burst('confetti' | 'chips' | 'sparks' | 'smoke', {x, y}) (x/y are 0..1).
import { useEffect, useRef } from 'react'

const listeners = new Set()
export const fx = { burst: (type, opts = {}) => listeners.forEach((f) => f(type, opts)) }
const COLORS = ['#ffd166', '#ff6b9d', '#5ec8ff', '#35e0a1', '#b388ff', '#ff8a3d', '#ffffff']
const rnd = (a, b) => a + Math.random() * (b - a)
const pick = (a) => a[Math.floor(Math.random() * a.length)]

function spawn(type, x, y, W, H) {
  const out = [], px = x * W, py = y * H, k = Math.min(W, H) / 700
  if (type === 'confetti') for (let i = 0; i < 90; i++) out.push({ k: 'conf', x: px + rnd(-30, 30), y: py, vx: rnd(-420, 420) * k, vy: rnd(-760, -240) * k, g: 900 * k, rot: rnd(0, 6.3), vr: rnd(-12, 12), w: rnd(8, 15) * k, h: rnd(5, 9) * k, c: pick(COLORS), life: rnd(1.8, 3), t: 0 })
  if (type === 'chips') for (let i = 0; i < 40; i++) out.push({ k: 'chip', x: px + rnd(-20, 20), y: py, vx: rnd(-260, 260) * k, vy: rnd(-980, -520) * k, g: 1500 * k, rot: rnd(0, 6.3), vr: rnd(-8, 8), r: rnd(11, 17) * k, c: pick(['#ffd166', '#f5a30b', '#ffe08a']), life: rnd(1.4, 2.2), t: 0 })
  if (type === 'sparks') for (let i = 0; i < 36; i++) { const a = rnd(0, 6.3), s = rnd(160, 620) * k; out.push({ k: 'spark', x: px, y: py, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120 * k, g: 700 * k, r: rnd(2, 5) * k, c: pick(['#fff3a3', '#ffd166', '#ff9a3d', '#ffffff']), life: rnd(0.4, 0.9), t: 0 }) }
  if (type === 'smoke') {
    out.push({ k: 'flash', x: px, y: py, r: 0, max: 260 * k, life: 0.35, t: 0 })
    for (let i = 0; i < 26; i++) out.push({ k: 'smoke', x: px + rnd(-40, 40) * k, y: py + rnd(-20, 20) * k, vx: rnd(-90, 90) * k, vy: rnd(-200, -40) * k, r: rnd(20, 50) * k, gr: rnd(40, 90) * k, c: pick(['#3b3550', '#5b5470', '#ff7a3d', '#2a2540']), life: rnd(0.9, 1.8), t: 0 })
    for (let i = 0; i < 24; i++) { const a = rnd(0, 6.3), s = rnd(200, 700) * k; out.push({ k: 'spark', x: px, y: py, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 600 * k, r: rnd(2, 5) * k, c: pick(['#ffd166', '#ff7a3d', '#fff']), life: rnd(0.5, 1), t: 0 }) }
  }
  return out
}

export default function ParticleOverlay() {
  const ref = useRef(null)
  useEffect(() => {
    const cv = ref.current, ctx = cv.getContext('2d'); let ps = [], raf = 0, last = 0, W = 0, H = 0
    const size = () => { const d = Math.min(window.devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0) }
    size(); addEventListener('resize', size)
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now
      ctx.clearRect(0, 0, W, H)
      ps = ps.filter((p) => (p.t += dt) < p.life)
      for (const p of ps) {
        const a = 1 - p.t / p.life
        if (p.k === 'flash') { const r = p.max * (p.t / p.life); const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.5, `rgba(255,190,80,${a * 0.6})`); g.addColorStop(1, 'rgba(255,120,40,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.3); ctx.fill(); continue }
        if (p.k === 'smoke') { p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.gr * dt; ctx.globalAlpha = a * 0.7; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1; continue }
        p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt
        if (p.k === 'conf') { p.rot += p.vr * dt; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = Math.min(1, a * 2); ctx.fillStyle = p.c; ctx.scale(1, Math.cos(p.t * 8)); ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore() }
        else if (p.k === 'chip') { p.rot += p.vr * dt; ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.cos(p.rot))); ctx.globalAlpha = Math.min(1, a * 2); ctx.fillStyle = p.c; ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, p.r, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(0, 0, p.r * 0.68, 0, 6.3); ctx.stroke(); ctx.restore() }
        else { ctx.globalAlpha = a; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1 }
      }
      raf = ps.length ? requestAnimationFrame(frame) : 0
    }
    const on = (type, o) => { ps.push(...spawn(type, o.x ?? 0.5, o.y ?? (type === 'chips' ? 1 : 0.45), W, H)); if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame) } }
    listeners.add(on)
    return () => { listeners.delete(on); removeEventListener('resize', size); cancelAnimationFrame(raf) }
  }, [])
  return <canvas ref={ref} style={{ position: 'fixed', inset: 0, width: '100vw', height: '100vh', pointerEvents: 'none', zIndex: 60 }} />
}
