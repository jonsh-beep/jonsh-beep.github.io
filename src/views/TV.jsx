import { useEffect, useMemo, useState } from 'react'
import { Host } from '../net/host'
import { LangToggle } from '../components'
import { LobbyTV } from './LobbyTV'
import TVScreen, { useTVShow, TVHeader } from './TVScreen'
import { useT } from '../i18n'
import { sfx, bgm, unlock, soundOn } from '../sfx'
import { unlockVoice, onLine, onVoice, voiceHealth, voiceMode, setVoiceMode } from '../utils/voiceModerator'
import { newVersionOut } from '../utils/version'
import { stopBgm, unlockBgm, installDuck, bgmState } from '../utils/bgmManager'
import SoundPill from '../components/ui/SoundPill'

export default function TV() {
  const host = useMemo(() => { const h = new Host(); if (import.meta.env.DEV) window.__host = h; return h }, [])
  const [v, setV] = useState(host.publicView())
  const { t, lang } = useT()
  useEffect(() => { setV(host.publicView()); return host.subscribe(setV) }, [host])
  useEffect(() => () => host.destroy(), [host])
  // ---- tell the host's phone whether the TV can be heard and is up to date; pass narration to phones that asked ----
  const [voiceH, setVoiceH] = useState(voiceHealth())
  useEffect(() => onVoice(() => setVoiceH(voiceHealth())), [])
  useEffect(() => onLine((l) => host.narrate(l)), [host])
  const [settled, setSettled] = useState(false)
  useEffect(() => { unlock(); unlockBgm(); const i = setTimeout(() => setSettled(true), 2000); return () => clearTimeout(i) }, []) // some browsers allow sound without a press
  const [newer, setNewer] = useState(false)
  useEffect(() => {
    const check = () => newVersionOut().then((n) => n && setNewer(true))
    check()
    const i = setInterval(check, 5 * 60000)
    document.addEventListener('visibilitychange', check)
    return () => { clearInterval(i); document.removeEventListener('visibilitychange', check) }
  }, [])
  const tvSound = voiceH === 'none' ? 'none' : voiceMode() === 'off' ? 'off' : settled && (voiceH === 'blocked' || !bgmState().unlocked || !soundOn()) ? 'blocked' : 'ok'
  useEffect(() => { host.setTvStatus({ sound: tvSound, update: newer }) }, [host, tvSound, newer])
  useEffect(() => {
    host.tvAct = (act) => { if (act === 'voiceOn') { setVoiceMode('auto'); host.emit() } else if (act === 'reload') location.reload() }
    return () => { host.tvAct = null }
  }, [host])
  const eggs = useTVShow(v, lang)
  useEffect(() => { installDuck(sfx); bgm.stop(); return () => stopBgm() }, [])
  useEffect(() => {
    const u = () => { unlock(); unlockBgm(); unlockVoice() }
    addEventListener('pointerdown', u); addEventListener('keydown', u); addEventListener('touchstart', u)
    return () => { removeEventListener('pointerdown', u); removeEventListener('keydown', u); removeEventListener('touchstart', u) }
  }, [])
  const url = `${location.origin}${location.pathname}#/play?room=${v.room}`
  const header = (
    <TVHeader v={v} t={t} banner={tvSound === 'blocked' && v.stage !== 'game' && <SoundPrompt t={t} />}>
      {v.status !== 'ready' && <span className="text-amber-300 text-sm">{t('连接中…', 'Connecting…')} {v.status.startsWith('error') && v.status}</span>}
      <button onClick={() => host.resetRoom()} className="px-3 py-1 rounded-full bg-white/10 text-sm">{t('重置', 'Reset')}</button>
      <SoundPill t={t} hosted={!!v.hostId} />
      {!v.hostId && <LangToggle />}
    </TVHeader>
  )
  return <TVScreen v={v} t={t} lang={lang} header={header} eggs={eggs} lobby={<LobbyTV v={v} t={t} url={url} header={header} host={host} />} />
}

export function SoundPrompt({ t }) {
  return <div className="absolute left-1/2 -translate-x-1/2 pointer-events-none whitespace-nowrap rounded-3xl px-8 py-3 cute text-3xl pop" style={{ top: 56, background: '#f4a261', color: '#24292e', border: '4px solid #24292e', textShadow: 'none' }}>🔊 {t('按一下遥控器「确认」键，开启声音', 'Press OK once on the remote for sound')}</div>
}
