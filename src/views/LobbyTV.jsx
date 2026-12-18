import { useEffect, useRef } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import NeonBackdrop from '../components/ui/NeonBackdrop'
import { Avatar } from '../components/art/Avatars'
import { fx } from '../components/ui/ParticleOverlay'
import { sfx } from '../utils/soundEngine'
import { GameRules } from '../components'
import { allGames } from '../mini/registry'

const Crown = () => <svg viewBox="0 0 40 30" width="34" height="26"><defs><linearGradient id="cr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff3a3" /><stop offset="1" stopColor="#f5a30b" /></linearGradient></defs><path d="M3 26 L6 8 L15 17 L20 3 L25 17 L34 8 L37 26Z" fill="url(#cr)" stroke="#2b1450" strokeWidth="2.4" strokeLinejoin="round" /><circle cx="20" cy="3.5" r="2.4" fill="#ff4fa3" stroke="#2b1450" strokeWidth="1.5" /></svg>

export function LobbyTV({ v, t, url, header }) {
  const seen = useRef(null), game = allGames().find((x) => x.id === v.game) || allGames()[0]
  useEffect(() => { // join chime + confetti when someone new scans in
    const ids = v.players.map((p) => p.id)
    if (seen.current && ids.some((i) => !seen.current.includes(i))) { sfx.join(); fx.burst('confetti', { x: 0.72, y: 0.4 }) }
    seen.current = ids
  }, [v.players.length]) // eslint-disable-line
  return (
    <div className="relative overflow-hidden" style={{ width: 1280, height: 720 }}>
      <NeonBackdrop />
      {header}
      <div className="relative z-[1] h-full pt-16 px-10 pb-6 flex gap-9 items-center">
        <div className="neon-card w-[36%] py-6 px-5 flex flex-col items-center gap-4">
          <div className="cute text-2xl opacity-90 tracking-widest">{t('房间码', 'ROOM CODE')}</div>
          <div className="flex gap-2">{v.room.split('').map((c, i) => <div key={i} className="code-tile cute" style={{ animationDelay: i * 0.25 + 's' }}>{c}</div>)}</div>
          <div className="qr-ring mt-2"><QRCodeSVG value={url} size={250} /></div>
          <div className="opacity-85 text-center text-lg leading-snug">{t('📱 用手机扫码加入', '📱 Scan to join with your phone')}<br /><span className="opacity-70 text-base">{t('建议同一个 Wi‑Fi', 'Same Wi‑Fi works best')}</span></div>
        </div>
        <div className="flex-1 flex flex-col h-full justify-center gap-4 min-w-0">
          <div><span className="ribbon"><span className="cute text-4xl">{game.icon} {t(game.zh, game.en)}</span></span></div>
          <div className="flex items-end gap-3"><h2 className="cute text-5xl neon-text" style={{ color: '#7cffb2' }}>{t('玩家', 'Players')}</h2><span className="cute text-6xl text-amber-300 leading-none">{v.players.length}</span></div>
          <div className="grid grid-cols-3 gap-4 content-start" style={{ minHeight: 330 }}>
            {v.players.map((p) => (
              <div key={p.id} className={`join-pop neon-card !rounded-3xl p-3 flex flex-col items-center gap-1 relative ${p.connected ? '' : 'opacity-45'}`}>
                {p.id === v.hostId && <div className="absolute -top-3 -right-2 bob"><Crown /></div>}
                <Avatar a={p.avatar} size={92} />
                <div className="cute text-2xl truncate max-w-full">{p.name}</div>
                <div className="text-sm opacity-80">{v.game === 'poker' && p.seat !== null ? `${t('座位', 'Seat')} ${p.seat + 1} · ${p.stack}` : p.connected ? <span className="text-emerald-300">● {t('在线', 'Online')}</span> : t('离线', 'Offline')}</div>
              </div>
            ))}
            {!v.players.length && <div className="col-span-3 cute text-3xl opacity-70 pulse-dots">🐣 {t('等小伙伴们扫码', 'Waiting for friends to scan')}</div>}
          </div>
          <div className="text-lg opacity-80">{t('👑 房主在手机上选游戏、设置并开始', '👑 The host picks the game and starts from their phone')}</div>
        </div>
      </div>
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
        <div className="neon-card flex-1 p-7 overflow-hidden"><div className="mb-4"><span className="ribbon"><span className="cute text-4xl">📖 {t('游戏规则', 'How to Play')}</span></span></div><GameRules game={v.game} big /></div>
        <div className="neon-card w-80 p-5 flex flex-col gap-3">
          <div className="cute text-3xl">{t('准备状态', 'Ready?')} <span className="text-amber-300">{v.ready.length}/{list.length}</span></div>
          {list.map((p) => { const r = v.ready.includes(p.id); return <div key={p.id} className="flex items-center gap-3"><Avatar a={p.avatar} size={52} /><span className="cute text-2xl truncate flex-1">{p.name}</span>{r ? <span key="y" className="join-pop text-4xl">✅</span> : <span className="opacity-60 text-3xl pulse-dots">⏳</span>}</div> })}
          <div className="mt-auto text-center opacity-80">{t('全员准备后，房主点「开始游戏」', 'Host taps Start once everyone is ready')}</div>
        </div>
      </div>
    </div>
  )
}
