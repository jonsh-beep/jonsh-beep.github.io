import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, Who, R, TVPanel } from '../ui'
import { say } from '../../utils/voiceModerator'
import * as E from './engine'
import { ART as asset, Sprite } from '../../components/art/Art'

export const id = 'mine', icon = '⛏️', zh = '灵矿寻宝', en = 'Spirit Mine', min = 3, max = 10
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

const TOOL = { pick: ['⛏️', '镐子', 'pickaxe'], lamp: ['🏮', '灯笼', 'lantern'], cart: ['🛒', '矿车', 'cart'] }
const TOOL_PIC = { pick: 'mn-pick', lamp: 'mn-lantern', cart: 'mn-cart' }
const mn = (n) => asset(`sprites/mn-${n}.webp`)
const ROLE = { miner: ['⛏️', '矿工', 'Miner'], saboteur: ['😈', '捣蛋鬼', 'Saboteur'] }
const DOOR = [['上门', 'Top door'], ['中门', 'Middle door'], ['下门', 'Bottom door']]

export function Settings({ settings, set }) {
  const s = { ...E.defaults, ...settings }
  const Btn = ({ on, onClick, children }) => <button onClick={onClick} className={`flex-1 rounded-xl py-2 px-1 font-black text-sm ${on ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{children}</button>
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">局数 / Rounds</div>
      <div className="flex gap-2">{[1, 3, 5].map((n) => <Btn key={n} on={s.rounds === n} onClick={() => set({ rounds: n })}>{n}</Btn>)}</div>
      <div className="font-bold">每回合秒数 / Seconds per turn</div>
      <div className="flex gap-2">{[30, 45, 75].map((n) => <Btn key={n} on={s.turnSec === n} onClick={() => set({ turnSec: n })}>{n}s</Btn>)}</div>
    </div>
  )
}

export function Rules({ big }) {
  return (
    <div className={`flex flex-col ${big ? 'text-xl gap-3' : 'text-base gap-3'}`}>
      <R k="身份 Roles">手机上偷偷看：矿工要挖到灵石，捣蛋鬼要让大家挖不到。谁也不知道谁是谁。 / Secret roles on your phone: miners dig to the spirit stone, saboteurs stop them.</R>
      <R k="回合 Turn">出一张牌或弃一张牌，然后自动补牌。 / Play one card or discard one, then draw.</R>
      <R k="通道 Tunnels">从入口接出去，边口要对得上；可翻转 180°。带落石的是死路。三扇石门只有一扇后面有灵石。 / Extend from the entrance with matching edges (flip 180° allowed). Rubble means dead end. Only one of three doors hides the stone.</R>
      <R k="道具 Actions">弄坏别人工具（有坏工具就不能铺路）、修理、塌方拆一段通道、地图偷看一扇门。 / Break tools (no digging while broken), repair, collapse a tunnel, or peek at a door.</R>
      <R k="胜负 Scoring">接通灵石门：矿工各得 3（接通者 +1）。牌出完：捣蛋鬼得 2–4。总分最高者胜。 / Reach the stone: miners get 3 (+1 to the finisher). Cards run out: saboteurs get 2–4. Most gold wins.</R>
    </div>
  )
}

// ---- tile art (100×100 units) ----
const END = [[50, 0], [100, 50], [50, 100], [0, 50]]
export function TunnelArt({ m, dead, lit }) {
  const sides = E.DIRS.map((d, i) => (m & d.b ? i : -1)).filter((i) => i >= 0)
  const floor = lit ? '#e8c07a' : '#a58a6a'
  const stop = (i) => (dead ? [(END[i][0] + 50) / 2, (END[i][1] + 50) / 2] : [50, 50])
  return (
    <>
      <rect x="1" y="1" width="98" height="98" rx="8" fill="#5a4534" stroke="#2a2019" strokeWidth="3" />
      <circle cx="18" cy="20" r="6" fill="#6b543f" /><circle cx="82" cy="78" r="8" fill="#4a382a" /><circle cx="80" cy="18" r="4" fill="#6b543f" />
      {/* flat caps so a tunnel stops exactly at the card edge; circles round off the inner end */}
      {sides.map((i) => <path key={'o' + i} d={`M${END[i]} L${stop(i)}`} stroke="#2a2019" strokeWidth="38" />)}
      {sides.map((i) => <circle key={'oc' + i} cx={stop(i)[0]} cy={stop(i)[1]} r="19" fill="#2a2019" />)}
      {sides.map((i) => <path key={'i' + i} d={`M${END[i]} L${stop(i)}`} stroke={floor} strokeWidth="28" />)}
      {sides.map((i) => <circle key={'ic' + i} cx={stop(i)[0]} cy={stop(i)[1]} r="14" fill={floor} />)}
      {dead && <g stroke="#1d1611" strokeWidth="3"><circle cx="42" cy="56" r="12" fill="#8d8a86" /><circle cx="60" cy="52" r="11" fill="#77746f" /><circle cx="50" cy="40" r="10" fill="#9c9893" /><path d="M40 40 L60 60 M60 40 L40 60" stroke="#c8473a" strokeWidth="7" strokeLinecap="round" /></g>}
    </>
  )
}
export function GoalArt({ gold, open, lit }) {
  if (gold === null) return (
    <>
      <rect x="1" y="1" width="98" height="98" rx="8" fill="#3c3a44" stroke="#24222a" strokeWidth="3" />
      <image href={mn('door')} x="6" y="6" width="88" height="88" />
      <text x="50" y="66" textAnchor="middle" fontSize="42" fontWeight="900" fill="#ffe08a" stroke="#24222a" strokeWidth="2">?</text>
    </>
  )
  return (
    <>
      {open ? <TunnelArt m={15} lit={lit} /> : <rect x="1" y="1" width="98" height="98" rx="8" fill="#3c3a44" stroke="#24222a" strokeWidth="3" />}
      <image href={mn(gold ? 'gems' : 'rock')} x="10" y="10" width="80" height="80" />
    </>
  )
}
function StartArt() {
  return (
    <>
      <TunnelArt m={15} lit />
      <image href={mn('ladder')} x="16" y="16" width="68" height="68" />
    </>
  )
}

// the whole cave. `marks` = cells to highlight, `onCell` makes them tappable
export function Board({ u, width, height, marks = [], markColor = '#4ade80', onCell, crop = false }) {
  const lit = new Set(u.lit), at = new Map(u.cards.map((c) => [E.key(c.x, c.y), c]))
  let x0 = 0, x1 = E.W - 1, y0 = 0, y1 = E.H - 1
  if (crop) {
    const all = [...u.cards.map((c) => [c.x, c.y]), ...u.goals.map((g) => [g.x, g.y]), ...marks]
    x0 = Math.min(...all.map((p) => p[0])); x1 = Math.max(...all.map((p) => p[0]))
    y0 = Math.min(...all.map((p) => p[1])); y1 = Math.max(...all.map((p) => p[1]))
  }
  const cells = []
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const k = E.key(x, y), c = at.get(k), g = u.goals.find((q) => q.x === x && q.y === y)
    cells.push(
      <g key={k} transform={`translate(${x * 100} ${y * 100})`}>
        {g ? <GoalArt gold={g.gold} open={g.open} lit={lit.has(k)} /> : c ? (x === E.START.x && y === E.START.y ? <StartArt /> : <TunnelArt m={c.m} dead={c.dead} lit={lit.has(k)} />)
          : <rect x="3" y="3" width="94" height="94" rx="10" fill="rgba(38,28,20,.55)" stroke="rgba(255,230,180,.18)" strokeWidth="2" />}
      </g>,
    )
  }
  return (
    <svg width={width} height={height} viewBox={`${x0 * 100} ${y0 * 100} ${(x1 - x0 + 1) * 100} ${(y1 - y0 + 1) * 100}`} preserveAspectRatio="xMidYMid meet" style={{ display: 'block', maxWidth: '100%' }}>
      {cells}
      {marks.map(([x, y]) => <rect key={'m' + x + ',' + y} x={x * 100 + 4} y={y * 100 + 4} width="92" height="92" rx="12" fill={markColor} fillOpacity=".45" stroke={markColor} strokeWidth="8" onClick={onCell && (() => onCell(x, y))} style={{ cursor: 'pointer' }} />)}
    </svg>
  )
}

const cardName = (c) => (c.k === 'path' ? (c.dead ? ['死路', 'Dead end'] : ['通道', 'Tunnel'])
  : c.k === 'break' ? [`弄坏${TOOL[c.tool][1]}`, `Break ${TOOL[c.tool][2]}`]
    : c.k === 'repair' ? [`修${c.tools.map((x) => TOOL[x][1]).join('/')}`, `Fix ${c.tools.map((x) => TOOL[x][2]).join('/')}`]
      : c.k === 'rock' ? ['塌方', 'Rockfall'] : ['地图', 'Map'])

function HandCard({ c, flip, sel, onClick, t }) {
  return (
    <button onClick={onClick} className="no-outline rounded-xl flex flex-col items-center justify-center gap-0.5 font-black" style={{ width: 54, height: 82, background: '#faf6ec', color: '#24292e', border: `3px solid ${sel ? '#f59e0b' : '#24292e'}`, transform: sel ? 'translateY(-6px)' : 'none', boxShadow: sel ? '0 0 0 3px #f59e0b' : '0 3px 0 rgba(0,0,0,.35)' }}>
      {c.k === 'path' ? <svg width="42" height="42" viewBox="0 0 100 100"><TunnelArt m={flip ? E.flip180(c.m) : c.m} dead={c.dead} lit /></svg>
        : <span className="relative inline-flex items-center justify-center" style={{ width: 46, height: 42 }}>
          <Sprite name={c.k === 'break' ? TOOL_PIC[c.tool] : c.k === 'repair' ? 'mn-tools' : c.k === 'rock' ? 'mn-fall' : 'mn-map'} size={42} />
          {c.k === 'break' && <span className="absolute" style={{ right: -2, bottom: -2, fontSize: 16, lineHeight: 1 }}>❌</span>}
          {c.k === 'repair' && <span className="absolute flex" style={{ left: -2, bottom: -4 }}>{c.tools.map((x) => <Sprite key={x} name={TOOL_PIC[x]} size={c.tools.length > 1 ? 20 : 22} />)}</span>}
        </span>}
      <span style={{ fontSize: 9, lineHeight: 1.05 }}>{t(...cardName(c))}</span>
    </button>
  )
}

const Broken = ({ b }) => E.TOOLS.filter((x) => b?.[x]).map((x) => <span key={x} style={{ filter: 'drop-shadow(0 0 3px #e11d48)' }}><Sprite name={TOOL_PIC[x]} size="1.4em" style={{ display: 'inline-block', verticalAlign: '-0.3em' }} />❌</span>)

function Outcome({ u, by, t }) {
  const r = u.result
  const sabs = u.order.filter((p) => r.roles[p] === 'saboteur')
  return <>
    <div className="cute text-3xl">{r.winner === 'miners' ? t('⛏️ 矿工胜利！', '⛏️ Miners win!') : t('😈 捣蛋鬼胜利！', '😈 Saboteurs win!')}</div>
    <div className="text-base">{t('捣蛋鬼是', 'Saboteurs:')} {sabs.map((p) => <span key={p} className="mr-2"><Who p={by[p]} /></span>)}</div>
  </>
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [sel, setSel] = useState(null)
  const [flip, setFlip] = useState(false)
  const [hide, setHide] = useState(false)
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), meId = me.pid
  const card = m.hand.find((c) => c.id === sel) || null
  const done = u.phase !== 'play'
  const anyBroken = E.TOOLS.some((x) => m.broken[x])
  const marks = !card || !m.mine ? [] : card.k === 'path' ? m.legal[card.id]?.[flip ? 'f' : 'n'] || [] : card.k === 'rock' ? m.rocks : []
  const act = (msg) => { send({ ...msg, c: card.id }); setSel(null); setFlip(false) }
  const onCell = (x, y) => act(card.k === 'rock' ? { a: 'rock', x, y } : { a: 'path', x, y, flip })
  const seen = Object.entries(m.seen)
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="flex justify-between items-center font-black text-sm">
        <button onClick={() => setHide(!hide)} className="rounded-full px-3 py-1 bg-white/15">{hide ? t('👁 看身份', '👁 Show role') : `${ROLE[m.role][0]} ${t(ROLE[m.role][1], ROLE[m.role][2])}`}</button>
        <span className="opacity-80">{t(`第 ${u.round}/${u.rounds} 局`, `Round ${u.round}/${u.rounds}`)} · 🂠{u.deck}</span>
        <span className="text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span><span>🪙 {u.scores[meId]}</span>
      </div>
      {!done && (m.mine ? <div className="cute text-xl text-center text-amber-300 pop">{t('轮到你了！', 'Your turn!')}</div> : <div className="text-center opacity-80">{t('等待', 'Waiting for')} <Who p={by[u.turn]} />…</div>)}
      {!done && anyBroken && <div className="text-center text-sm font-black rounded-xl bg-rose-500/30 py-1">{t('工具坏了，不能铺路：', 'Broken, no digging: ')}<Broken b={m.broken} /></div>}
      {!hide && seen.length > 0 && <div className="text-center text-sm font-black">{t('你偷看过：', 'You peeked: ')}{seen.map(([g, gold]) => <span key={g} className="mr-2">{t(...DOOR[g])} {gold ? t('💎有灵石', '💎stone here') : t('🪨空的', '🪨empty')}</span>)}</div>}

      {done && u.result && <div className="rounded-2xl bg-amber-400/20 border-4 border-amber-400 p-3 text-center pop">
        <Outcome u={u} by={by} t={t} />
        <div className="cute text-2xl mt-1">{t('你', 'You')} +{u.result.gains[meId]} 🪙</div>
        {u.phase === 'roundend' && meId === pub.hostId && <button onClick={() => send({ a: 'next' })} className="btn bg-emerald-500 !py-2 mt-2 w-full">{t('下一局', 'Next round')}</button>}
      </div>}

      <div className="flex justify-center"><Board u={u} width={351} height={224} marks={marks} markColor={card?.k === 'rock' ? '#f43f5e' : '#4ade80'} onCell={onCell} crop /></div>

      {!done && <>
        <div className="flex justify-center flex-wrap gap-1 pt-2">
          {m.hand.map((c) => <HandCard key={c.id} c={c} t={t} flip={c.id === sel && flip} sel={c.id === sel} onClick={() => { setSel(c.id === sel ? null : c.id); setFlip(false) }} />)}
        </div>
        {!card && m.mine && <div className="text-center text-sm opacity-80">{t('点一张牌', 'Tap a card')}</div>}
        {card && m.mine && <div className="rounded-2xl bg-white/10 p-2 flex flex-col gap-2">
          {card.k === 'path' && (anyBroken ? <div className="text-center text-sm">{t('修好工具才能铺路', 'Fix your tools before digging')}</div> : <>
            <div className="text-center text-sm font-black">{marks.length ? t('点地图上的绿格子放下', 'Tap a green cell to place') : t('这个方向放不下', 'No spot this way round')}</div>
            <button onClick={() => setFlip(!flip)} className="btn bg-violet-500 !py-2">🔄 {t('翻转 180°', 'Flip 180°')}</button>
          </>)}
          {card.k === 'rock' && <div className="text-center text-sm font-black">{m.rocks.length ? t('点红格子炸塌那段通道', 'Tap a red tunnel to collapse it') : t('还没有通道可炸', 'Nothing to collapse yet')}</div>}
          {card.k === 'map' && <div className="grid grid-cols-3 gap-2">{DOOR.map((d, g) => <button key={g} disabled={u.goals[g].open} onClick={() => act({ a: 'map', goal: g })} className="btn bg-sky-500 !py-3 !px-1">{t(...d)}</button>)}</div>}
          {(card.k === 'break' || card.k === 'repair') && <div className="grid grid-cols-2 gap-2">
            {u.order.flatMap((p) => {
              const tools = card.k === 'break' ? (p !== meId && !u.broken[p][card.tool] ? [card.tool] : []) : card.tools.filter((x) => u.broken[p][x])
              return tools.map((tool) => (
                <button key={p + tool} onClick={() => act({ a: card.k, to: p, tool })} className="rounded-xl bg-white/15 py-2 px-2 flex items-center gap-1 font-black text-sm">
                  <Avatar a={by[p]?.avatar} size={28} /><span className="truncate flex-1 text-left">{by[p]?.name}</span><span>{TOOL[tool][0]}{card.k === 'break' ? '❌' : '🔧'}</span>
                </button>
              ))
            })}
            {!u.order.some((p) => (card.k === 'break' ? p !== meId && !u.broken[p][card.tool] : card.tools.some((x) => u.broken[p][x]))) && <div className="col-span-2 text-center text-sm">{t('现在没有可用的目标', 'No valid target right now')}</div>}
          </div>}
          <button onClick={() => act({ a: 'discard' })} className="btn bg-white/20 !py-2">🗑 {t('弃掉这张', 'Discard it')}</button>
        </div>}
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
      if (e.k === 'break') say(`${who}弄坏了${name(e.to)}的${TOOL[e.tool][1]}`, `${who} broke ${name(e.to)}'s ${TOOL[e.tool][2]}`, { priority: 1 })
      else if (e.k === 'repair') say(`${TOOL[e.tool][1]}修好了`, `${name(e.to)}'s ${TOOL[e.tool][2]} is fixed`)
      else if (e.k === 'rock') say('塌方啦！', 'Rockfall!', { priority: 1 })
      else if (e.k === 'stone') say('这扇门后面是空的！', 'That door hides nothing!', { priority: 2 })
      else if (e.k === 'gold') say(`${who}挖到灵石啦！`, `${who} found the spirit stone!`, { priority: 2 })
      else if (e.k === 'miners') say('矿工胜利！', 'The miners win!', { priority: 2 })
      else if (e.k === 'saboteurs') say('牌用完了，捣蛋鬼胜利！', 'Out of cards. The saboteurs win!', { priority: 2 })
    }
  }, [u.events, name])
}

