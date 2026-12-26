import { useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { Sprite } from '../../components/art/Art'
import { shuffle } from '../../poker/engine'
import { secs, byIdOf, TVPanel, Spectator, RulesBox, R } from '../ui'

export const id = 'camel', icon = '🐪', zh = '疯狂赛马', en = 'Camel Race', min = 2, max = 10
export const defaults = { track: 12 }
const TURN_MS = 40000
export const CAMELS = ['red', 'blue', 'green', 'yellow', 'purple']
export const COL = { red: '#ef4444', blue: '#3b82f6', green: '#22c55e', yellow: '#facc15', purple: '#a855f7' }
const NAME = { red: ['红', 'Red'], blue: ['蓝', 'Blue'], green: ['绿', 'Green'], yellow: ['黄', 'Yellow'], purple: ['紫', 'Purple'] }
const PAY = [8, 5, 3, 2, 1]
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1))

export function create(ids, { track = 12 }, ctx) {
  const st = { order: ids.slice(), track, coins: Object.fromEntries(ids.map((p) => [p, 3])), stacks: Array.from({ length: track + 2 }, () => []), tiles: {}, leg: 1, legBets: [], tickets: {}, race: { win: [], lose: [] }, used: Object.fromEntries(ids.map((p) => [p, []])), turnIdx: 0, phase: 'play', log: [], lastMove: null, final: null, deadline: null }
  shuffle(CAMELS).forEach((c) => st.stacks[ri(1, 3)].push(c))
  newLeg(st, false); arm(st, ctx); return st
}
const arm = (st, ctx) => { st.deadline = Date.now() + TURN_MS; ctx?.timer('t', TURN_MS) }
function newLeg(st, inc = true) { if (inc) st.leg++; st.dice = shuffle(CAMELS); st.legBets = []; st.tickets = Object.fromEntries(CAMELS.map((c) => [c, [5, 3, 2]])); st.tiles = {} }
export const turnPid = (st) => st.order[st.turnIdx % st.order.length]
export function ranking(st) { const r = []; for (let t = st.stacks.length - 1; t >= 0; t--) for (let i = st.stacks[t].length - 1; i >= 0; i--) r.push(st.stacks[t][i]); return r }
const tileOf = (st, c) => st.stacks.findIndex((s) => s.includes(c))
const log = (st, o) => { st.log.push(o); if (st.log.length > 30) st.log.shift() }

