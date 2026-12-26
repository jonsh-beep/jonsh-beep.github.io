import { useEffect, useMemo, useState } from 'react'
import { Client } from '../net/client'
import TVScreen, { useTVShow, TVHeader } from './TVScreen'
import SoundPill from '../components/ui/SoundPill'
import { LobbyTV } from './LobbyTV'
import { useT } from '../i18n'
import { sfx, unlock } from '../sfx'
import { stopBgm, unlockBgm, installDuck } from '../utils/bgmManager'
import { unlockVoice, cancelAll, voiceMode, setVoiceMode } from '../utils/voiceModerator'

export const playUrl = (room) => `${location.origin}${location.pathname}#/play?room=${room}`

// the same lobby as the host TV: the walking map, mirrored from it
function Show({ v, client, children }) {
  const { t, lang } = useT()
  const eggs = useTVShow(v, lang)
  const header = <TVHeader v={v} t={t}>{children}</TVHeader>
  const host = useMemo(() => ({ world: client.world, setPortals() {} }), [client])
  return <TVScreen v={v} t={t} lang={lang} header={header} eggs={eggs} lobby={<LobbyTV v={v} t={t} url={playUrl(v.room)} header={header} host={host} />} />
}

// A second TV or computer, anywhere: #/tv?room=XXXX. It watches the room and is not a player.
export default function WatchTV({ room }) {
  const { t } = useT()
  const [d, setD] = useState({ conn: 'connecting', pub: null })
  const [client, setClient] = useState(null)
  useEffect(() => {
    const c = new Client(room, null, setD)
    setClient(c)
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
  return <Show v={d.pub} client={client}><SoundPill t={t} hosted /></Show>
}

// The same picture on a phone, for a player who cannot see the TV. Turned sideways while the phone is upright.
export function PhoneBigScreen({ pub, client, t, onClose }) {
  const [size, setSize] = useState({ w: innerWidth, h: innerHeight })
  const [voice, setVoice] = useState(voiceMode() !== 'off')
  useEffect(() => {
    const f = () => setSize({ w: innerWidth, h: innerHeight })
    addEventListener('resize', f)
    return () => { removeEventListener('resize', f); cancelAll() }
  }, [])
  useEffect(() => { client.setMap(true); return () => client.setMap(false) }, [client])
  const upright = size.h > size.w
  const toggle = () => { setVoiceMode(voice ? 'off' : 'auto'); setVoice(!voice) }
  const b = 'rounded-full px-3 py-1 text-lg font-black'
  const look = { background: '#faf6ec', color: '#24292e', border: '3px solid #24292e' }
  return (
    <div className="fixed inset-0 z-[80]" style={{ background: '#1d3b40' }}>
      <div className="tvroot" style={upright ? { position: 'absolute', top: 0, left: size.w, width: size.h, height: size.w, transformOrigin: '0 0', transform: 'rotate(90deg)' } : { position: 'absolute', inset: 0 }}>
        <Show v={pub} client={client}>
          <button onClick={toggle} className={b} style={look}>{voice ? '🎙️' : '🔇'}</button>
          <button onClick={onClose} className={b} style={look}>✕ {t('返回', 'Back')}</button>
        </Show>
      </div>
    </div>
  )
}