const eventText = (e, name, t) => {
  if (!e) return ''
  const who = e.pid ? name(e.pid) : ''
  if (e.k === 'deal') return t('新一局开挖！偷偷看看你的身份', 'New round! Check your secret role')
  if (e.k === 'path') return e.dead ? t(`${who} 放了一条死路`, `${who} played a dead end`) : t(`${who} 挖通了一段`, `${who} dug a tunnel`)
  if (e.k === 'break') return t(`${who} 弄坏了 ${name(e.to)} 的${TOOL[e.tool][1]}`, `${who} broke ${name(e.to)}'s ${TOOL[e.tool][2]}`)
  if (e.k === 'repair') return t(`${who} 修好了 ${name(e.to)} 的${TOOL[e.tool][1]}`, `${who} fixed ${name(e.to)}'s ${TOOL[e.tool][2]}`)
  if (e.k === 'rock') return t(`${who} 引发了塌方`, `${who} caused a rockfall`)
  if (e.k === 'map') return t(`${who} 偷看了${DOOR[e.goal][0]}`, `${who} peeked at the ${DOOR[e.goal][1].toLowerCase()}`)
  if (e.k === 'discard') return t(`${who} 弃了一张牌`, `${who} discarded`)
  if (e.k === 'stone') return t(`${DOOR[e.goal][0]}是空的！`, `The ${DOOR[e.goal][1].toLowerCase()} is empty!`)
  return ''
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), done = u.phase !== 'play'
  useCalls(u, name)
  const range = u.sabs[0] === u.sabs[1] ? `${u.sabs[0]}` : `${u.sabs[0]}–${u.sabs[1]}`
  return (
    <>
      <div className="absolute" style={{ left: 19, top: 66 }}><Board u={u} width={902} height={574} /></div>
      <div className="absolute flex items-center justify-between gap-4 text-2xl font-black" style={{ left: 30, top: 648, width: 880, height: 60 }}>
        <span className="cute text-3xl whitespace-nowrap">{u.turn ? <>{t('轮到', 'Turn:')} {name(u.turn)} ⏱ {secs(u.deadline)}</> : t('本局结束', 'Round over')}</span>
        <span className="text-xl truncate">{eventText(u.events.at(-1), name, t)}</span>
      </div>

      {done && u.result && <div className="tvpanel absolute px-6 py-4 text-center pop" style={{ left: 200, top: 250, width: 540 }}>
        {u.phase === 'over' && <div className="cute text-3xl" style={{ color: '#a8540a' }}>🏆 {name([...u.order].sort((a, b) => u.scores[b] - u.scores[a])[0])}</div>}
        <Outcome u={u} by={by} t={t} />
      </div>}

      <TVPanel>
        <div className="cute text-2xl">⛏️ {t('灵矿寻宝', 'Spirit Mine')}</div>
        <div className="text-base mb-2">{t(`第 ${u.round}/${u.rounds} 局 · 捣蛋鬼 ${range} 人 · 牌堆 ${u.deck}`, `Round ${u.round}/${u.rounds} · ${range} saboteur(s) · ${u.deck} left`)}</div>
        {u.order.map((p) => (
          <div key={p} className="flex items-center gap-2 text-lg rounded-xl px-1 mb-0.5" style={{ background: u.turn === p ? '#ffe9a8' : 'transparent', height: 46 }}>
            <Avatar a={by[p]?.avatar} size={34} />
            <b className="flex-1 truncate">{by[p]?.name}{u.result && <span className="text-sm ml-1">{ROLE[u.result.roles[p]][0]}{u.result.gains[p] > 0 && `+${u.result.gains[p]}`}</span>}</b>
            <span className="text-base whitespace-nowrap"><Broken b={u.broken[p]} /></span>
            <span className="text-sm whitespace-nowrap">🂠{u.counts[p]}</span>
            <b className="w-12 text-right whitespace-nowrap">🪙{u.scores[p]}</b>
          </div>
        ))}
      </TVPanel>
    </>
  )
}