function moveCamel(st, c, d) {
  const t = tileOf(st, c), i = st.stacks[t].indexOf(c), group = st.stacks[t].splice(i)
  let dest = Math.min(st.track, t + d), under = false
  const tl = st.tiles[dest]
  if (tl && dest < st.track) { st.coins[tl.owner] += 1; log(st, { k: 'tile', pid: tl.owner, v: tl.v }); dest = Math.max(0, Math.min(st.track, dest + tl.v)); under = tl.v < 0 }
  if (under) st.stacks[dest] = [...group, ...st.stacks[dest]]; else st.stacks[dest].push(...group)
  st.lastMove = { camel: c, d, n: (st.lastMove?.n || 0) + 1 }
}
function scoreLeg(st) {
  const r = ranking(st)
  st.legBets.forEach((b) => { const pos = r.indexOf(b.camel); st.coins[b.pid] += pos === 0 ? b.val : pos === 1 ? 1 : -1 })
}
function finishRace(st, ctx) {
  scoreLeg(st); const r = ranking(st), out = { win: [], lose: [] }
  for (const kind of ['win', 'lose']) { const tgt = kind === 'win' ? r[0] : r[r.length - 1]; let k = 0
    st.race[kind].forEach((b) => { const ok = b.camel === tgt, g = ok ? PAY[Math.min(k++, 4)] : -1; st.coins[b.pid] += g; out[kind].push({ ...b, ok, g }) }) }
  const top = Math.max(...st.order.map((p) => st.coins[p]))
  st.final = { rank: r, bets: out, winners: st.order.filter((p) => st.coins[p] === top) }
  st.phase = 'over'; st.deadline = null; ctx?.timer('t', null)
}
function endTurn(st, ctx) { st.turnIdx++; arm(st, ctx) }
function roll(st, pid, ctx) {
  const c = st.dice.pop(), d = ri(1, 3)
  st.coins[pid] += 1; moveCamel(st, c, d); log(st, { k: 'roll', pid, camel: c, d })
  st.lastMove.c = c; st.lastMove.d = d
  if (st.stacks[st.track].length) return finishRace(st, ctx)
  if (!st.dice.length) { scoreLeg(st); log(st, { k: 'leg', leg: st.leg }); newLeg(st) }
  endTurn(st, ctx)
}
export function handle(st, pid, m, ctx) {
  if (st.phase !== 'play') return null
  if (m.a === 'next' && ctx.isHost) { roll(st, turnPid(st), ctx); return null }
  if (pid !== turnPid(st)) return 'not your turn'
  if (m.a === 'roll') { roll(st, pid, ctx); return null }
  if (m.a === 'bet') {
    const c = m.camel; if (!CAMELS.includes(c)) return 'bad camel'
    if (st.legBets.some((b) => b.pid === pid && b.camel === c)) return 'already bet'
    if (!st.tickets[c].length) return 'no tickets left'
    st.legBets.push({ pid, camel: c, val: st.tickets[c].shift() }); log(st, { k: 'bet', pid, camel: c }); endTurn(st, ctx)
  } else if (m.a === 'race') {
    const c = m.camel, kind = m.kind === 'lose' ? 'lose' : 'win'; if (!CAMELS.includes(c)) return 'bad camel'
    if (st.used[pid].includes(c)) return 'card already used'
    st.used[pid].push(c); st.race[kind].push({ pid, camel: c }); log(st, { k: 'race', pid }); endTurn(st, ctx)
  } else if (m.a === 'tile') {
    const at = Number(m.at), v = m.v === -1 ? -1 : 1
    if (!(at >= 1 && at < st.track) || st.stacks[at].length) return 'tile blocked'
    if (st.tiles[at] || st.tiles[at - 1] || st.tiles[at + 1]) { if (!(st.tiles[at]?.owner === pid && !st.tiles[at - 1] && !st.tiles[at + 1])) return 'tile blocked' }
    Object.keys(st.tiles).forEach((k) => { if (st.tiles[k].owner === pid) delete st.tiles[k] })
    st.tiles[at] = { v, owner: pid }; log(st, { k: 'place', pid, v }); endTurn(st, ctx)
  }
  return null
}
export function onTimer(st, n, ctx) { if (st.phase === 'play') roll(st, turnPid(st), ctx) }
export const pub = (st) => ({
  phase: st.phase, order: st.order, coins: st.coins, track: st.track, stacks: st.stacks, tiles: st.tiles, leg: st.leg, dice: CAMELS.filter((c) => st.dice.includes(c)) /* which are left, never the order */, legBets: st.legBets, tickets: Object.fromEntries(CAMELS.map((c) => [c, st.tickets[c][0] || 0])),
  raceCount: Object.fromEntries(st.order.map((p) => [p, st.used[p].length])), turn: turnPid(st), deadline: st.deadline, log: st.log.slice(-6), lastMove: st.lastMove, final: st.final,
})
export const priv = (st, pid) => (st.order.includes(pid) ? { used: st.used[pid], race: [...st.race.win.filter((b) => b.pid === pid).map((b) => ({ ...b, kind: 'win' })), ...st.race.lose.filter((b) => b.pid === pid).map((b) => ({ ...b, kind: 'lose' }))] } : null)

