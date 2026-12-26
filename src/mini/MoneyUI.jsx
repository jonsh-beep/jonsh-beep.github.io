// The ranking table and the history lines every money game shows, in the same shape as the night market.
import { Avatar } from '../components/art/Avatars'
import { KEEP } from './money'

const INK = '#24292e'
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '·')
const tone = (n) => (n > 0 ? '#1f7a4d' : n < 0 ? '#c0392b' : 'rgba(36,41,46,.45)')
const rounds = (book) => [...new Set(book.map((e) => e.r))].sort((a, b) => a - b).slice(-KEEP)
const gain = (book, p, r) => book.reduce((a, e) => a + (e.p === p && e.r === r && !e.flow ? e.n : 0), 0)

// rank · player · change in each of the last rounds · total
export function MoneyTable({ order, total, book = [], by, t, extra, why = true, lines = 8, label = (r) => t(`第${r}轮`, `R${r}`) }) {
  const cols = rounds(book.filter((e) => !e.flow))
  const ranked = [...order].sort((a, b) => total[b] - total[a])
  const recent = why ? [...book].reverse().slice(0, lines) : []
  return (
    <div className="flex flex-col gap-1" style={{ textShadow: 'none' }}>
      {cols.length > 0 && <div className="flex items-center text-xs font-black opacity-60"><span className="flex-1">{t('排名', 'Rank')}</span>{cols.map((r) => <span key={r} className="w-10 text-right">{label(r)}</span>)}<span className="w-11 text-right">{t('总额', 'Total')}</span></div>}
      {ranked.map((p, i) => (
        <div key={p} className="flex items-center gap-1 text-base">
          <b className="w-5 shrink-0 text-center">{['🥇', '🥈', '🥉'][i] || i + 1}</b><Avatar a={by[p]?.avatar} size={22} />
          <b className="flex-1 min-w-0 truncate">{by[p]?.name}{extra?.(p)}</b>
          {cols.map((r) => <span key={r} className="w-10 text-right text-xs font-black" style={{ color: tone(gain(book, p, r)) }}>{signed(gain(book, p, r))}</span>)}
          <b className="w-11 text-right text-base">{total[p]}</b>
        </div>
      ))}
      <MoneyLines book={recent} by={by} t={t} label={label} />
    </div>
  )
}

// who gained or lost and why, newest first
export function MoneyLines({ book = [], by, t, lines = 8, label = (r) => t(`第${r}轮`, `R${r}`), short = false }) {
  const list = [...book].slice(0, lines)
  if (!list.length) return null
  return (
    <div className="mt-1 pt-1 flex flex-col gap-0.5 overflow-hidden" style={{ borderTop: '1px solid rgba(36,41,46,.2)', textShadow: 'none' }}>
      {list.map((e, i) => <div key={i} className="flex items-center gap-1 text-sm leading-5">{!short && <span className="opacity-60 shrink-0">{label(e.r)}</span>}<Avatar a={by[e.p]?.avatar} size={18} /><span className="flex-1 min-w-0 truncate">{t(...e.why)}</span><b style={{ color: tone(e.n) }}>{signed(e.n)}</b></div>)}
    </div>
  )
}

// the phone: only my own lines, newest first
export function MyMoney({ book = [], t, label = (r) => t(`第${r}轮`, `R${r}`) }) {
  return (
    <div className="rounded-2xl p-2 text-sm shrink-0" style={{ background: '#faf6ec', color: INK, border: `2px solid ${INK}`, textShadow: 'none' }}>
      <div className="font-black">📒 {t(`我的收支（最近 ${KEEP} 轮）`, `My money, last ${KEEP} rounds`)}</div>
      <div className="overflow-auto" style={{ maxHeight: 132 }}>
        {[...book].reverse().map((e, i) => <div key={i} className="flex gap-2 justify-between leading-6"><span className="truncate"><span className="opacity-60">{label(e.r)} · </span>{t(...e.why)}</span><b style={{ color: e.flow ? INK : tone(e.n) }}>{signed(e.n)}</b></div>)}
        {!book.length && <div className="opacity-60">{t('还没有收支', 'No money has moved yet')}</div>}
      </div>
    </div>
  )
}
