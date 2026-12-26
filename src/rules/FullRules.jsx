// A game's rules on a phone: its short how-to-play first, then the full reference.
import { useRef } from 'react'
import { useT } from '../i18n'
import { DETAILS } from './details'

const PARTS = [['play', '📖', '玩法', 'Play'], ['win', '🏆', '怎么赢', 'Winning'], ['items', '🧩', '每样东西', 'Every item'], ['hidden', '🤫', '隐藏规则', 'Fine print']]

export default function FullRules({ game, children }) {
  const { t } = useT()
  const refs = useRef({})
  const d = DETAILS[game]
  if (!d) return children
  const to = (k) => refs.current[k]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  const part = (k) => (el) => { refs.current[k] = el }
  const title = ([, icon, zh, en]) => <h3 className="cute text-xl text-amber-300">{icon} {t(zh, en)}</h3>
  const list = (rows) => <ul className="flex flex-col gap-2">{rows.map(([zh, en], i) => <li key={i} className="flex gap-2 leading-snug"><span aria-hidden>•</span><span>{t(zh, en)}</span></li>)}</ul>
  return (
    <div className="flex flex-col gap-5 text-left">
      <nav className="grid grid-cols-4 gap-1">
        {PARTS.map(([k, icon, zh, en]) => <button key={k} type="button" onClick={(e) => { e.stopPropagation(); to(k) }} className="rounded-xl bg-white/15 py-1 text-xs font-black leading-tight">{icon}<br />{t(zh, en)}</button>)}
      </nav>
      <section ref={part('play')} className="flex flex-col gap-2">{title(PARTS[0])}{children}</section>
      <section ref={part('win')} className="flex flex-col gap-2 text-base">{title(PARTS[1])}{list(d.win)}</section>
      <section ref={part('items')} className="flex flex-col gap-2 text-base">{title(PARTS[2])}
        {d.items.map((it, i) => it.length === 2
          ? <h4 key={i} className="font-black mt-2 border-b border-white/20">{t(it[0], it[1])}</h4>
          : <div key={i} className="rounded-xl bg-white/10 px-3 py-2 leading-snug"><div className="font-black">{t(it[0], it[1])}</div><div className="opacity-90">{t(it[2], it[3])}</div></div>)}
      </section>
      <section ref={part('hidden')} className="flex flex-col gap-2 text-base">{title(PARTS[3])}{list(d.hidden)}</section>
    </div>
  )
}
