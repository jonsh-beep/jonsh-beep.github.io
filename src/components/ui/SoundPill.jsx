import { useEffect, useState } from 'react'
import { bgmState, onBgm, setBgmMuted, setBgmVolume, unlockBgm } from '../../utils/bgmManager'
import { voiceMode, setVoiceMode, unlockVoice } from '../../utils/voiceModerator'
import { isMuted, setMuted, unlock, soundOn } from '../../sfx'

// Floating Music + SFX control pill (TV only): independent mutes and a music volume slider.
export default function SoundPill({ t, hosted }) {
  const [s, setS] = useState(bgmState())
  const [sfxMute, setSfxMute] = useState(isMuted())
  const [, tick] = useState(0)
  useEffect(() => { const off = onBgm(() => setS(bgmState())); const i = setInterval(() => tick((x) => x + 1), 700); return () => { off(); clearInterval(i) } }, [])
  const on = s.unlocked && soundOn()
  if (!on) return <button onClick={() => { unlock(); unlockBgm(); unlockVoice() }} className="px-3 py-1 rounded-full text-sm font-black pulse-badge" style={{ background: '#f4a261', color: '#24292e', border: '2px solid #24292e' }}>{t('🔊 点击开启背景音乐', '🔊 Tap for Music')}</button>
  const B = ({ off, onClick, children, title }) => <button title={title} onClick={onClick} className="rounded-full w-7 h-7 flex items-center justify-center text-sm" style={{ background: off ? '#f4a261' : 'rgba(250,246,236,.9)', border: '2px solid #24292e', color: '#24292e' }}>{children}</button>
  return (
    <div className="flex items-center gap-1.5 rounded-full px-2 py-0.5" style={{ background: 'rgba(250,246,236,.92)', border: '2px solid #24292e', color: '#24292e' }}>
      <B off={s.muted} title="Music" onClick={() => setBgmMuted(!s.muted)}>{s.muted ? '🔇' : '🎵'}</B>
      <input type="range" min="0" max="100" value={Math.round(s.vol * 100)} onChange={(e) => { setBgmVolume(e.target.value / 100); if (s.muted) setBgmMuted(false) }} style={{ width: 70, accentColor: '#3d9970' }} aria-label="Music volume" />
      {!hosted && <select value={voiceMode()} onChange={(e) => { setVoiceMode(e.target.value); tick((x) => x + 1) }} title="Voice" style={{ background: 'transparent', fontWeight: 800, fontSize: 12, border: 'none', maxWidth: 92 }}>
        <option value="auto">🎙️ {t('跟随语言', 'Auto')}</option><option value="zh-f">{t('中文女声', 'Chinese (female)')}</option><option value="zh-m">{t('中文男声', 'Chinese (male)')}</option><option value="en">English</option><option value="off">{t('解说关', 'Voice off')}</option>
      </select>}
      <B off={sfxMute} title="SFX" onClick={() => { setMuted(!sfxMute); setSfxMute(!sfxMute) }}>{sfxMute ? '🔇' : '🔔'}</B>
    </div>
  )
}
