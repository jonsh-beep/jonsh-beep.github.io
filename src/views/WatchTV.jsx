import { useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Client } from '../net/client'
import TVScreen, { useTVShow, TVHeader } from './TVScreen'
import NeonBackdrop from '../components/ui/NeonBackdrop'
import { Avatar } from '../components/art/Avatars'
import { GameIcon } from '../components/art/Art'
import SoundPill from '../components/ui/SoundPill'
import { allGames } from '../mini/registry'
import { useT } from '../i18n'
import { sfx, unlock } from '../sfx'
import { stopBgm, unlockBgm, installDuck } from '../utils/bgmManager'
import { unlockVoice, cancelAll, voiceMode, setVoiceMode } from '../utils/voiceModerator'

export const playUrl = (room) => `${location.origin}${location.pathname}#/play?room=${room}`

// The lobby on a second screen: the walking map lives on the host TV, so this shows who is in and what is next.
export function WatchLobby({ v, t, header }) {
  const g = allGames().find((x) => x.id === v.game) || allGames()[0]
  return (
    <div className="relative overflow-hidden" style={{ width: 1280, height: 720 }}>
      <NeonBackdrop count={10} />
      {header}
      <div className="relative z-[1] h-full pt-20 px-10 pb-8 flex gap-8">
        <div className="neon-card w-80 p-6 flex flex-col items-center gap-3">
          <div className="cute text-2xl">{t('房间码', 'Room')}</div>
          <div className="cute text-6xl text-amber-300 tracking-widest">{v.room}</div>
          <div className="rounded-2xl p-3" style={{ background: '#faf6ec' }}><QRCodeSVG value={playUrl(v.room)} size={180} bgColor="#faf6ec" /></div>
          <div>{t('📱 扫码加入', '📱 Scan to join')}</div>
        </div>
        <div className="neon-card flex-1 p-6 flex flex-col gap-4">
          <div className="cute text-4xl"><GameIcon id={g.id} icon={g.icon} size={1.6} /> {t(g.zh, g.en)}</div>
          <div className="grid grid-cols-3 gap-4 content-start">
            {v.players.map((p) => <div key={p.id} className="flex items-center gap-3" style={{ opacity: p.connected ? 1 : 0.4 }}><Avatar a={p.avatar} size={60} /><span className="cute text-2xl truncate">{p.id === v.hostId && '👑 '}{p.name}</span></div>)}
          </div>
          <div className="mt-auto opacity-80 text-xl">{t('等房主开始游戏…', 'Waiting for the host to start…')}</div>
        </div>
      </div>
    </div>
  )
}

function Show({ v, children }) {
  const { t, lang } = useT()
  const eggs = useTVShow(v, lang)
  const header = <TVHeader v={v} t={t}>{children}</TVHeader>
  return <TVScreen v={v} t={t} lang={lang} header={header} eggs={eggs} lobby={<WatchLobby v={v} t={t} header={header} />} />
}

// A second TV or computer, anywhere: #/tv?room=XXXX. It watches the room and is not a player.
export default function WatchTV({ room }) {
  const { t } = useT()
  const [d, setD] = useState({ conn: 'connecting', pub: null })
  useEffect(() => {
    const c = new Client(room, null, setD)
    installDuck(sfx)
    const press = () => { unlock(); unlockBgm(); unlockVoice() }
    press()
    const events = ['pointerdown', 'keydown', 'touchstart']
    events.forEach((e) => addEventListener(e, press))
    return () => { c.destroy(); events.forEach((e) => removeEventListener(e, press)); cancelAll(); stopBgm() }
  }, [room])
  if (!d.pub) return (
    <div className="h-full flex flex-col items-center justify-center gap-4 p-8 text-center text-2xl">
      <div className="cute text-4xl text-amber-300">{room}</div>
      <div>{d.tries >= 2 ? (d.why === 'room' ? t('找不到这个房间。请确认主电视已打开。', 'No such room. Check the main TV is on.') : t('这个网络挡住了连接。', 'This network is blocking the link.')) : t('正在连接房间…', 'Connecting to the room…')}</div>
    </div>
  )
  return <Show v={d.pub}><SoundPill t={t} hosted /></Show>
}

// The same picture on a phone, for a player who cannot see the TV. Turned sideways while the phone is upright.
export function PhoneBigScreen({ pub, t, onClose }) {
  const [size, setSize] = useState({ w: innerWidth, h: innerHeight })
  const [voice, setVoice] = useState(voiceMode() !== 'off')
  useEffect(() => {
    const f = () => setSize({ w: innerWidth, h: innerHeight })
    addEventListener('resize', f)
    return () => { removeEventListener('resize', f); cancelAll() }
  }, [])
  const upright = size.h > size.w
  const toggle = () => { setVoiceMode(voice ? 'off' : 'auto'); setVoice(!voice) }
  const b = 'rounded-full px-3 py-1 text-lg font-black'
  const look = { background: '#faf6ec', color: '#24292e', border: '3px solid #24292e' }
  return (
    <div className="fixed inset-0 z-[80]" style={{ background: '#1d3b40' }}>
      <div className="tvroot" style={upright ? { position: 'absolute', top: 0, left: size.w, width: size.h, height: size.w, transformOrigin: '0 0', transform: 'rotate(90deg)' } : { position: 'absolute', inset: 0 }}>
        <Show v={pub}>
          <button onClick={toggle} className={b} style={look}>{voice ? '🎙️' : '🔇'}</button>
          <button onClick={onClose} className={b} style={look}>✕ {t('返回', 'Back')}</button>
        </Show>
      </div>
    </div>
  )
}
