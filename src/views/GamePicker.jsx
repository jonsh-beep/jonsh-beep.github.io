// The phone's game list. Anyone can open a game to read its rules and say "I want to play"; only the host picks.
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { GameRules } from '../components'
import { Avatar } from '../components/art/Avatars'
import { MINI, allGames } from '../mini/registry'
import { useT } from '../i18n'
import { MAX_SEATS } from '../poker/engine'
import { GameIcon, UiIcon } from '../components/art/Art'
import { CATEGORIES } from '../mini/categories'

const RANGE = { poker: [2, MAX_SEATS], undercover: [3, 12], territory: [2, 8] }
export const rangeOf = (id) => (MINI[id] ? [MINI[id].min, MINI[id].max] : RANGE[id])
// can this many people (computer players included) start the game?
export function fitsCount(id, n) {
  const counts = MINI[id]?.counts
  if (counts) return counts.includes(n)
  const [lo, hi] = rangeOf(id) || [1, 99]
  return n >= lo && n <= hi
}
export const needText = (id) => { const c = MINI[id]?.counts, [lo, hi] = rangeOf(id) || [1, 99]; return c ? c.join('/') : lo === hi ? `${lo}` : `${lo}–${hi}` }

// games people asked for, most wanted first
export function wishes(votes = {}, players = []) {
  const here = new Map(players.map((p) => [p.id, p]))
  const m = new Map()
  Object.entries(votes).forEach(([pid, g]) => { if (here.has(pid)) m.set(g, [...(m.get(g) || []), here.get(pid)]) })
  const games = allGames()
  return [...m].map(([g, who]) => ({ game: games.find((x) => x.id === g), who })).filter((x) => x.game).sort((a, b) => b.who.length - a.who.length)
}

