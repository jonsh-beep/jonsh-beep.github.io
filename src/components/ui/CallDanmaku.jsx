// 弹幕: when someone starts or joins the voice call, a few bullet comments fly across the screen so the others join too.
import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../art/Avatars'

const QUIET = 30000 // a phone that drops and reconnects should not announce itself again and again

// who has just arrived: ids in the call now that were not there before (and have not been announced lately)
export function newCallers(before, now, told, at, me) {
  return now.filter((id) => !before.has(id) && id !== me && !(at - told.get(id) < QUIET))
}

export default function CallDanmaku({ voice, players, me = null, t, onJoin }) {
  const [shots, setShots] = useState([])
  const seen = useRef(null), told = useRef(new Map()), next = useRef(0)
  const key = Object.keys(voice || {}).sort().join()
  useEffect(() => {
    const now = key ? key.split(',') : []
    // whoever was already talking when this screen opened is not news
    if (!seen.current) { seen.current = new Set(now); return }
    const at = Date.now(), fresh = newCallers(seen.current, now, told.current, at, me)
    seen.current = new Set(now)
    if (!fresh.length) return
    fresh.forEach((id) => told.current.set(id, at))
    setShots((s) => [...s, ...fresh.map((id) => ({ n: ++next.current, id }))].slice(-3))
  }, [key, me])
  useEffect(() => {
    if (!shots.length) return
    const i = setTimeout(() => setShots((s) => s.slice(1)), 9500)
    return () => clearTimeout(i)
  }, [shots])

  if (!shots.length) return null
  return (
    <div className="dm-layer" aria-live="polite">
      {shots.map((s, row) => {
        const who = players.find((p) => p.id === s.id)
        const name = who?.name || '?'
        const Tag = onJoin ? 'button' : 'div'
        return (
          <div key={s.n}>
            <Tag className="dm-shot dm-main" style={{ top: `${row * 30}%` }} onClick={onJoin}>
              <Avatar a={who?.avatar} size="1.7em" />
              <span>📞 {t(`${name} 加入语音啦`, `${name} joined the call`)}</span>
              <b>Join the Call!</b>
            </Tag>
            <div className="dm-shot dm-echo" aria-hidden style={{ top: `${row * 30 + 13}%`, animationDelay: '1s' }}>🎙️ Join the Call</div>
            <div className="dm-shot dm-echo" aria-hidden style={{ top: `${row * 30 + 23}%`, animationDelay: '2.1s' }}>{t('快来一起聊！', 'Come and chat!')}</div>
          </div>
        )
      })}
    </div>
  )
}
