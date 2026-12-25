import { useEffect, useRef } from 'react'
import { Avatar } from '../components/art/Avatars'
import { GameIcon } from '../components/art/Art'
import { say } from '../utils/voiceModerator'
import { secs } from './ui'

export const INK = '#24292e'
export const fill = (s, e, name) => s.replace('{a}', e.a ? name(e.a) : '').replace('{b}', e.b ? name(e.b) : '')

// the TV moderator reads out each new event marked `voice`
export function useModerator(events, name) {
  const last = useRef(0)
  useEffect(() => {
    const fresh = events.filter((e) => e.seq > last.current)
    if (!fresh.length) return
    last.current = fresh.at(-1).seq
    for (const e of fresh.filter((x) => x.voice).slice(-2)) say(fill(e.zh, e, name), fill(e.en, e, name), { priority: 1 })
  }, [events, name])
}

// slim, content-sized column on the right of the TV; boards stay left of x=1015
export function Panel({ id, icon, title, children }) {
  return (
    <div className="tvpanel absolute p-3" style={{ left: 1025, top: 64, width: 240, maxHeight: 640, overflow: 'hidden' }}>
      <div className="cute text-xl mb-1"><GameIcon id={id} icon={icon} /> {title}</div>
      {children}
    </div>
  )
}

export function Ranking({ order, scores, by, unit = '' }) {
  return order.slice().sort((a, b) => scores[b] - scores[a]).map((p) => (
    <div key={p} className="flex items-center gap-1.5 text-base font-black leading-7"><Avatar a={by[p]?.avatar} size={24} /><span className="truncate flex-1">{by[p]?.name}</span><span>{scores[p]}{unit}</span></div>
  ))
}

export function Feed({ events, name, t, n = 4 }) {
  return (
    <div className="mt-2 flex flex-col gap-1 text-sm font-bold border-t-2 border-black/20 pt-1">
      {events.slice(-n).reverse().map((e, i) => <div key={e.seq} style={{ opacity: i ? 0.65 : 1 }}>{fill(t(e.zh, e.en), e, name)}</div>)}
    </div>
  )
}

// centred headline above the board
export function Headline({ children, deadline, top = 66, left = 0, width = 1010 }) {
  return (
    <div className="absolute text-center cute text-3xl" style={{ left, width, top }}>
      {children}{deadline ? <span className="text-amber-300"> ⏱ {secs(deadline)}</span> : null}
    </div>
  )
}

export const PhoneHead = ({ left, right, deadline }) => (
  <div className="flex justify-between items-center gap-2 font-black text-sm">
    <span>{left}</span>{deadline ? <span className="text-amber-300">⏱ {secs(deadline)}s</span> : null}<span>{right}</span>
  </div>
)
export const Note = ({ children, hot }) => <div className={`text-center ${hot ? 'cute text-xl text-amber-300 pop' : 'opacity-85'}`}>{children}</div>