export function GameSheet({ game, onClose, children }) {
  const { t } = useT()
  const [lo, hi] = rangeOf(game.id) || []
  const sheet = (
    <div className="fixed inset-0 z-[100] bg-black/70 flex items-center justify-center p-3" style={{ paddingTop: 'max(12px, env(safe-area-inset-top))', paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }} onClick={onClose}>
      <div className="neon-card w-full max-w-md max-h-full flex flex-col text-[#fdf6e3]" style={{ background: '#1d3f3b' }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 p-4 pb-2">
          <span className="text-3xl"><GameIcon id={game.id} icon={game.icon} size={1.8} /></span>
          <div className="flex-1 min-w-0"><div className="cute text-2xl truncate">{t(game.zh, game.en)}</div>{lo && <div className="text-sm opacity-70">{t(`${lo}–${hi} 人`, `${lo}–${hi} players`)}</div>}</div>
          <button onClick={onClose} aria-label="close" className="w-9 h-9 rounded-full bg-white/15 font-black">✕</button>
        </div>
        <div className="flex-1 overflow-auto px-4 pb-2 min-h-0"><GameRules game={game.id} /></div>
        {children ? <div className="p-4 pt-2 flex flex-col gap-2">{children}</div> : <div className="h-3 shrink-0" />}
      </div>
    </div>
  )
  // drawn on the page itself, so no button or bar of the screen underneath can sit on top of it
  return typeof document === 'undefined' ? sheet : createPortal(sheet, document.body)
}

const Shelf = ({ c, t, children }) => <div className="flex flex-col gap-2"><div className="font-black"><UiIcon name={c.id} size={1.7} /> {t(c.zh, c.en)}</div><div className="grid grid-cols-3 gap-2">{children}</div></div>

export default function GamePicker({ pub, me, send }) {
  const { t } = useT()
  const [open, setOpen] = useState(null)
  const list = wishes(pub.votes, pub.players)
  const count = Object.fromEntries(list.map((x) => [x.game.id, x.who.length]))
  const mine = pub.votes?.[me.pid]
  const game = allGames().find((g) => g.id === open)
  const want = (id) => send({ type: 'wish', game: mine === id ? null : id })
  // games this many people cannot start go to the bottom
  const n = pub.players.length, games = allGames()
  const inShelf = (c) => games.filter((g) => c.games.includes(g.id))
  const away = CATEGORIES.flatMap(inShelf).filter((g) => !fitsCount(g.id, n))
  const card = (g) => {
    const off = !fitsCount(g.id, n)
    return (
      <button key={g.id} onClick={() => setOpen(g.id)}
        className={`relative rounded-2xl py-2 px-1 text-sm font-black border-4 leading-tight ${pub.game === g.id ? 'bg-amber-400 text-[#35165f] border-white' : mine === g.id ? 'bg-white/20 border-amber-400' : 'bg-white/10 border-transparent opacity-80'} ${off ? '!opacity-50' : ''}`}>
        <div className="text-2xl"><GameIcon id={g.id} icon={g.icon} size={2.5} /></div>{t(g.zh, g.en)}
        {off && <div className="text-[11px] font-bold">{t(`需 ${needText(g.id)} 人`, `${needText(g.id)} players`)}</div>}
        {count[g.id] > 0 && <span className="absolute -top-2 -right-1 min-w-6 h-6 px-1 rounded-full bg-rose-500 text-white text-xs font-black flex items-center justify-center">{count[g.id]}</span>}
      </button>
    )
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="text-sm opacity-80">{me.isHost ? t('点游戏看规则、选择游戏', 'Tap a game for rules and to choose it') : t('点游戏看规则，告诉房主你想玩哪个', 'Tap a game for rules and tell the host what you want')}</div>
      {list.length > 0 && <div className="rounded-2xl bg-white/10 p-2 flex flex-col gap-1">
        <div className="font-black text-sm">🙋 {t('大家想玩', 'Wanted')}</div>
        {list.slice(0, 4).map(({ game: g, who }) => <button key={g.id} onClick={() => setOpen(g.id)} className="flex items-center gap-2 text-left">
          <span className="text-xl"><GameIcon id={g.id} icon={g.icon} size={1.8} /></span><span className="font-bold flex-1 truncate">{t(g.zh, g.en)}</span>
          <span className="flex">{who.map((p) => <Avatar key={p.id} a={p.avatar} size={24} />)}</span><b>×{who.length}</b>
        </button>)}
      </div>}
      {CATEGORIES.map((c) => { const fit = inShelf(c).filter((g) => fitsCount(g.id, n)); return fit.length > 0 && <Shelf key={c.id} c={c} t={t}>{fit.map(card)}</Shelf> })}
      {away.length > 0 && <div className="flex flex-col gap-2 border-t-2 border-dashed border-white/30 pt-2">
        <div className="font-black text-sm opacity-70">{t(`人数不合适（现在 ${n} 人）`, `Not for ${n} players`)}</div>
        <div className="grid grid-cols-3 gap-2">{away.map(card)}</div>
      </div>}
      {game && <GameSheet game={game} onClose={() => setOpen(null)}>
        <button onClick={() => { want(game.id); setOpen(null) }} className={`btn !py-3 ${mine === game.id ? 'bg-white/20' : 'bg-amber-400'}`}>{mine === game.id ? t('取消想玩', 'Remove my wish') : `🙋 ${t('我想玩这个', 'I want to play this')}`}</button>
        {me.isHost && pub.stage === 'lobby' && <button onClick={() => { send({ type: 'hostGame', game: game.id }); setOpen(null) }} className="btn bg-emerald-500 !py-3"><UiIcon name="crown" /> {pub.game === game.id ? t('已选中 ✓', 'Selected ✓') : t('选这个游戏', 'Choose this game')}</button>}
      </GameSheet>}
    </div>
  )
}

// Rules browser for people who have not joined yet
export function GameBrowser() {
  const { t } = useT()
  const [show, setShow] = useState(false)
  const [open, setOpen] = useState(null)
  const game = allGames().find((g) => g.id === open)
  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={() => setShow(!show)} className="btn bg-white/20 !py-2 !text-base">📖 {t('看看有哪些游戏和规则', 'Browse games and rules')} {show ? '▲' : '▼'}</button>
      {show && CATEGORIES.map((c) => <Shelf key={c.id} c={c} t={t}>{allGames().filter((g) => c.games.includes(g.id)).map((g) => <button type="button" key={g.id} onClick={() => setOpen(g.id)} className="rounded-2xl bg-white/10 py-2 px-1 text-sm font-black leading-tight"><div className="text-2xl"><GameIcon id={g.id} icon={g.icon} size={2.5} /></div>{t(g.zh, g.en)}</button>)}</Shelf>)}
      {game && <GameSheet game={game} onClose={() => setOpen(null)} />}
    </div>
  )
}
