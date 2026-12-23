import { useEffect } from 'react'
import { Avatar, charSrc } from '../../components/art/Avatars'
import { sfx } from '../../utils/soundEngine'
import { secs, byIdOf, TVPanel, Spectator, RulesBox, R } from '../ui'
import { W, H, LEVELS, loadLevel, trace, move, rotate, gateOpen, adjacentMirrors } from './engine'

export const id = 'mirror', icon = '🔮', zh = '灵镜迷阵', en = 'Spirit Mirror Lab', min = 2, max = 4
export const defaults = { limit: 240 }
const CLEAR_MS = 5000

function arm(st, ctx) { st.phase = 'play'; st.lv = loadLevel(st.level, st.order.length); st.moves = 0; st.deadline = Date.now() + st.limit * 1000; ctx?.timer('t', st.limit * 1000) }
export function create(ids, { limit = 240 }, ctx) {
  const st = { order: ids.slice(), limit, level: 0, results: [] }
  arm(st, ctx); return st
}
function finish(st, solved, ctx) { st.results.push(solved); st.phase = 'clear'; st.deadline = Date.now() + CLEAR_MS; ctx?.timer('t', CLEAR_MS) }
function advance(st, ctx) {
  if (st.level + 1 >= LEVELS.length) { st.phase = 'over'; st.deadline = null; ctx?.timer('t', null); return }
  st.level++; arm(st, ctx)
}
export function handle(st, pid, m, ctx) {
  if (m.a === 'next' && ctx.isHost) { if (st.phase === 'play') finish(st, false, ctx); else if (st.phase === 'clear') advance(st, ctx); return null }
  const i = st.order.indexOf(pid)
  if (i < 0) return 'not playing'
  if (st.phase !== 'play') return null
  let done = false
  if (m.a === 'move') done = move(st.lv, i, String(m.d)) // bumping a wall is silent, not an error
  else if (m.a === 'rotate') done = rotate(st.lv, i, String(m.key))
  else if (m.a === 'reset') { st.lv = loadLevel(st.level, st.order.length); st.moves = 0; return null }
  if (!done) return null
  st.moves++
  if (trace(st.lv).hit) finish(st, true, ctx)
  return null
}
export function onTimer(st, name, ctx) { if (st.phase === 'play') finish(st, false, ctx); else if (st.phase === 'clear') advance(st, ctx) }
export const pub = (st) => ({
  phase: st.phase, order: st.order, level: st.level, total: LEVELS.length, results: st.results, moves: st.moves, deadline: st.deadline,
  cells: st.lv.cells.map((r) => r.join('')), mirrors: st.lv.mirrors, players: st.lv.players.map((p, i) => ({ pid: st.order[i], x: p.x, y: p.y })),
  gates: { A: gateOpen(st.lv, 'A'), B: gateOpen(st.lv, 'B') }, ...trace(st.lv),
})
export const priv = (st, pid) => {
  const i = st.order.indexOf(pid)
  return i < 0 ? null : { i, adj: adjacentMirrors(st.lv, i) }
}

