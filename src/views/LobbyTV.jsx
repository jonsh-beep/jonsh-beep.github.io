import { useEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import NeonBackdrop from '../components/ui/NeonBackdrop'
import { Avatar } from '../components/art/Avatars'
import { fx } from '../components/ui/ParticleOverlay'
import { sfx } from '../utils/soundEngine'
import { GameRules, FitBox } from '../components'
import { wishes } from './GamePicker'
import { allGames } from '../mini/registry'
import { ZONES, W, H, cameraTarget, clampCamera } from '../net/valley'
import { GameIcon } from '../components/art/Art'

const Crown = () => <svg viewBox="0 0 40 30" width="34" height="26"><defs><linearGradient id="cr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff3a3" /><stop offset="1" stopColor="#f5a30b" /></linearGradient></defs><path d="M3 26 L6 8 L15 17 L20 3 L25 17 L34 8 L37 26Z" fill="url(#cr)" stroke="#2b1450" strokeWidth="2.4" strokeLinejoin="round" /><circle cx="20" cy="3.5" r="2.4" fill="#ff4fa3" stroke="#2b1450" strokeWidth="1.5" /></svg>

const ASSET = (f) => `${import.meta.env?.BASE_URL || './'}assets/${f}`
const BUB = { wave: '👋 你好呀~', heart: '❤️', laugh: '😂 哈哈哈' }
// zone-tinted ambient particles, in world coordinates
const rnd = (i, k) => ((i * k) % 97) / 97
const drift = (n, kind, cx, cy, w, h) => Array.from({ length: n }, (_, i) => ({ kind, x: cx * W + (rnd(i, 37) - 0.5) * w, y: cy * H + (rnd(i, 53) - 0.5) * h, d: 5 + rnd(i, 29) * 6, dl: -rnd(i, 71) * 10 }))
const PARTICLES = [...drift(22, 'petal', 0.16, 0.74, 760, 420), ...drift(16, 'leaf', 0.54, 0.14, 700, 280), ...drift(18, 'firefly', 0.84, 0.26, 560, 380), ...drift(14, 'spark', 0.50, 0.50, 260, 160)]
const DOTS = ['#f43f5e', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#14b8a6', '#eab308', '#6366f1', '#84cc16', '#f97316', '#06b6d4']
const CAM_KEY = 'ph_cam'
const MW = 192, MH = 108

export function LobbyTV({ v, t, url, header, host }) {
  const world = host.world, nodes = useRef({}), live = useRef(v), game = allGames().find((x) => x.id === v.game) || allGames()[0]
  const [bubbles, setBub] = useState({}), [puffs, setPuffs] = useState([])
  const [overview, setOverview] = useState(() => { try { return localStorage.getItem(CAM_KEY) === 'overview' } catch { return false } })
  const over = useRef(overview); over.current = overview
  const layer = useRef(null), cam = useRef(cameraTarget([], overview)), viewport = useRef(null), dots = useRef({})
  live.current = v
  if (import.meta.env.DEV) window.__lobby = { nodes, live, cam }
  const toggle = () => { setOverview((o) => { try { localStorage.setItem(CAM_KEY, o ? 'follow' : 'overview') } catch {} return !o }); sfx.pop() }
  const seen = useRef(null), lastCount = useRef({})
  useEffect(() => { // chime + confetti when a new friend scans in
    const ids = v.players.map((p) => p.id)
    if (seen.current && ids.some((i) => !seen.current.includes(i))) { sfx.join(); fx.burst('confetti', { x: 0.5, y: 0.5 }) }
    seen.current = ids
  }, [v.players.length]) // eslint-disable-line
  useEffect(() => world.on((kind, d) => {
    if (kind === 'dust' || kind === 'sparkle') { const id = Math.random(); setPuffs((a) => [...a.slice(-18), { id, kind, x: d.x, y: d.y }]); setTimeout(() => setPuffs((a) => a.filter((p) => p.id !== id)), 700); if (kind === 'sparkle') sfx.chime(4) }
    if (kind === 'emote') { const n = d.pid, tag = Math.random(); setBub((b) => ({ ...b, [n]: { k: d.k, n: tag } })); sfx.chime(d.k === 'heart' ? 5 : d.k === 'laugh' ? 3 : 1); setTimeout(() => setBub((b) => { if (b[n]?.n !== tag) return b; const c = { ...b }; delete c[n]; return c }), 2500) }
  }), [world])
  useEffect(() => { // 60fps: simulate, move the camera, draw. Everything is positioned imperatively (no React re-render per frame).
    let raf, prev = performance.now(), tick = 0
    const loop = (now) => {
      raf = requestAnimationFrame(loop) // reschedule first so one bad frame can never kill the loop
      const dt = Math.min(0.05, (now - prev) / 1000); prev = now; tick += dt
      world.step(dt, now)
      const players = live.current.players, ids = players.map((p) => p.id)
      ids.forEach((id) => {
        const q = world.p[id], n = nodes.current[id]; if (!q || !n || !n.sprite) return
        const mv = q.moving, ph = now / 1000 * (q.sprint ? 17 : 11) + id.length
        const bob = mv ? Math.abs(Math.sin(ph)) : Math.sin(now / 700 + id.length) * 0.4
        const sy = mv ? 1 + Math.sin(ph * 2) * 0.07 : 1 + Math.sin(now / 700 + id.length) * 0.015, sx = 2 - sy
        n.root.style.transform = `translate(${q.dx}px, ${q.dy}px)`; n.root.style.zIndex = 100 + Math.round(q.dy)
        n.sprite.style.transform = `translateY(${-bob * 7}px) scale(${q.face * sx}, ${sy}) rotate(${mv ? Math.sin(ph) * 3 : 0}deg)`
        n.shadow.style.transform = `scale(${1 - bob * 0.18})`
      })
      // the camera frames the connected humans
      const humans = players.filter((p) => p.connected && !p.bot).map((p) => world.p[p.id]).filter(Boolean)
      const to = cameraTarget(humans.map((q) => ({ x: q.dx, y: q.dy })), over.current), k = 1 - Math.exp(-dt * 3), c = cam.current
      cam.current = clampCamera({ x: c.x + (to.x - c.x) * k, y: c.y + (to.y - c.y) * k, zoom: c.zoom + (to.zoom - c.zoom) * k })
      const { x, y, zoom } = cam.current, scale = zoom * 0.5
      if (layer.current) {
        layer.current.style.transform = `translate(${640 - x * scale}px, ${360 - y * scale}px) scale(${scale})`
        layer.current.style.setProperty('--k', (1 / scale).toFixed(3)) // name tags and signs keep their screen size
      }
      if (viewport.current) Object.assign(viewport.current.style, { left: `${(x - W / zoom / 2) / W * MW}px`, top: `${(y - H / zoom / 2) / H * MH}px`, width: `${MW / zoom}px`, height: `${MH / zoom}px` })
      ids.forEach((id) => { const q = world.p[id], d = dots.current[id]; if (q && d) d.style.transform = `translate(${q.dx / W * MW}px, ${q.dy / H * MH}px)` })
      if (tick > 0.15) { // district membership (also published so the host's phone can launch its games)
        tick = 0
        const m = world.portals(players.filter((p) => p.connected).map((p) => p.id))
        const key = JSON.stringify(m)
        if (key !== lastCount.current.k) { Object.keys(m).forEach((z) => { if (z !== 'plaza' && lastCount.current.m && !lastCount.current.m[z]) sfx.chime(2) }); lastCount.current = { k: key, m }; host.setPortals(m) }
      }
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [world, host])
  const on = v.players.filter((p) => p.connected).length
  const have = new Set(allGames().map((g) => g.id))
  return (
    <div className="valley relative overflow-hidden" style={{ width: 1280, height: 720, background: '#2d5a3a' }}>
      <div ref={layer} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, transformOrigin: '0 0', willChange: 'transform' }}>
        <img src={ASSET('openworld-map.jpg')} alt="" draggable={false} style={{ position: 'absolute', inset: 0, width: W, height: H, maxWidth: 'none' }} />
        {[0, 1, 2].map((i) => <div key={i} className="mist" style={{ left: W * 0.5 - 150 + i * 90, top: H * 0.50 - 50 + (i % 2) * 40, animationDelay: `${-i * 2.3}s` }} />)}
        {PARTICLES.map((s, i) => <div key={i} className={`vp vp-${s.kind}`} style={{ left: s.x, top: s.y, animationDuration: s.d + 's', animationDelay: s.dl + 's' }} />)}
        {ZONES.map((z) => {
          const cnt = (v.portals || {})[z.id]?.length || 0, hot = cnt > 0, games = z.games.filter((g) => have.has(g))
          return (
            <div key={z.id} className={`zone-sign ${hot ? 'hot' : ''}`} style={{ left: z.sign.x, top: z.sign.y, '--zc': z.color }}>
              <b>{z.icon} {t(z.zh, z.en)}{games.length > 0 && ` · ${games.length}${t('款游戏', ' games')}`}</b>
              {hot && <div className="zone-count">{cnt}/{on} {t('位玩家已到达', 'arrived')}</div>}
              {hot && games.length > 0 && <div style={{ fontSize: 13 }}>{games.slice(0, 7).map((g) => allGames().find((x) => x.id === g).icon).join(' ')}{games.length > 7 && ' …'}</div>}
            </div>)
        })}
        {v.players.map((p) => {
          const b = bubbles[p.id]
          return (
            <div key={p.id} ref={(el) => { if (el) nodes.current[p.id] = { root: el, sprite: el.querySelector('.wk-sprite'), shadow: el.querySelector('.wk-shadow') } }} className="walker" style={{ opacity: p.connected ? 1 : 0.4 }}>
              <div className="wk-shadow" />
              <div className="wk-sprite"><Avatar a={p.avatar} size={66} /></div>
              <div className="wk-name">{p.id === v.hostId && '👑 '}{p.name}</div>
              {b && <div className="wk-bubble" key={b.n}>{BUB[b.k]}</div>}
            </div>)
        })}
        {puffs.map((u) => <div key={u.id} className={u.kind === 'dust' ? 'dust' : 'sparkle'} style={{ left: u.x, top: u.y }}><i /><i /><i /></div>)}
      </div>
      <button onClick={toggle} className="cam-toggle">{overview ? t('🗺️ 全景视角', '🗺️ Overview') : t('🎥 跟随镜头', '🎥 Follow')}</button>
      <div className="signboard">
        <div className="cute text-lg leading-none" style={{ color: '#fff1c4' }}>{t('房间码', 'ROOM')}</div>
        <div className="flex gap-1 my-1 justify-center">{v.room.split('').map((c, i) => <span key={i} className="sign-tile cute">{c}</span>)}</div>
        <div className="sign-qr"><QRCodeSVG value={url} size={104} bgColor="#faf6ec" /></div>
        <div className="text-[11px] mt-1" style={{ color: '#fff1c4' }}>{t('📱 扫码加入', '📱 Scan to join')}</div>
      </div>
      <div className="minimap" style={{ width: MW, height: MH }}>
        <img src={ASSET('openworld-map.jpg')} alt="" draggable={false} />
        {ZONES.filter((z) => z.id !== 'plaza').map((z) => <span key={z.id} className="mm-pin" style={{ left: z.x / W * MW, top: z.y / H * MH, background: z.color }} />)}
        <div ref={viewport} className="mm-view" />
        {v.players.map((p, i) => <span key={p.id} ref={(el) => { dots.current[p.id] = el }} className="mm-dot" style={{ background: DOTS[i % DOTS.length] }} />)}
      </div>
      {wishes(v.votes, v.players).length > 0 && <div className="lobby-bar" style={{ bottom: 62 }}>
        <span className="font-black">🙋 {t('大家想玩', 'Wanted')}</span>
        {wishes(v.votes, v.players).slice(0, 4).map(({ game: g, who }) => <span key={g.id} className="flex items-center gap-1 font-bold"><GameIcon id={g.id} icon={g.icon} size={1.6} /> {t(g.zh, g.en)}{who.map((p) => <Avatar key={p.id} a={p.avatar} size={26} />)}</span>)}
      </div>}
      <div className="lobby-bar">
        <span className="cute text-2xl"><GameIcon id={game.id} icon={game.icon} /> {t(game.zh, game.en)}</span>
        <span className="opacity-80 text-sm">{t(`${on} 位玩家在线 · 走到区域选游戏`, `${on} online · walk into a district`)}</span>
      </div>
      {header}
    </div>
  )
}

export function RulesTV({ v, t, header }) {
  const list = v.players.filter((p) => v.game !== 'poker' || p.seat !== null), prev = useRef(0)
  useEffect(() => { if (v.ready.length > prev.current) sfx.pop(); if (list.length && v.ready.length === list.length) fx.burst('confetti', { x: 0.5, y: 0.6 }); prev.current = v.ready.length }, [v.ready.length]) // eslint-disable-line
  return (
    <div className="relative overflow-hidden" style={{ width: 1280, height: 720 }}>
      <NeonBackdrop count={10} />
      {header}
      <div className="relative z-[1] h-full pt-16 px-10 pb-6 flex gap-8">
        <div className="neon-card flex-1 p-7 overflow-hidden flex flex-col"><div className="mb-4"><span className="ribbon"><span className="cute text-4xl">📖 {t('游戏规则', 'How to Play')}</span></span></div><FitBox className="flex-1 min-h-0"><GameRules game={v.game} big /></FitBox></div>
        <div className="neon-card w-80 p-5 flex flex-col gap-3">
          <div className="cute text-3xl">{t('准备状态', 'Ready?')} <span className="text-amber-300">{v.ready.length}/{list.length}</span></div>
          {list.map((p) => { const r = v.ready.includes(p.id); return <div key={p.id} className="flex items-center gap-3"><Avatar a={p.avatar} size={52} /><span className="cute text-2xl truncate flex-1">{p.name}</span>{r ? <span key="y" className="join-pop text-4xl">✅</span> : <span className="opacity-60 text-3xl pulse-dots">⏳</span>}</div> })}
          <div className="mt-auto text-center opacity-80">{t('全员准备后，房主点「开始游戏」', 'Host taps Start once everyone is ready')}</div>
        </div>
      </div>
    </div>
  )
}
