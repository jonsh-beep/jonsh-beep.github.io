import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, Who, R, TVPanel } from '../ui'
import { say } from '../../utils/voiceModerator'
import * as E from './engine'
import { ART as asset, Sprite } from '../../components/art/Art'
import { isJoker, colorOf, numOf, analyze, judge, OPENING } from './engine'

export const id = 'rummy', icon = '🔢', zh = '灵石拉密', en = 'Gem Rummy', min = 2, max = 4
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

export function Settings({ settings, set }) {
  const s = { ...E.defaults, ...settings }
  const Btn = ({ on, onClick, children }) => <button onClick={onClick} className={`flex-1 rounded-xl py-2 px-1 font-black text-sm ${on ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{children}</button>
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">每回合时间 / Turn time</div>
      <div className="flex gap-2">{[60, 90, 150].map((n) => <Btn key={n} on={s.time === n} onClick={() => set({ time: n })}>{n}s</Btn>)}</div>
    </div>
  )
}

export function Rules({ big }) {
  return (
    <div className={`flex flex-col ${big ? 'text-xl gap-3' : 'text-base gap-3'}`}>
      <R k="目标 Goal">最先打光手里的灵石牌。 / Be the first to empty your rack.</R>
      <R k="组合 Sets">顺子：同色连续 3 张以上（13 不接 1）。同数组：3–4 张同数不同色。星灵石可代替任何牌。 / Runs: 3+ in a row, one colour (13 does not wrap). Groups: 3–4 of a number, all different colours. Jokers stand for anything.</R>
      <R k="首出 Opening">第一次出牌只能用自己的牌，合计至少 30 点。 / Your first play uses only your own tiles and totals at least 30.</R>
      <R k="重组 Rearrange">开局后可随意拆拼桌上的组合，提交时每组都要成立，且至少打出一张手牌。 / After opening, rearrange the table freely: every set must be valid on submit, with at least one tile from your rack.</R>
      <R k="摸牌 Draw">不出牌就摸一张，超时也算摸牌。 / If you play nothing, draw a tile; so does running out of time.</R>
      <R k="计分 Score">输家扣手牌点数（星灵石 30），赢家全收。牌堆摸空且无人能出时，手牌最轻者胜，其他人只扣比他多出的点数。 / Losers lose their leftover points (joker 30), the winner takes them. If the pool is gone and all pass, the lightest rack wins and the others lose only the difference.</R>
    </div>
  )
}

// ---- tiles ----
const HUE = ['#c4303c', '#1f62b0', '#b86e00', '#24292e']
const GEM = [
  <circle key="0" cx="6" cy="6" r="4.8" />,
  <path key="1" d="M6 .5 11.5 6 6 11.5 .5 6Z" />,
  <path key="2" d="M6 1 11.5 11H.5Z" />,
  <rect key="3" x="1.5" y="1.5" width="9" height="9" rx="1.5" />,
]
export function Tile({ t, w = 32, sel, glow }) {
  const j = isJoker(t)
  return (
    <span className="no-outline inline-flex flex-col items-center justify-center font-black select-none" style={{ width: w, height: w * 1.38, borderRadius: w * 0.14, backgroundImage: `url(${asset(`sprites/ru-${j ? 'joker' : 'tile'}.webp`)})`, backgroundSize: '100% 100%', backgroundColor: sel ? '#ffd257' : glow ? '#ffe9a0' : 'transparent', backgroundBlendMode: 'multiply', boxShadow: sel ? '0 0 0 3px #e07b00' : glow ? '0 0 10px 3px #f6c667' : `0 ${w * 0.08}px 0 rgba(0,0,0,.35)`, color: HUE[colorOf(t)], lineHeight: 1, textShadow: 'none', flexShrink: 0 }}>
      {!j && <><span style={{ fontSize: w * 0.64, letterSpacing: '-0.07em' }}>{numOf(t)}</span><svg viewBox="0 0 12 12" width={w * 0.3} height={w * 0.3} fill={HUE[colorOf(t)]} style={{ marginTop: w * 0.04 }}>{GEM[colorOf(t)]}</svg></>}
    </span>
  )
}
export const byColour = (a, b) => isJoker(a) - isJoker(b) || colorOf(a) - colorOf(b) || numOf(a) - numOf(b)
export const byNumber = (a, b) => isJoker(a) - isJoker(b) || numOf(a) - numOf(b) || colorOf(a) - colorOf(b)
const shown = (set) => analyze(set)?.tiles || set.slice().sort(byColour)

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const turnKey = `${u.turnNo}|${u.table.flat().join()}`
  const fresh = () => ({ turn: turnKey, draft: u.table.map((s) => s.slice()), sel: [], hist: [] })
  const [sort, setSort] = useState('color')
  const [st, setSt] = useState(fresh)
  if (st.turn !== turnKey) setSt(fresh())
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players)
  const editing = m.mine && u.phase === 'play' && st.turn === turnKey
  const table = editing ? st.draft : u.table
  const onTable = new Set(table.flat())
  const onBoardBefore = new Set(u.table.flat())
  const added = m.rack.filter((x) => onTable.has(x))
  const rack = m.rack.filter((x) => !onTable.has(x)).sort(sort === 'color' ? byColour : byNumber)
  const sel = editing ? st.sel : []
  const locked = (x) => !m.melded && onBoardBefore.has(x)
  const lockedSet = (s) => !m.melded && s.some((x) => onBoardBefore.has(x))
  const toggle = (x) => { if (editing && !locked(x)) setSt((v) => ({ ...v, sel: v.sel.includes(x) ? v.sel.filter((y) => y !== x) : [...v.sel, x] })) }
  // move the selected tiles to set `dest`, a new set ('new') or back to the rack ('rack')
  const move = (dest) => setSt((v) => {
    const picked = dest === 'rack' ? v.sel.filter((x) => m.rack.includes(x)) : v.sel
    if (!picked.length) return v
    const next = v.draft.map((s, i) => { const rest = s.filter((x) => !picked.includes(x)); return i === dest ? [...rest, ...picked] : rest })
    if (dest === 'new') next.push(picked)
    return { ...v, hist: [...v.hist, v.draft], draft: next.filter((s) => s.length), sel: [] }
  })
  const undo = () => setSt((v) => (v.hist.length ? { ...v, draft: v.hist.at(-1), hist: v.hist.slice(0, -1), sel: [] } : v))
  const reset = () => setSt(fresh())
  const problem = editing && added.length ? judge(table, u.table, m.rack, m.melded) : null
  const opening = m.melded ? 0 : table.filter((s) => s.every((x) => !onBoardBefore.has(x))).reduce((a, s) => a + (analyze(s)?.value || 0), 0)
  const canBack = sel.some((x) => added.includes(x))

  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="flex justify-between items-center font-black text-sm">
        <span className="inline-flex items-center gap-1"><Sprite name="ru-back" size={22} /> {t('牌堆', 'Pool')} {u.pool}</span>
        <span className="text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span>
        <span>{t('手牌', 'Rack')} {m.rack.length}</span>
      </div>
      {u.phase === 'play' && (m.mine ? <div className="cute text-xl text-center text-amber-300 pop">{t('轮到你了！', 'Your turn!')}</div> : <div className="text-center opacity-80">{t('等待', 'Waiting for')} <Who p={by[u.turn]} />…</div>)}
      {u.phase === 'over' && u.result && <div className="rounded-2xl bg-amber-400/20 p-3 text-center pop">
        <div className="cute text-2xl">🏆 <Who p={by[u.result.winner]} /> {u.result.blocked ? t('手牌最轻，获胜！', 'wins with the lightest rack!') : t('打光了手牌！', 'went out!')}</div>
        {u.order.map((p) => <div key={p} className="flex justify-between"><span><Who p={by[p]} /></span><b>{u.scores[p] > 0 ? '+' : ''}{u.scores[p]}</b></div>)}
      </div>}

      <div className="flex justify-between items-center">
        <span className="font-black text-sm">{t('桌面', 'Table')}</span>
        {!m.melded && u.phase === 'play' && <span className="text-sm font-black text-amber-300">{t(`首出 ${opening}/${OPENING} 点`, `Opening ${opening}/${OPENING}`)}</span>}
      </div>
      <div className="flex flex-wrap gap-2 rounded-2xl p-2 min-h-16" style={{ background: 'rgba(8,40,36,.45)' }}>
        {table.map((s, i) => {
          const ok = !!analyze(s)
          return (
            <div key={i} className="flex flex-wrap items-center gap-0.5 rounded-xl p-1" style={{ border: `2px ${ok ? 'solid #86d8b2' : 'dashed #ff8a7a'}`, maxWidth: '100%' }}>
              {shown(s).map((x) => <button key={x} type="button" onClick={() => toggle(x)} className="flex"><Tile t={x} w={38} sel={sel.includes(x)} glow={editing ? added.includes(x) : u.last.includes(x)} /></button>)}
              {sel.length > 0 && !lockedSet(s) && <button type="button" onClick={() => move(i)} className="rounded-lg font-black text-xl" style={{ width: 38, height: 52, background: '#f6c667', color: '#24292e', border: '2px solid #24292e' }}>＋</button>}
            </div>
          )
        })}
        {sel.length > 0 && <button type="button" onClick={() => move('new')} className="rounded-xl px-3 font-black" style={{ height: 62, background: '#f6c667', color: '#24292e', border: '2px dashed #24292e' }}>＋ {t('新组', 'New set')}</button>}
        {!table.length && !sel.length && <div className="opacity-70 text-sm m-auto">{t('桌上还没有组合', 'Nothing on the table yet')}</div>}
      </div>

      <div className="mt-auto" />
      <div className="flex justify-between items-center gap-2">
        <span className="font-black text-sm">{t('我的牌架', 'My rack')}</span>
        <span className="flex gap-1">
          {canBack && <button type="button" onClick={() => move('rack')} className="rounded-xl px-3 py-1.5 text-sm font-black" style={{ background: '#f6c667', color: '#24292e' }}>↓ {t('收回', 'Take back')}</button>}
          {[['color', t('按颜色', 'Colour')], ['num', t('按数字', 'Number')]].map(([k, label]) => <button key={k} type="button" onClick={() => setSort(k)} className={`rounded-xl px-3 py-1.5 text-sm font-black ${sort === k ? 'bg-amber-400 text-[#35165f]' : 'bg-white/20'}`}>{label}</button>)}
        </span>
      </div>
      <div className="flex flex-wrap justify-center gap-1.5 rounded-2xl p-2" style={{ background: 'linear-gradient(#9a6a36,#6e4420)', border: '3px solid #3a2411' }}>
        {rack.map((x) => <button key={x} type="button" onClick={() => toggle(x)} className="flex" style={{ transform: sel.includes(x) ? 'translateY(-4px)' : 'none' }}><Tile t={x} w={46} sel={sel.includes(x)} /></button>)}
      </div>

      {editing && <>
        {problem && <div className="text-center text-sm font-black text-rose-300">{t(...problem.split(' / '))}</div>}
        {!sel.length && !added.length && <div className="text-center text-xs opacity-70">{t('点牌选中，再点 ＋ 放到某一组', 'Tap tiles, then tap ＋ to place them')}</div>}
        <div className="grid grid-cols-4 gap-2 sticky bottom-0">
          <button onClick={undo} disabled={!st.hist.length} className="btn bg-white/20 !px-1 !py-3 !text-base">↶ {t('撤销', 'Undo')}</button>
          <button onClick={reset} disabled={!st.hist.length} className="btn bg-white/20 !px-1 !py-3 !text-base">{t('重置', 'Reset')}</button>
          <button onClick={() => send({ a: 'draw' })} className="btn bg-amber-400 !px-1 !py-3 !text-base">{u.pool ? t('摸牌', 'Draw') : t('跳过', 'Pass')}</button>
          <button onClick={() => send({ a: 'play', table })} disabled={!added.length || !!problem} className="btn bg-emerald-500 !px-1 !py-3 !text-base">{t('提交', 'Submit')}</button>
        </div>
      </>}
    </div>
  )
}

// ---- TV ----
function useCalls(u, name) {
  const last = useRef(u.events.at(-1)?.seq || 0)
  useEffect(() => {
    for (const e of u.events) {
      if (e.seq <= last.current) continue
      last.current = e.seq
      const who = e.pid ? name(e.pid) : ''
      if (e.k === 'open') say(`${who}破冰啦`, `${who} has opened`, { priority: 1 })
      else if (e.k === 'play') say(`${who}打出${e.n}张`, `${who} plays ${e.n}`)
      else if (e.k === 'draw') say(`${who}摸牌`, `${who} draws`)
      else if (e.k === 'win') say(`${who}获胜！`, `${who} wins!`, { priority: 2 })
      if ((e.k === 'open' || e.k === 'play') && (e.left === 1 || e.left === 2)) say(`${who}只剩${e.left}张了`, `${who} has ${e.left} left`, { priority: 1 })
    }
  }, [u.events, name])
}

const EVENT = { deal: () => ['发牌完毕', 'Tiles dealt'], open: (w, e) => [`${w} 首次出牌，放下 ${e.n} 张`, `${w} opened with ${e.n} tiles`], play: (w, e) => [`${w} 打出 ${e.n} 张`, `${w} played ${e.n}`], draw: (w) => [`${w} 摸了一张`, `${w} drew a tile`], pass: (w) => [`${w} 跳过`, `${w} passed`], win: (w) => [`${w} 获胜！`, `${w} wins!`] }

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), over = u.phase === 'over'
  useCalls(u, name)
  const count = u.table.reduce((a, s) => a + s.length, 0)
  const w = count > 80 ? 35 : count > 55 ? 42 : count > 30 ? 52 : 64
  const e = u.events.at(-1)
  return (
    <>
      <div className="absolute flex flex-wrap justify-center content-center" style={{ left: 40, top: 84, width: 858, height: 556, gap: w > 45 ? 18 : 10, overflow: 'hidden' }}>
        {u.table.map((s, i) => (
          <div key={i} className="flex gap-0.5 rounded-xl p-1" style={{ background: 'rgba(0,0,0,.22)' }}>
            {s.map((x) => <Tile key={x} t={x} w={w} glow={u.last.includes(x)} />)}
          </div>
        ))}
        {!u.table.length && <div className="cute text-4xl opacity-90">{t(`首次出牌要满 ${OPENING} 点`, `Open with ${OPENING}+ points`)}</div>}
      </div>

      {over && u.result && <div className="tvpanel absolute pop px-5 py-3 flex flex-col gap-2" style={{ left: 90, top: 130, width: 752, zIndex: 10 }}>
        <div className="cute text-3xl text-center">🏆 {name(u.result.winner)} {u.result.blocked ? t('手牌最轻，获胜！', 'wins with the lightest rack!') : t('打光了手牌！', 'went out!')}</div>
        {u.order.map((p) => <div key={p} className="flex items-center gap-2"><Avatar a={by[p]?.avatar} size={34} /><b className="truncate text-lg" style={{ width: 110 }}>{by[p]?.name}</b><span className="flex-1 flex flex-wrap gap-0.5">{(u.racks?.[p] || []).slice().sort(byColour).map((x) => <Tile key={x} t={x} w={22} />)}</span><b className="cute text-2xl">{u.scores[p] > 0 ? '+' : ''}{u.scores[p]}</b></div>)}
      </div>}

      <div className="absolute flex items-center justify-between cute text-2xl" style={{ left: 48, top: 660, width: 842, height: 48 }}>
        <span>{e && EVENT[e.k] ? t(...EVENT[e.k](e.pid ? name(e.pid) : '', e)) : ''}</span>
        <span className="inline-flex items-center gap-2"><Sprite name="ru-back" size={40} />{t(`牌堆 ${u.pool} 张`, `Pool: ${u.pool}`)}</span>
      </div>

      <TVPanel>
        <div className="cute text-2xl">🔢 {t('灵石拉密', 'Gem Rummy')}</div>
        <div className="text-base mb-2">{over ? t('本局结束', 'Game over') : <>{t('轮到', 'Turn:')} <b>{name(u.turn)}</b> ⏱ {secs(u.deadline)}</>}</div>
        {u.order.map((p) => (
          <div key={p} className="flex items-center gap-2 mb-3 rounded-2xl px-2 py-1" style={u.turn === p ? { background: '#ffe39a', outline: '3px solid #24292e' } : undefined}>
            <Avatar a={by[p]?.avatar} size={44} />
            <div className="flex-1 min-w-0 leading-tight"><div className="font-black text-xl truncate">{by[p]?.name}</div><div className="text-sm font-bold">{u.melded[p] ? t('已破冰 ✓', 'Opened ✓') : t('未出牌', 'Not opened')}</div></div>
            <div className="text-center"><div className="cute text-3xl leading-none">{u.counts[p]}</div><div className="text-xs">{t('张', 'tiles')}</div></div>
          </div>
        ))}
      </TVPanel>
    </>
  )
}