export function Settings({ settings, set }) {
  return <div><div className="font-bold">每关时间 / Time per level</div><div className="flex gap-2">{[150, 240, 360].map((n) => <button key={n} onClick={() => set({ limit: n })} className={`flex-1 rounded-xl py-2 font-black ${settings.limit === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}s</button>)}</div></div>
}
export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="目标 Goal">全员合作：转动镜子，让灵光射中出口水晶。共 4 关。 / Co-op: rotate mirrors so the spirit beam hits the exit crystal. 4 levels.</R>
    <R k="移动 Move">用手机方向键走格子；走到镜子旁边就能转动它。 / Walk with the arrow pad; stand next to a mirror to rotate it.</R>
    <R k="机关 Plates">踩住圆形机关，同色闸门才会打开，离开就关上。 / Stand on a plate to hold the matching gate open.</R>
    <R k="符文 Runes">两个紫色符文相通，人和光束都能传送。卡住了就按「重置本关」。 / The paired runes teleport people and light. Stuck? Press Reset.</R>
  </RulesBox>
}

const S = 82
const C = (n) => n * S + S / 2
const PLATE = { a: '#f59e0b', b: '#38bdf8' }
const RING = ['#f472b6', '#4ade80', '#facc15', '#60a5fa']

export function Board({ u, by, me = null, adj = [], onRotate = null }) {
  return (
    <svg viewBox={`0 0 ${W * S} ${H * S}`} className="w-full rounded-2xl" style={{ display: 'block', background: '#14202b', border: '4px solid #24292e' }}>
      {u.cells.map((row, y) => row.split('').map((c, x) => {
        const k = `${x},${y}`, gate = c === 'A' || c === 'B', open = gate && u.gates[c]
        return <g key={k} transform={`translate(${x * S},${y * S})`}>
          <rect x="1" y="1" width={S - 2} height={S - 2} rx="10" fill={c === '#' ? '#5b4636' : (x + y) % 2 ? '#213243' : '#1d2c3b'} />
          {c === '#' && <path d={`M4 ${S / 2}H${S - 4}M${S / 2} 4V${S / 2}M${S / 4} ${S / 2}V${S - 4}`} stroke="#3d2e22" strokeWidth="4" fill="none" />}
          {(c === 'a' || c === 'b') && <g><circle cx={S / 2} cy={S / 2} r="27" fill="none" stroke={PLATE[c]} strokeWidth="6" /><circle cx={S / 2} cy={S / 2} r="12" fill={PLATE[c]} /></g>}
          {gate && <g opacity={open ? 0.25 : 1}><rect x="8" y="8" width={S - 16} height={S - 16} rx="8" fill={PLATE[c.toLowerCase()]} />{[24, 41, 58].map((px) => <rect key={px} x={px - 3} y="12" width="6" height={S - 24} rx="3" fill="#24292e" />)}</g>}
          {c === '1' && <g><circle cx={S / 2} cy={S / 2} r="30" fill="#7c3aed" opacity="0.55" /><circle cx={S / 2} cy={S / 2} r="22" fill="none" stroke="#e9d5ff" strokeWidth="4" strokeDasharray="10 7"><animateTransform attributeName="transform" type="rotate" from={`0 ${S / 2} ${S / 2}`} to={`360 ${S / 2} ${S / 2}`} dur="4s" repeatCount="indefinite" /></circle></g>}
          {'<>^v'.includes(c) && <g><circle cx={S / 2} cy={S / 2} r="28" fill="#fde047" stroke="#fff" strokeWidth="4" /><text x={S / 2} y={S / 2 + 11} textAnchor="middle" fontSize="32" fill="#713f12">{{ '>': '▶', '<': '◀', '^': '▲', v: '▼' }[c]}</text></g>}
          {c === '*' && <g style={{ filter: u.hit ? 'drop-shadow(0 0 16px #67e8f9)' : 'none' }}><path d="M41 8 66 32 41 74 16 32Z" fill={u.hit ? '#a5f3fc' : '#22d3ee'} stroke="#fff" strokeWidth="4" /><path d="M16 32H66M41 8 30 32 41 74 52 32Z" stroke="#fff" strokeWidth="2" fill="none" opacity="0.7" /></g>}
        </g>
      }))}
      {u.segments.map((seg, i) => <g key={i} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <polyline points={seg.map(([x, y]) => `${C(x)},${C(y)}`).join(' ')} stroke={u.hit ? '#67e8f9' : '#fde047'} strokeWidth="16" opacity="0.35" />
        <polyline points={seg.map(([x, y]) => `${C(x)},${C(y)}`).join(' ')} stroke="#fff" strokeWidth="5" />
      </g>)}
      {Object.entries(u.mirrors).map(([k, m]) => {
        const [x, y] = k.split(',').map(Number), can = adj.includes(k)
        return <g key={k} transform={`translate(${x * S},${y * S})`} onClick={can && onRotate ? () => onRotate(k) : undefined} style={{ cursor: can && onRotate ? 'pointer' : 'default' }}>
          <rect x="4" y="4" width={S - 8} height={S - 8} rx="10" fill="transparent" stroke={can ? '#fde047' : 'none'} strokeWidth="5" />
          <line x1="14" y1={m === '/' ? S - 14 : 14} x2={S - 14} y2={m === '/' ? 14 : S - 14} stroke="#8b5e34" strokeWidth="18" strokeLinecap="round" />
          <line x1="16" y1={m === '/' ? S - 16 : 16} x2={S - 16} y2={m === '/' ? 16 : S - 16} stroke="#dbeafe" strokeWidth="8" strokeLinecap="round" />
        </g>
      })}
      {u.players.map((p, i) => <g key={p.pid} style={{ transform: `translate(${C(p.x)}px, ${C(p.y)}px)`, transition: 'transform .18s' }}>
        <circle r="31" fill={RING[i % 4]} stroke="#fff" strokeWidth={p.pid === me ? 7 : 3} />
        <clipPath id={`mir${i}`}><circle r="27" /></clipPath>
        <image href={charSrc(by[p.pid]?.avatar)} x="-34" y="-33" width="68" height="68" clipPath={`url(#mir${i})`} style={{ maxWidth: 'none' }} />
      </g>)}
    </svg>
  )
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, by = byIdOf(pub.players), m = me.mg, L = LEVELS[u.level]
  if (!m) return <Spectator t={t} />
  if (u.phase === 'over') return <div className="flex-1 flex flex-col items-center justify-center text-center p-6 gap-2"><div className="text-6xl">🔮</div><div className="cute text-3xl text-amber-300">{t('解开了', 'Solved')} {u.results.filter(Boolean).length}/{u.total}</div></div>
  const pad = (d, arrow, cls) => <button onClick={() => send({ a: 'move', d })} disabled={u.phase !== 'play'} className={`btn bg-sky-500 !text-3xl !py-3 ${cls}`}>{arrow}</button>
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="flex justify-between items-center"><span className="cute text-lg">🔮 {u.level + 1}/{u.total} · {t(L.zh, L.en)}</span><span className="cute text-lg text-amber-300">⏱ {secs(u.deadline)}s</span></div>
      <Board u={u} by={by} me={me.pid} adj={m.adj} onRotate={(key) => send({ a: 'rotate', key })} />
      {u.phase === 'clear' ? <div className="cute text-2xl text-center">{u.results[u.results.length - 1] ? t('✨ 过关！', '✨ Solved!') : t('⌛ 本关跳过', '⌛ Level missed')}</div> : <>
        <div className="grid grid-cols-3 gap-2">
          <span />{pad('up', '▲', '')}<span />
          {pad('left', '◀', '')}
          <button onClick={() => send({ a: 'rotate', key: m.adj[0] })} disabled={!m.adj.length} className="btn bg-amber-400 !py-3">🔄 {t('转镜', 'Rotate')}</button>
          {pad('right', '▶', '')}
          <span />{pad('down', '▼', '')}<span />
        </div>
        <button onClick={() => send({ a: 'reset' })} className="rounded-xl bg-white/10 py-2 text-sm">↺ {t('重置本关', 'Reset level')}</button>
      </>}
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), L = LEVELS[u.level], n = u.results.length
  useEffect(() => { if (n) (u.results[n - 1] ? sfx.fanfare : sfx.lose)() }, [n]) // eslint-disable-line
  return <>
    <div className="absolute cute text-3xl" style={{ left: 40, top: 62 }}>🔮 {u.level + 1}/{u.total} · {t(L.zh, L.en)} {u.phase === 'play' && <span className="text-amber-300">⏱ {secs(u.deadline)}s</span>}</div>
    <div className="absolute" style={{ left: 40, top: 108, width: 780 }}><Board u={u} by={by} /></div>
    <div className="absolute cute text-2xl text-center" style={{ left: 40, top: 668, width: 780 }}>{u.phase === 'over' ? `🏁 ${t('解开了', 'Solved')} ${u.results.filter(Boolean).length}/${u.total}` : u.phase === 'clear' ? (u.results[n - 1] ? t('✨ 灵光归位！', '✨ The crystal awakens!') : t('⌛ 时间到，下一关', '⌛ Out of time, next level')) : t(...L.tip)}</div>
    <TVPanel>
      <div className="cute text-2xl mb-2">👫 {t('探阵者', 'Explorers')}</div>
      {u.order.map((p, i) => <div key={p} className="flex items-center gap-2 text-lg mb-1"><span className="inline-block w-4 h-4 rounded-full shrink-0" style={{ background: RING[i % 4] }} /><Avatar a={by[p]?.avatar} size="1.3em" /><span className="truncate">{name(p)}</span></div>)}
      <div className="mt-3 flex gap-2 text-2xl">{Array.from({ length: u.total }, (_, i) => <span key={i}>{i < n ? (u.results[i] ? '⭐' : '✖️') : '⚪'}</span>)}</div>
      <div className="mt-2 text-sm opacity-80">{t('步数', 'Moves')}：{u.moves}</div>
    </TVPanel>
  </>
}
