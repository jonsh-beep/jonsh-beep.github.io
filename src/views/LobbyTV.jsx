import { useEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import NeonBackdrop from '../components/ui/NeonBackdrop'
import { Avatar } from '../components/art/Avatars'
import { fx } from '../components/ui/ParticleOverlay'
import { sfx } from '../utils/soundEngine'
import { GameRules, FitBox } from '../components'
import { wishes } from './GamePicker'
import { allGames } from '../mini/registry'
import { PORTALS } from '../net/world'

const Crown = () => <svg viewBox="0 0 40 30" width="34" height="26"><defs><linearGradient id="cr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff3a3" /><stop offset="1" stopColor="#f5a30b" /></linearGradient></defs><path d="M3 26 L6 8 L15 17 L20 3 L25 17 L34 8 L37 26Z" fill="url(#cr)" stroke="#2b1450" strokeWidth="2.4" strokeLinejoin="round" /><circle cx="20" cy="3.5" r="2.4" fill="#ff4fa3" stroke="#2b1450" strokeWidth="1.5" /></svg>

const ASSET = (f) => `${import.meta.env?.BASE_URL || './'}assets/${f}`
const BUB = { wave: '👋 你好呀~', heart: '❤️', laugh: '😂 哈哈哈' }
const LEAVES = Array.from({ length: 12 }, (_, i) => ({ l: (i * 83 + 9) % 100, d: 16 + (i % 5) * 4, dl: -((i * 3.1) % 20), s: 12 + (i % 3) * 6, c: ['#8fd08a', '#b9e08a', '#6fbf7a', '#f2d58a'][i % 4] }))
const PARTS = Array.from({ length: 16 }, (_, i) => ({ l: 71 + ((i * 13) % 24), t: 12 + ((i * 7) % 26), d: 2 + (i % 4), dl: -((i * 0.9) % 4) }))

export function LobbyTV({ v, t, url, header, host }) {
  const world = host.world, nodes = useRef({}), live = useRef(v), game = allGames().find((x) => x.id === v.game) || allGames()[0]
  const [bubbles, setBub] = useState({}), [puffs, setPuffs] = useState([])
  live.current = v
  if (import.meta.env.DEV) window.__lobby = { nodes, live }
  const seen = useRef(null), lastCount = useRef({})
  useEffect(() => { // chime + confetti when a new friend scans in
    const ids = v.players.map((p) => p.id)
    if (seen.current && ids.some((i) => !seen.current.includes(i))) { sfx.join(); fx.burst('confetti', { x: 0.5, y: 0.5 }) }
    seen.current = ids
  }, [v.players.length]) // eslint-disable-line
  useEffect(() => world.on((kind, d) => {
    if (kind === 'dust') { const id = Math.random(); setPuffs((a) => [...a.slice(-14), { id, x: d.x, y: d.y }]); setTimeout(() => setPuffs((a) => a.filter((p) => p.id !== id)), 650); sfx.pop() }
    if (kind === 'emote') { const n = d.pid, tag = Math.random(); setBub((b) => ({ ...b, [n]: { k: d.k, n: tag } })); sfx.chime(d.k === 'heart' ? 5 : d.k === 'laugh' ? 3 : 1); setTimeout(() => setBub((b) => { if (b[n]?.n !== tag) return b; const c = { ...b }; delete c[n]; return c }), 2500) }
  }), [world])
  useEffect(() => { // 60fps: simulate + draw. Characters are positioned imperatively (no React re-render per frame).
    let raf, prev = performance.now(), tick = 0
    const loop = (now) => {
      raf = requestAnimationFrame(loop) // reschedule first so one bad frame can never kill the loop
      const dt = Math.min(0.05, (now - prev) / 1000); prev = now; tick += dt
      world.step(dt, now)
      const ids = live.current.players.map((p) => p.id)
      ids.forEach((id) => {
        const q = world.p[id], n = nodes.current[id]; if (!q || !n || !n.sprite) return
        const mv = q.moving, ph = now / 1000 * (now < q.dashUntil ? 20 : 11) + id.length
        const bob = mv ? Math.abs(Math.sin(ph)) : Math.sin(now / 700 + id.length) * 0.4
        const sy = mv ? 1 + Math.sin(ph * 2) * 0.07 : 1 + Math.sin(now / 700 + id.length) * 0.015, sx = 2 - sy
        n.root.style.transform = `translate(${q.dx}px, ${q.dy}px)`; n.root.style.zIndex = Math.round(q.dy)
        n.sprite.style.transform = `translateY(${-bob * 7}px) scale(${q.face * sx}, ${sy}) rotate(${mv ? Math.sin(ph) * 3 : 0}deg)`
        n.shadow.style.transform = `scale(${1 - bob * 0.18})`
      })
      if (tick > 0.15) { // portal membership (also published so the host's phone can launch it)
        tick = 0
        const m = world.portals(ids.filter((id) => live.current.players.find((p) => p.id === id)?.connected))
        const key = JSON.stringify(m)
        if (key !== lastCount.current.k) { Object.keys(m).forEach((k) => { if (!lastCount.current.m?.[k]) sfx.chime(2) }); lastCount.current = { k: key, m }; host.setPortals(m) }
      }
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [world, host])
  const on = v.players.filter((p) => p.connected).length
  return (
    <div className="relative overflow-hidden" style={{ width: 1280, height: 720, background: '#2d5a3a' }}>
      <img src={ASSET('village-map.webp')} alt="" draggable={false} style={{ position: 'absolute', inset: 0, width: 1280, height: 720 }} />
      {LEAVES.map((s, i) => <div key={i} className="nb-leaf" style={{ left: s.l + '%', width: s.s, height: s.s * 0.55, background: s.c, animationDuration: s.d + 's', animationDelay: s.dl + 's', zIndex: 900 }} />)}
      {PARTS.map((s, i) => <div key={'p' + i} className="pond-spark" style={{ left: s.l + '%', top: s.t + '%', animationDuration: s.d + 's', animationDelay: s.dl + 's' }} />)}
      {PORTALS.map((P) => {
        const here = (v.portals || {})[P.id] || [], hot = here.length > 0, cnt = here.length
        return (
          <div key={P.id} style={{ position: 'absolute', left: P.x, top: P.y, zIndex: 5 }}>
            <div className={`portal-ring ${hot ? 'hot' : ''}`} style={{ '--pc': P.color }} />
            <div className="portal-label" style={{ background: hot ? '#fff1b8' : '#faf6ec', borderColor: hot ? '#f4a261' : '#24292e', transform: `translate(-50%, -100%) scale(${hot ? 1.1 : 1})` }}>
              <b>{P.icon} {t(P.zh, P.en)}</b>
              {hot && <div className="portal-count">{cnt}/{on} {t('位玩家已进入', 'players inside')}</div>}
              {hot && P.games.length > 0 && <div className="text-[11px] opacity-70">{P.games.slice(0, 6).map((g) => allGames().find((x) => x.id === g)?.icon).join(' ')}</div>}
            </div>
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
      {puffs.map((u) => <div key={u.id} className="dust" style={{ left: u.x, top: u.y }}><i /><i /><i /></div>)}
      <div className="signboard">
        <div className="cute text-lg leading-none" style={{ color: '#fff1c4' }}>{t('房间码', 'ROOM')}</div>
        <div className="flex gap-1 my-1 justify-center">{v.room.split('').map((c, i) => <span key={i} className="sign-tile cute">{c}</span>)}</div>
        <div className="sign-qr"><QRCodeSVG value={url} size={104} bgColor="#faf6ec" /></div>
        <div className="text-[11px] mt-1" style={{ color: '#fff1c4' }}>{t('📱 扫码加入', '📱 Scan to join')}</div>
      </div>
      {wishes(v.votes, v.players).length > 0 && <div className="lobby-bar" style={{ bottom: 62 }}>
        <span className="font-black">🙋 {t('大家想玩', 'Wanted')}</span>
        {wishes(v.votes, v.players).slice(0, 4).map(({ game: g, who }) => <span key={g.id} className="flex items-center gap-1 font-bold">{g.icon} {t(g.zh, g.en)}{who.map((p) => <Avatar key={p.id} a={p.avatar} size={26} />)}</span>)}
      </div>}
      <div className="lobby-bar">
        <span className="cute text-2xl">{game.icon} {t(game.zh, game.en)}</span>
        <span className="opacity-80 text-sm">{t(`${on} 位玩家在线 · 走进传送门选游戏 · 房主在手机上开始`, `${on} online · walk into a portal · host starts from phone`)}</span>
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
