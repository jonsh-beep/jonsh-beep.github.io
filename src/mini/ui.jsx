import { useEffect, useRef, useState } from 'react'
import { useT } from '../i18n'
import { Avatar } from '../components/art/Avatars'
// Small shared pieces for the mini games
export const secs = (deadline) => (deadline ? Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) : 0)
export const byIdOf = (players) => Object.fromEntries(players.map((p) => [p.id, p]))

export function Scores({ order, scores, players, highlight = null, gain = null, tv = false, unit = '' }) {
  const { t } = useT(), by = byIdOf(players)
  return (
    <div className={tv ? '' : 'rounded-2xl bg-white/10 p-2 mt-auto'}>
      <div className={tv ? 'cute text-2xl mb-2' : 'font-bold text-sm mb-1'}>🏆 {tv ? t('积分榜', 'Scores') : t('积分 Scores', 'Scores')}</div>
      {[...order].sort((a, b) => scores[b] - scores[a]).map((id) => (
        <div key={id} className={`flex items-center gap-2 ${tv ? 'rounded-2xl px-2 py-1.5 mb-1 text-lg' : 'text-sm'} ${id === highlight ? 'bg-amber-300/20' : ''}`}>
          <Avatar a={by[id]?.avatar} size={tv ? 36 : 24} /><span className="font-extrabold truncate flex-1">{by[id]?.name}</span>
          {gain && gain[id] != null && gain[id] !== 0 && <span className="text-emerald-300 font-black">{gain[id] > 0 ? '+' : ''}{gain[id]}</span>}
          <span className="font-black">{scores[id]}{unit}</span>
        </div>
      ))}
    </div>
  )
}

export function TVPanel({ children, tall = false }) {
  return <div className="tvpanel absolute p-4 overflow-hidden" style={{ left: 930, top: 64, width: 335, maxHeight: 640, ...(tall && { height: 640 }) }}>{children}</div>
}

export function PlayerGrid({ players, ids, onPick, picked = null, disabled = false, cols = 2, skip = [] }) {
  const by = byIdOf(players)
  return (
    <div className={`grid gap-2 ${cols === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
      {ids.map((id) => (
        <button key={id} disabled={disabled || skip.includes(id)} onClick={() => onPick(id)} className={`rounded-2xl py-3 px-2 font-black border-4 ${picked === id ? 'bg-amber-400 text-[#35165f] border-white' : 'bg-white/15 border-transparent'} ${skip.includes(id) ? 'opacity-40' : ''}`}>
          <div className="flex justify-center"><Avatar a={by[id]?.avatar} size={44} /></div><div className="truncate text-sm">{by[id]?.name}</div>
        </button>
      ))}
    </div>
  )
}
export const Spectator = ({ t }) => <div className="flex-1 flex items-center justify-center opacity-70 p-6 text-center">{t('这局你是围观群众～', 'Spectating this game.')}</div>
export const RulesBox = ({ big, children }) => <div className={`flex flex-col ${big ? 'text-2xl gap-4' : 'text-base gap-3'}`}>{children}</div>
// Rules are authored as "中文 / English"; show only the active language so pages stay short.
const pickLang = (str, lang) => {
  if (typeof str !== 'string') return str
  const i = str.search(/ \/ (?=[A-Za-z0-9"'“(⚡🚕🎲])/)
  if (i < 0 || !/[\u4e00-\u9fff]/.test(str.slice(0, i))) return str
  return lang === 'zh' ? str.slice(0, i) : str.slice(i + 3)
}
export const R = ({ k, children }) => {
  const { lang } = useT()
  const kk = typeof k === 'string' && /^[\u4e00-\u9fff]+ [A-Za-z]/.test(k) ? (lang === 'zh' ? k.split(' ')[0] : k.split(' ').slice(1).join(' ')) : k
  return <div><b className="text-amber-300">{kk}</b>{lang === 'zh' ? '：' : ': '}{pickLang(children, lang)}</div>
}

export const cardUrl = (n) => `${import.meta.env?.BASE_URL || './'}assets/cards/${n}.webp`
export const CardImg = ({ n, w = 64, h, dead, style }) => <img src={cardUrl(n)} alt="" draggable={false} style={{ width: w, height: h, maxWidth: 'none', borderRadius: Math.round(w * .07), boxShadow: '0 3px 6px rgba(0,0,0,.4)', filter: dead ? 'grayscale(1) brightness(.6)' : 'none', ...style }} />

// a player as character art + name (never the raw emoji key)
export const Who = ({ p, size = '1.3em' }) => (p ? <span className="whitespace-nowrap"><Avatar a={p.avatar} size={size} /> {p.name}</span> : '?')
export const Faces = ({ ids, by, size = '1.3em' }) => ids.map((id) => <Avatar key={id} a={by[id]?.avatar} size={size} />)

// Phone screens that fit: one section at a time, with the turn's buttons pinned where the thumb is.
export const PhoneTabs = ({ tabs, value, onChange }) => (
  <div role="tablist" className="sticky top-0 z-10 flex gap-1 rounded-2xl p-1 shrink-0" style={{ background: '#16393d', textShadow: 'none' }}>
    {tabs.map(([k, label]) => (
      <button key={k} type="button" role="tab" aria-selected={value === k} onClick={() => onChange(k)} className="flex-1 min-w-0 rounded-xl py-1.5 text-sm font-black leading-tight" style={{ background: value === k ? '#ffe39a' : 'transparent', color: value === k ? '#24292e' : '#fff', border: `2px solid ${value === k ? '#24292e' : 'transparent'}` }}>{label}</button>
    ))}
  </div>
)
// The box that pops up at the bottom when this player has something to do. It never covers the page:
// the page above it scrolls on its own.
// `tall` lets it take whatever height the turn needs, squeezing the page above instead of cutting itself off.
export const ActionDock = ({ children, tall = false }) => (
  <div className={`action-dock ${tall ? 'min-h-0' : 'shrink-0'} flex flex-col gap-2 px-3 pt-2 pb-3 rounded-t-3xl overflow-auto`} style={{ maxHeight: tall ? '100%' : '62%', background: '#faf6ec', color: '#24292e', borderTop: '3px solid #e07b00', boxShadow: '0 -4px 12px rgba(0,0,0,.35)', textShadow: 'none' }}>{children}</div>
)
// Press and hold to confirm: for the moves that should not happen by a stray tap.
export function Hold({ onDone, className = '', children, ms = 700 }) {
  const [on, setOn] = useState(false)
  const timer = useRef(null)
  const stop = () => { clearTimeout(timer.current); setOn(false) }
  useEffect(() => () => clearTimeout(timer.current), [])
  const start = () => { stop(); setOn(true); timer.current = setTimeout(() => { setOn(false); onDone() }, ms) }
  return (
    <button type="button" onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) onDone() }} className={`btn relative shrink-0 overflow-hidden touch-none select-none ${className}`}>
      <span className="absolute inset-y-0 left-0" style={{ background: 'rgba(0,0,0,.28)', width: on ? '100%' : 0, transition: on ? `width ${ms}ms linear` : 'none' }} />
      <span className="relative">{children}</span>
    </button>
  )
}