export function Settings({ settings, set }) {
  return <div><div className="font-bold">赛道长度 / Track</div><div className="flex gap-2">{[8, 12, 16].map((n) => <button key={n} onClick={() => set({ track: n })} className={`flex-1 rounded-xl py-2 font-black ${settings.track === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}</button>)}</div></div>
}
export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="赛道 Race">5 只骆驼沿赛道前进，先冲过终点线的队伍结束比赛。骆驼落在另一只上会叠罗汉，被背着的骆驼前进时会一起被带走！ / 5 camels race; a camel landing on another stacks on top and gets carried forward when the lower one moves.</R>
    <R k="轮流行动 Turn">轮到你时只能做一件事：🎲 摇下一个骰子（+1 币）、📈 押本轮冠军、🏁 秘密押总冠军/总垫底、或 🏗 放加速(+1)/陷阱(-1)板。 / On your turn do ONE: roll a die (+1 coin), bet the leg winner, secretly bet race winner/loser, or place a +1 / -1 tile.</R>
    <R k="分段 Leg">5 种颜色的骰子各摇一次为一段。本轮押中冠军拿 5/3/2 币（越早押越多），第二名 +1，其他 -1。 / A leg ends when all 5 dice are rolled. Leg-winner tickets pay 5/3/2 (earlier = more), 2nd place +1, otherwise -1.</R>
    <R k="板子 Tiles">别人的骆驼踩上你的板子，你 +1 币。每段结束板子收回。 / When a camel lands on your tile you earn 1 coin.</R>
    <R k="终局 End">终点后结算总冠军/总垫底押注（8/5/3/2/1 币，押错 -1），钱最多的人获胜。板子被任何骆驼踩到都给主人付钱，自己掷的也算。 / Final bets pay 8/5/3/2/1 (wrong −1). Most coins wins. A tile pays its owner whenever a camel lands on it, even on the owner’s own roll.</R>
  </RulesBox>
}
const Cam = ({ c, size = 44 }) => <div className="rounded-full flex items-center justify-center border-2 border-white/80 overflow-hidden" style={{ width: size, height: size, background: COL[c] }}><CamSprite c={c} w={size * 0.92} /></div>
// a die in the camel's colour: still to roll, or faded once rolled
const Die = ({ c, used, size = 52 }) => <div className="no-outline flex flex-col items-center justify-center font-black leading-none" style={{ width: size, height: size, borderRadius: size * 0.22, background: COL[c], border: '3px solid #24292e', boxShadow: 'inset 0 -5px 0 rgba(0,0,0,.22)', color: c === 'yellow' ? '#24292e' : '#fff', opacity: used ? 0.25 : 1, fontSize: size * 0.42 }}>?</div>

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg, [tab, setTab] = useState('roll'), [kind, setKind] = useState('win'), [tile, setTile] = useState(1), [at, setAt] = useState(null)
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), mine = u.turn === me.pid && u.phase === 'play'
  const free = Array.from({ length: u.track - 1 }, (_, i) => i + 1).filter((i) => !u.stacks[i].length && !u.tiles[i] && !u.tiles[i - 1] && !u.tiles[i + 1])
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="flex items-center"><span className="cute text-xl">🐪 {t('第', 'Leg ')}{u.leg}{t('段', '')}</span><span className="ml-3">🪙 {u.coins[me.pid]}</span><span className="ml-auto font-black text-amber-300">⏱ {secs(u.deadline)}s</span></div>
      <div className="flex gap-1 justify-center">{CAMELS.map((c) => <Die key={c} c={c} used={!u.dice.includes(c)} size={34} />)}</div>
      {u.phase === 'over' ? <div className="text-center mt-4 cute text-2xl">🏆 {u.final.winners.map((p) => by[p]?.name).join('、')}</div> : !mine ? <div className="text-center opacity-80 mt-3">{t('等待', 'Waiting for')} <Avatar a={by[u.turn]?.avatar} size="1.3em" />{by[u.turn]?.name}…</div> : <>
        <div className="cute text-center text-amber-300 text-xl">{t('轮到你了！', 'Your turn!')}</div>
        <div className="grid grid-cols-4 gap-1 text-sm font-black">{[['roll', '🎲', t('骰子', 'Roll')], ['bet', '📈', t('押本段', 'Leg')], ['race', '🏁', t('总押注', 'Race')], ['tile', '🏗', t('板子', 'Tile')]].map(([k, i, l]) => <button key={k} onClick={() => setTab(k)} className={`rounded-xl py-2 ${tab === k ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{i}<br />{l}</button>)}</div>
        {tab === 'roll' && <button onClick={() => send({ a: 'roll' })} className="btn rounded-2xl py-6 bg-emerald-500 cute text-3xl">🎲 {t('摇骰子 +1 币', 'Roll the die  +1')}</button>}
        {tab === 'bet' && <div className="grid grid-cols-1 gap-2">{CAMELS.map((c) => { const done = u.legBets.some((b) => b.pid === me.pid && b.camel === c); return <button key={c} disabled={done || !u.tickets[c]} onClick={() => send({ a: 'bet', camel: c })} className="flex items-center gap-3 rounded-2xl bg-white/15 px-3 py-2 disabled:opacity-40"><Cam c={c} size={34} /><span className="font-black flex-1 text-left">{t(...NAME[c])}</span><span className="text-amber-300 font-black">{u.tickets[c] ? `🎫 ${u.tickets[c]}` : '—'}</span></button> })}</div>}
        {tab === 'race' && <><div className="flex gap-2"><button onClick={() => setKind('win')} className={`flex-1 rounded-xl py-2 font-black ${kind === 'win' ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>🏆 {t('总冠军', 'Winner')}</button><button onClick={() => setKind('lose')} className={`flex-1 rounded-xl py-2 font-black ${kind === 'lose' ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>🐌 {t('总垫底', 'Last')}</button></div><div className="grid grid-cols-5 gap-2">{CAMELS.map((c) => <button key={c} disabled={m.used.includes(c)} onClick={() => send({ a: 'race', camel: c, kind })} className="disabled:opacity-30 flex justify-center"><Cam c={c} size={48} /></button>)}</div><div className="text-xs opacity-70 text-center">{t('每只骆驼你只有一张押注牌，秘密保存到终局', 'One secret card per camel for the whole race')}</div></>}
        {tab === 'tile' && <><div className="flex gap-2"><button onClick={() => setTile(1)} className={`flex-1 rounded-xl py-2 font-black ${tile === 1 ? 'bg-emerald-500' : 'bg-white/15'}`}>＋1 {t('加速', 'Boost')}</button><button onClick={() => setTile(-1)} className={`flex-1 rounded-xl py-2 font-black ${tile === -1 ? 'bg-rose-500' : 'bg-white/15'}`}>－1 {t('陷阱', 'Trap')}</button></div><div className="grid grid-cols-5 gap-1">{free.map((i) => <button key={i} onClick={() => setAt(i)} className={`rounded-lg py-2 font-black ${at === i ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{i}</button>)}</div><button disabled={!at} onClick={() => { send({ a: 'tile', at, v: tile }); setAt(null) }} className="btn rounded-2xl py-3 bg-sky-500 font-black disabled:opacity-40">🏗 {t('放置', 'Place')}</button></>}
      </>}
      {m.race.length > 0 && <div className="mt-auto text-xs opacity-80">🔒 {t('我的总押注', 'My race bets')}: {m.race.map((b, i) => <span key={i} className="mr-2">{b.kind === 'win' ? '🏆' : '🐌'}<span style={{ color: COL[b.camel] }}>●</span></span>)}</div>}
    </div>
  )
}

const CAMIMG = (c) => `${import.meta.env?.BASE_URL || './'}assets/cards/camel-${c}.webp`
function CamSprite({ c, w = 112, flip }) {
  return <img src={CAMIMG(c)} alt="" draggable={false} style={{ width: w, maxWidth: 'none', display: 'block', transform: flip ? 'scaleX(-1)' : 'none', filter: 'drop-shadow(0 3px 2px rgba(60,30,0,.35))' }} />
}
const OUT = { textShadow: '0 2px 0 #24292e, 0 0 6px rgba(36,41,46,.9)', color: '#fff' }
export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players)
  const rank = u.final ? u.final.rank : null
  const CX = 640, CY = 392, RX = 444, RY = 206
  const posOf = (i) => { const a = (100 + 340 * (i / u.track)) * Math.PI / 180; return { x: CX + RX * Math.cos(a), y: CY + RY * Math.sin(a), flip: Math.sin(a) > 0 } }
  return <>
    <div className="absolute cute text-3xl" style={{ left: 40, top: 66, ...OUT }}>🐪 {t('第', 'Leg ')}{u.leg}{t('段', '')} · {u.phase === 'play' ? <>{t('轮到', 'Turn')} <Avatar a={by[u.turn]?.avatar} size="1.3em" />{name(u.turn)} <span className="text-xl" style={{ color: '#fde047' }}>⏱ {secs(u.deadline)}s</span></> : '🏁'}</div>
    {Array.from({ length: u.track + 1 }).map((_, i) => { const p = posOf(i); const st = u.stacks[i]
      return <div key={i}>
        <div className="no-outline absolute text-center font-black rounded-full" style={{ left: p.x - 19, top: p.y + 4, width: 38, fontSize: 20, lineHeight: '30px', color: '#4a3212', background: 'rgba(255,250,240,.85)', border: '2px solid #8a6a3a' }}>{i === 0 ? '🚩' : i === u.track ? '🏁' : i}</div>
        {u.tiles[i] && <div className={`absolute rounded-md font-black text-sm text-white px-1.5 ${u.tiles[i].v > 0 ? 'bg-emerald-500' : 'bg-rose-500'}`} style={{ left: p.x - 16, top: p.y + 36, border: '2px solid #24292e' }}>{u.tiles[i].v > 0 ? '+1' : '-1'}</div>}
        {st.map((c, k) => <div key={c} className="absolute" style={{ left: p.x - 56 + (k % 2 ? 7 : -7), top: p.y - 70 - k * 30, zIndex: 10 + k + Math.round(p.y / 10), transition: 'all .6s' }}><CamSprite c={c} flip={p.flip} /></div>)}
      </div> })}
    <div className="absolute flex gap-2 text-center" style={{ left: 640, top: 648, width: 610 }}>{CAMELS.map((c) => <div key={c} className="flex-1 rounded-xl py-0.5 tvpanel text-sm"><span style={{ color: COL[c] }} className="font-black">●</span> 🎫 {u.tickets[c] || '—'}<div className="text-xs opacity-70" style={{ minHeight: 14 }}>{u.legBets.filter((b) => b.camel === c).map((b) => by[b.pid]?.avatar && <Avatar key={b.pid} a={by[b.pid]?.avatar} size="1em" />)}</div></div>)}</div>
    <div className="absolute rounded-2xl p-3 tvpanel" style={{ left: 390, top: 250, width: 500 }}>
      <div className="text-center text-sm font-black opacity-70">{t('本段还没摇的骰子', 'Dice left this leg')}</div>
      <div className="flex gap-2 items-center justify-center my-1">{CAMELS.map((c) => <Die key={c} c={c} used={!u.dice.includes(c)} />)}</div>
      {u.lastMove && <div className="flex items-center justify-center gap-2 cute text-2xl">{t('刚刚', 'Last')} <Cam c={u.lastMove.c} size={44} /> +{u.lastMove.d}</div>}
      {u.phase === 'over' ? <div className="text-center"><div className="cute text-3xl" style={{ color: '#b45309' }}>🏆 {u.final.winners.map((p) => name(p)).join('、')}</div><div className="flex gap-1 mt-1 justify-center">{rank.map((c, i) => <div key={c} className="text-center"><Cam c={c} size={30} /><div className="text-xs">{i + 1}</div></div>)}</div></div>
        : <div className="text-base opacity-90 text-center">{[...u.log].reverse().slice(0, 3).map((l, i) => <div key={i}>{l.k === 'roll' ? `🎲 ${name(l.pid)} → ${t(...NAME[l.camel])} +${l.d}` : l.k === 'tile' ? `🏗 ${name(l.pid)} +1🪙` : l.k === 'leg' ? `🔔 ${t('一段结束', 'Leg over')}` : ''}</div>)}{!u.log.length && <div className="text-center cute text-xl">🐪 {t('比赛开始！', 'Race on!')}</div>}</div>}
    </div>
    <div className="absolute flex gap-1 flex-wrap" style={{ left: 20, top: 648, width: 610 }}>{[...u.order].sort((a, b) => u.coins[b] - u.coins[a]).map((p) => <div key={p} className={`rounded-xl px-3 py-1 tvpanel flex items-center gap-1 ${p === u.turn && u.phase === 'play' ? 'ring-4 ring-amber-300' : ''}`}><Avatar a={by[p]?.avatar} size="1.4em" />🪙{u.coins[p]}</div>)}</div>
  </>
}
