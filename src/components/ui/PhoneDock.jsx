import { useEffect, useState } from 'react'
import { bgmState, onBgm, setBgm, stopBgm, unlockBgm, pauseBgm, bgmFor, setBgmMuted, setBgmVolume, installDuck } from '../../utils/bgmManager'
import { sfx, isMuted, setMuted, unlock } from '../../sfx'
import { UiIcon } from '../art/Art'

// Background music on the phone: it starts with the first tap (browsers need one), follows the game, and rests with the screen off.
export function usePhoneMusic(game, stage) {
  useEffect(() => {
    if (localStorage.getItem('ph_bgm_vol') == null) setBgmVolume(0.3) // quieter than the TV to begin with
    installDuck(sfx)
    const tap = () => { unlock(); unlockBgm() }
    const vis = () => pauseBgm(document.visibilityState === 'hidden')
    addEventListener('pointerdown', tap)
    document.addEventListener('visibilitychange', vis)
    return () => { removeEventListener('pointerdown', tap); document.removeEventListener('visibilitychange', vis); stopBgm() }
  }, [])
  useEffect(() => { setBgm(bgmFor(game, stage === 'game' ? 'game' : 'lobby')) }, [game, stage])
}

export const chip = 'rounded-full px-3 py-1 text-sm font-black'
export const chipStyle = { background: 'rgba(250,246,236,.92)', color: '#24292e', border: '2px solid #24292e' }

// The phone's sound button (volume, mutes, narration). Other dock buttons are passed in as children.
export default function PhoneDock({ t, narrate, setNarrate, children }) {
  const [s, setS] = useState(bgmState())
  const [sfxMute, setSfxMute] = useState(isMuted())
  const [open, setOpen] = useState(false)
  useEffect(() => onBgm(() => setS(bgmState())), [])
  const row = 'w-full flex justify-between items-center rounded-xl px-3 py-2 font-black text-sm'
  const rowStyle = { background: '#efe7d4', border: '2px solid #24292e' }
  return (
    <div className="relative flex flex-wrap justify-end items-center gap-2 px-2 pt-1 z-30">
      {children}
      <button onClick={() => setOpen(!open)} aria-expanded={open} className={chip} style={chipStyle}><UiIcon name="flute" size={1.5} className={s.muted ? 'grayscale opacity-40' : ''} /> {t('声音', 'Sound')}</button>
      {open && <>
        <button aria-label={t('关闭', 'Close')} onClick={() => setOpen(false)} className="fixed inset-0 cursor-default" />
        <div className="absolute right-2 top-full mt-1 w-72 rounded-2xl p-3 flex flex-col gap-2" style={{ background: '#faf6ec', color: '#24292e', border: '3px solid #24292e', boxShadow: '0 6px 0 rgba(0,0,0,.35)', textShadow: 'none' }}>
          <label className="flex items-center gap-2 font-black text-sm">
            <span>{t('背景音乐', 'Music')}</span>
            <input type="range" min="0" max="100" value={s.muted ? 0 : Math.round(s.vol * 100)} onChange={(e) => { setBgmVolume(e.target.value / 100); if (s.muted) setBgmMuted(false) }} className="flex-1" style={{ accentColor: '#3d9970' }} />
            <span className="w-9 text-right">{s.muted ? 0 : Math.round(s.vol * 100)}%</span>
          </label>
          <button onClick={() => setBgmMuted(!s.muted)} className={row} style={rowStyle}><span>{t('背景音乐', 'Music')}</span><span>{s.muted ? t('已关 🔇', 'Off 🔇') : t('开 🎵', 'On 🎵')}</span></button>
          <button onClick={() => { setMuted(!sfxMute); setSfxMute(!sfxMute) }} className={row} style={rowStyle}><span>{t('音效', 'Sound effects')}</span><span>{sfxMute ? t('已关 🔇', 'Off 🔇') : t('开 🔔', 'On 🔔')}</span></button>
          <button onClick={() => setNarrate(!narrate)} className={row} style={rowStyle}><span>{t('手机播解说', 'Narrate on this phone')}</span><span>{narrate ? t('开 🎙️', 'On 🎙️') : t('关', 'Off')}</span></button>
          <p className="text-xs opacity-70">📺 {t('副电视：打开本网站，在「副电视」输入房间码。', 'Second TV: open this site and type the room code under “Second TV”.')}</p>
          <p className="text-xs opacity-70">{t('iPhone 的静音开关打开时听不到声音。', 'An iPhone with its silent switch on plays nothing.')}</p>
        </div>
      </>}
    </div>
  )
}
