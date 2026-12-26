import { useState } from 'react'
import { shuffle } from '../../poker/engine'
import { Avatar, charSrc } from '../../components/art/Avatars'
import { secs, byIdOf, TVPanel, Spectator, RulesBox, R } from '../ui'

export const id = 'thief', icon = '🦹', zh = '怪盗大逃亡', en = 'Phantom Thief', min = 3, max = 7
export const defaults = { turns: 15 }
const COLS = 5, ROWS = 4, N = COLS * ROWS, THIEF_MS = 35000, HUNT_MS = 45000
const SUB = [[0, 7], [7, 12], [12, 19], [19, 4], [4, 10], [10, 15], [15, 0], [7, 15]]
export const pos = (i) => ({ x: 100 + (i % COLS) * 165, y: 80 + Math.floor(i / COLS) * 120 })
export const EDGES = (() => {
  const e = []
  for (let i = 0; i < N; i++) { const c = i % COLS, r = Math.floor(i / COLS)
    if (c + 1 < COLS) e.push([i, i + 1, 'taxi']); if (r + 1 < ROWS) e.push([i, i + COLS, 'taxi'])
    if ((c + r) % 2 === 0) { if (c + 2 < COLS) e.push([i, i + 2, 'bus']); if (r + 2 < ROWS) e.push([i, i + 2 * COLS, 'bus']) } }
  SUB.forEach(([a, b]) => e.push([a, b, 'subway'])); return e
})()
export const adj = (n) => EDGES.flatMap(([a, b, t]) => (a === n ? [{ to: b, type: t }] : b === n ? [{ to: a, type: t }] : []))
export const ICON = { taxi: '🚕', bus: '🚌', subway: '🚇', double: '⚡' }
const pick = (a) => a[Math.floor(Math.random() * a.length)]

export function create(ids, { turns = 15 }, ctx) {
  const thief = pick(ids), dets = ids.filter((p) => p !== thief), nodes = shuffle([...Array(N).keys()])
  const st = { order: ids.slice(), thief, dets, thiefAt: nodes[0], detAt: Object.fromEntries(dets.map((p, i) => [p, nodes[i + 1]])), turns, turn: 1, tickets: { taxi: 10, bus: 6, subway: 3, double: 1 }, left: 1, dbl: false, trail: [], seen: null, moves: {}, phase: 'thief', winner: null, reason: null, deadline: null }
  armThief(st, ctx); return st
}
const armThief = (st, ctx) => { st.phase = 'thief'; st.left = 1; st.dbl = false; st.deadline = Date.now() + THIEF_MS; ctx?.timer('t', THIEF_MS); if (!thiefOptions(st).length) end(st, 'detectives', 'stuck', ctx) }
export const thiefOptions = (st) => adj(st.thiefAt).filter((o) => st.tickets[o.type] > 0 && !Object.values(st.detAt).includes(o.to))
function end(st, w, why, ctx) { st.phase = 'over'; st.winner = w; st.reason = why; st.deadline = null; ctx?.timer('t', null) }
function thiefMove(st, to, type, ctx) {
  const opts = thiefOptions(st).filter((o) => o.to === to && (!type || o.type === type)); if (!opts.length) return 'illegal move'
  const o = opts[0]; st.tickets[o.type]--; st.thiefAt = to; st.trail.push({ turn: st.turn, type: o.type, dbl: st.dbl })
  st.left--
  if (st.left > 0) { if (!thiefOptions(st).length) { st.left = 0 } else return null }
  if (st.turn % 3 === 0) st.seen = { node: st.thiefAt, turn: st.turn }
  st.phase = 'hunt'; st.moves = {}; st.deadline = Date.now() + HUNT_MS; ctx?.timer('t', HUNT_MS); return null
}
function hunt(st, ctx) {
  st.dets.forEach((p) => { if (st.moves[p] !== undefined) st.detAt[p] = st.moves[p] })
  if (st.dets.some((p) => st.detAt[p] === st.thiefAt)) return end(st, 'detectives', 'caught', ctx)
  if (st.turn >= st.turns) return end(st, 'thief', 'escaped', ctx)
  st.turn++; armThief(st, ctx)
}
// when the clock moves for the thief it takes every step still owed, so a double move cannot be left half done
function autoThief(st, ctx) { do { const o = pick(thiefOptions(st)); if (!o) return; thiefMove(st, o.to, o.type, ctx) } while (st.phase === 'thief') }
export function handle(st, pid, m, ctx) {
  if (m.a === 'next' && ctx.isHost) { if (st.phase === 'thief') autoThief(st, ctx); else if (st.phase === 'hunt') hunt(st, ctx); return null }
  if (st.phase === 'thief' && pid === st.thief) {
    if (m.a === 'double') { if (st.tickets.double > 0 && !st.dbl && st.left === 1) { st.tickets.double--; st.dbl = true; st.left = 2 } return null }
    if (m.a === 'move') return thiefMove(st, Number(m.to), m.by, ctx) // m.type is the envelope's own 'mg'
  } else if (st.phase === 'hunt' && st.dets.includes(pid) && st.moves[pid] === undefined) {
    if (m.a === 'stay') st.moves[pid] = st.detAt[pid]
    else if (m.a === 'move') { const to = Number(m.to); if (!adj(st.detAt[pid]).some((o) => o.to === to)) return 'illegal move'; st.moves[pid] = to } else return null
    if (st.dets.every((p) => st.moves[p] !== undefined)) hunt(st, ctx)
  }
  return null
}
export function onTimer(st, n, ctx) { if (st.phase === 'thief') autoThief(st, ctx); else if (st.phase === 'hunt') hunt(st, ctx) }
export const pub = (st) => ({
  phase: st.phase, order: st.order, thief: st.thief, dets: st.dets, detAt: st.detAt, turn: st.turn, turns: st.turns, trail: st.trail, seen: st.seen, locked: Object.keys(st.moves), deadline: st.deadline,
  tickets: st.tickets, winner: st.winner, reason: st.reason, thiefAt: st.phase === 'over' ? st.thiefAt : null, dbl: st.dbl,
})
export const priv = (st, pid) => {
  if (pid === st.thief) return { role: 'thief', at: st.thiefAt, options: st.phase === 'thief' ? thiefOptions(st) : [], left: st.left }
  if (st.dets.includes(pid)) return { role: 'det', at: st.detAt[pid], options: adj(st.detAt[pid]), moved: st.moves[pid] !== undefined }
  return null
}

