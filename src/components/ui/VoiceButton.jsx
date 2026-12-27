import { useState } from 'react'
import { chip, chipStyle } from './PhoneDock'
import { Avatar } from '../art/Avatars'
import { UiIcon } from '../art/Art'

// The phone's voice button: join, see who is in, mute, leave.
export default function VoiceButton({ t, pub, me, state, voice }) {
  const [open, setOpen] = useState(false)
  const members = pub.voice || {}
  const inCall = pub.players.filter((p) => members[p.id])
  const join = async () => { setOpen(true); await voice()?.join() }
  const big = 'rounded-xl px-3 py-2 font-black text-sm flex-1'
  return (
    <>
      <button onClick={() => (state.on ? setOpen(!open) : join())} aria-expanded={open} className={chip} style={state.on ? { ...chipStyle, background: state.muted || state.listenOnly ? '#ffe39a' : '#8fe0b0' } : chipStyle}>
        {state.on ? (state.listenOnly ? '🎧' : state.muted ? '🔇' : '🎙️') : <UiIcon name="phone" size={1.5} />} {state.on ? t('通话中', 'In call') : inCall.length ? t('加入语音', 'Join voice') : t('语音', 'Voice')}{inCall.length > 0 && ` ${inCall.length}`}
      </button>
      {open && state.on && <>
        <button aria-label={t('关闭', 'Close')} onClick={() => setOpen(false)} className="fixed inset-0 cursor-default" />
        <div className="absolute right-2 top-full mt-1 w-72 rounded-2xl p-3 flex flex-col gap-2" style={{ background: '#faf6ec', color: '#24292e', border: '3px solid #24292e', boxShadow: '0 6px 0 rgba(0,0,0,.35)', textShadow: 'none' }}>
          <div className="font-black">{t('语音通话', 'Voice call')} · {inCall.length}</div>
          {inCall.map((p) => <div key={p.id} className="flex items-center gap-2 font-bold"><Avatar a={p.avatar} size={28} /><span className="flex-1 truncate">{p.name}{p.id === me.pid && ` (${t('我', 'me')})`}</span><span>{members[p.id].muted ? '🔇' : '🎙️'}</span></div>)}
          {state.listenOnly && <p className="text-xs font-bold">{t('麦克风没有打开，现在只能听。请在浏览器里允许麦克风后重新加入。', 'No microphone, so you can only listen. Allow it in the browser, then join again.')}</p>}
          <div className="flex gap-2">
            {!state.listenOnly && <button onClick={() => voice()?.setMuted(!state.muted)} className={big} style={{ background: '#efe7d4', border: '2px solid #24292e' }}>{state.muted ? t('打开麦克风', 'Unmute') : t('静音', 'Mute')}</button>}
            <button onClick={() => { voice()?.leave(); setOpen(false) }} className={`${big} text-white`} style={{ background: '#c8473a', border: '2px solid #24292e' }}>{t('挂断', 'Leave')}</button>
          </div>
          <p className="text-xs opacity-70">{t('在同一个房间请戴耳机，避免啸叫。', 'In the same room, wear earphones to avoid howling.')}</p>
        </div>
      </>}
    </>
  )
}