export function Settings({ settings, set }) {
  return <div><div className="font-bold">回合 / Turns</div><div className="flex gap-2">{[12, 15, 18].map((n) => <button key={n} onClick={() => set({ turns: n })} className={`flex-1 rounded-xl py-2 font-black ${settings.turns === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}</button>)}</div></div>
}
export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="身份 Roles">随机一人是怪盗，其余是侦探。大家都知道谁是怪盗，但怪盗躲在地图上看不见。 / One random player is the Phantom Thief; everyone else is a Detective. The thief is hidden on the map.</R>
    <R k="怪盗 Thief">每回合先秘密移动一步，使用 🚕 / 🚌 / 🚇 车票（有限！），整局有一次 ⚡ 双倍移动。每 3 回合电视会闪现怪盗的位置。 / Moves secretly with limited taxi/bus/subway tickets and one ⚡ Double Move. Every 3rd turn the TV reveals where they are.</R>
    <R k="侦探 Detectives">侦探们互相商量，然后各自点选相邻的车站移动一步（或原地不动）。电视会显示怪盗用了什么交通工具。 / Talk it out, then each tap an adjacent station (or stay). The TV shows which transport the thief used.</R>
    <R k="胜负 Win">侦探走到怪盗所在的站 = 抓到！怪盗撑过所有回合 = 逃脱！ / Land on the thief's station to catch them. The thief wins by surviving every turn.</R>
  </RulesBox>
}

const BOARD = `${import.meta.env?.BASE_URL || './'}assets/thief-board.jpg`
const Sprite = ({ a, x, y, r, ring, glow }) => <g>
  <circle cx={x} cy={y} r={r + 3} fill={ring} stroke="#fff" strokeWidth="3" style={glow ? { filter: 'drop-shadow(0 0 6px #f472b6)' } : undefined} />
  <clipPath id={`c${Math.round(x)}_${Math.round(y)}`}><circle cx={x} cy={y} r={r} /></clipPath>
  <image href={charSrc(a)} x={x - r * 1.25} y={y - r * 1.2} width={r * 2.5} height={r * 2.5} style={{ maxWidth: 'none' }} clipPath={`url(#c${Math.round(x)}_${Math.round(y)})`} />
</g>
export function MapSvg({ by, detAt = {}, thiefAt = null, ghost = null, options = [], onPick = null, locked = [], me = null, thief = null }) {
  const opt = new Set(options.map((o) => o.to))
  const ta = by[thief]?.avatar
  return (
    <svg viewBox="0 0 860 520" className="w-full rounded-3xl" style={{ background: '#1e2a3a', border: '3px solid #24292e' }}>
      <image href={BOARD} x="0" y="0" width="860" height="520" preserveAspectRatio="none" style={{ maxWidth: 'none' }} />
      {Array.from({ length: N }).map((_, i) => { const P = pos(i), ok = opt.has(i); return <g key={i} onClick={ok && onPick ? () => onPick(i) : undefined} style={{ cursor: ok ? 'pointer' : 'default' }}>
        <circle cx={P.x} cy={P.y} r={44} fill="transparent" /><circle cx={P.x} cy={P.y} r={ok ? 28 : 24} fill={ok ? '#fde047' : '#6b4a2b'} stroke={ok ? '#fff' : '#e8dcc0'} strokeWidth="4" className={ok ? 'bob' : ''} /><text x={P.x} y={P.y + 7} textAnchor="middle" fontSize="20" fontWeight="900" fill={ok ? '#35165f' : '#fff3d6'}>{i + 1}</text></g> })}
      {ghost !== null && (() => { const P = pos(ghost); return <g><circle cx={P.x} cy={P.y} r={36} fill="none" stroke="#f472b6" strokeWidth="5" strokeDasharray="8 6" />{ta ? <Sprite a={ta} x={P.x} y={P.y - 52} r={16} ring="#f472b6" glow /> : <text x={P.x} y={P.y - 42} textAnchor="middle" fontSize="28">🦹</text>}</g> })()}
      {thiefAt !== null && (() => { const P = pos(thiefAt); return ta ? <g><Sprite a={ta} x={P.x} y={P.y - 4} r={26} ring="#f472b6" glow /><text x={P.x + 22} y={P.y - 22} fontSize="22">🦹</text></g> : <text x={P.x} y={P.y + 14} textAnchor="middle" fontSize="44">🦹</text> })()}
      {Object.entries(detAt).map(([p, n]) => { const P = pos(n), off = Object.keys(detAt).indexOf(p) * 7 - 12; return <g key={p}><Sprite a={by[p]?.avatar} x={P.x + off} y={P.y - 28} r={19} ring={p === me ? '#38bdf8' : '#6366f1'} />{locked.includes(p) && <circle cx={P.x + off + 16} cy={P.y - 44} r={7} fill="#4ade80" stroke="#fff" strokeWidth="2" />}</g> })}
    </svg>
  )
}
export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg, [fork, setFork] = useState(null) // a station the thief can reach two ways
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players)
  const ways = fork !== null && m.role === 'thief' && u.phase === 'thief' ? m.options.filter((o) => o.to === fork) : []
  const go = (to) => {
    if (m.role === 'thief' && m.options.filter((o) => o.to === to).length > 1) return setFork(to)
    setFork(null); send({ a: 'move', to })
  }
  const head = <div className="flex items-center"><span className="cute text-lg">{m.role === 'thief' ? '🦹' : '🕵️'} {u.turn}/{u.turns}</span><span className="ml-2 text-sm">{['taxi', 'bus', 'subway'].map((k) => `${ICON[k]}${u.tickets[k]}`).join(' ')} {u.tickets.double > 0 ? '⚡1' : ''}</span><span className="ml-auto font-black text-amber-300">⏱ {secs(u.deadline)}s</span></div>
  if (u.phase === 'over') return <div className="flex-1 flex flex-col items-center justify-center text-center p-6 gap-2"><div className="text-6xl">{u.winner === 'thief' ? '🦹' : '🚔'}</div><div className="cute text-3xl text-amber-300">{u.winner === 'thief' ? t('怪盗成功逃脱！', 'The thief escaped!') : t('抓到怪盗了！', 'Thief caught!')}</div></div>
  const canMove = m.role === 'thief' ? u.phase === 'thief' && m.options.length > 0 : u.phase === 'hunt' && !m.moved
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">{head}
      <div className="text-center text-sm">{m.role === 'thief' ? (u.phase === 'thief' ? t('你是怪盗！选择一个发亮的车站逃跑', "You're the Thief! Pick a glowing station") + (m.left > 1 ? ' ×2' : '') : t('侦探们正在行动…', 'Detectives are moving…')) : (m.moved ? t('已移动，等待队友…', 'Moved – waiting…') : u.phase === 'hunt' ? t('商量好后点选发亮的相邻车站', 'Discuss, then tap a glowing neighbour') : t('怪盗正在逃跑…', 'Thief is moving…'))}</div>
      <MapSvg by={by} detAt={u.detAt} thiefAt={m.role === 'thief' ? m.at : null} thief={u.thief} ghost={m.role === 'det' && u.seen ? u.seen.node : null} options={canMove ? m.options : []} locked={u.locked} me={me.pid} onPick={go} />
      {ways.length > 1 && <div className="flex gap-2">{ways.map((o) => <button key={o.type} onClick={() => { setFork(null); send({ a: 'move', to: o.to, by: o.type }) }} className="btn flex-1 rounded-2xl py-3 bg-amber-400 text-[#35165f] font-black">{ICON[o.type]} #{o.to + 1}</button>)}</div>}
      {m.role === 'thief' && u.phase === 'thief' && u.tickets.double > 0 && m.left === 1 && <button onClick={() => send({ a: 'double' })} className="btn rounded-2xl py-2 bg-fuchsia-500 font-black">⚡ {t('双倍移动', 'Double Move')}</button>}
      {m.role === 'det' && u.phase === 'hunt' && !m.moved && <button onClick={() => send({ a: 'stay' })} className="btn rounded-2xl py-2 bg-white/15 font-black">⏸ {t('原地不动', 'Stay')}</button>}
      <div className="text-xs opacity-80 text-center">{t('怪盗足迹', 'Thief trail')}: {u.trail.map((x) => (u.seen && x.turn === u.seen.turn ? '📍' : '') + ICON[x.type]).join(' ')}</div>
    </div>
  )
}
export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players)
  return <>
    <div className="absolute cute text-3xl" style={{ left: 40, top: 66 }}>🦹 {t('回合', 'Turn')} {u.turn}/{u.turns} · {u.phase === 'thief' ? <>{t('怪盗行动中…', 'Thief on the move…')}</> : u.phase === 'hunt' ? <>{t('侦探行动！', 'Detectives, move!')} <span className="text-amber-300 text-2xl">⏱ {secs(u.deadline)}s</span></> : ''}{(u.turn % 3 === 0 && u.phase === 'hunt') ? ' 📍' : ''}</div>
    <div className="absolute" style={{ left: 40, top: 110, width: 860 }}><MapSvg by={by} thief={u.thief} detAt={u.detAt} thiefAt={u.phase === 'over' ? u.thiefAt : u.phase === 'hunt' && u.seen && u.seen.turn === u.turn ? u.seen.node : null} ghost={u.seen && u.seen.turn !== u.turn ? u.seen.node : null} locked={u.locked} /></div>
    <div className="absolute cute text-2xl text-center" style={{ left: 40, top: 640, width: 860 }}>{u.phase === 'over' ? (u.winner === 'thief' ? t('🦹 怪盗成功逃脱！', '🦹 The Thief escaped!') : t('🚔 侦探们抓到了怪盗！', '🚔 Thief caught!')) : u.seen ? `📍 ${t('第', 'Turn ')}${u.seen.turn}${t('回合曾在 ', ' seen at ')}#${u.seen.node + 1}` : t('怪盗还没露面…', 'Thief not seen yet…')}</div>
    <TVPanel><div className="cute text-2xl mb-2">🦹 <Avatar a={by[u.thief]?.avatar} size="1.3em" />{name(u.thief)}</div><div className="text-lg mb-2">{['taxi', 'bus', 'subway'].map((k) => `${ICON[k]}${u.tickets[k]}`).join('  ')} {u.dbl ? '⚡' : u.tickets.double ? '⚡1' : ''}</div>
      <div className="text-sm opacity-80 mb-1">{t('怪盗使用的交通', 'Transport used')}</div><div className="flex flex-wrap gap-1 text-2xl">{u.trail.map((x, i) => <span key={i} className={u.seen && x.turn === u.seen.turn ? 'rounded bg-pink-400/40' : ''}>{ICON[x.type]}</span>)}</div>
      <div className="cute text-xl mt-3">🕵️ {t('侦探', 'Detectives')}</div>{u.dets.map((p) => <div key={p} className="text-lg"><Avatar a={by[p]?.avatar} size="1.3em" />{name(p)} {u.locked.includes(p) ? '✅' : ''}</div>)}
      <div className="mt-3 text-xs opacity-70 leading-relaxed">🚕 {t('黄线', 'yellow')} · 🚌 {t('绿线', 'green')} · 🚇 {t('红虚线', 'red dashed')}</div></TVPanel>
  </>
}
