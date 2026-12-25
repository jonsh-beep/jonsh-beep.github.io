import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, Who, R, TVPanel } from '../ui'
import { say } from '../../utils/voiceModerator'
import * as E from './engine'

export const id = 'land', icon = '🏯', zh = '山河拼图', en = 'Mountains & Rivers', min = 2, max = 5
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

const COLORS = ['#d9463f', '#2f6fd0', '#f4c22b', '#8d4bc2', '#25282e']
const colorOf = (u, pid) => COLORS[u.order.indexOf(pid) % COLORS.length]
const TYPE = { town: ['🏯', '城镇', 'Town'], road: ['🛤️', '道路', 'Road'], temple: ['⛩️', '古寺', 'Temple'] }

export function Settings({ settings, set }) {
  const s = { ...E.defaults, ...settings }
  const Btn = ({ on, onClick, children }) => <button onClick={onClick} className={`flex-1 rounded-xl py-2 px-1 font-black text-sm ${on ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{children}</button>
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">地块数量 / Tiles</div>
      <div className="flex gap-2">{[[30, '短 Short'], [45, '标准 Normal'], [E.DECK_SIZE, '长 Long']].map(([n, label]) => <Btn key={n} on={s.tiles === n} onClick={() => set({ tiles: n })}>{label}<br />{n}</Btn>)}</div>
      <div className="font-bold">每回合秒数 / Seconds per turn</div>
      <div className="flex gap-2">{[30, 60, 90].map((n) => <Btn key={n} on={s.turnSec === n} onClick={() => set({ turnSec: n })}>{n}s</Btn>)}</div>
    </div>
  )
}

export function Rules({ big }) {
  return (
    <div className={`flex flex-col ${big ? 'text-xl gap-3' : 'text-base gap-3'}`}>
      <R k="回合 Turn">抽一块地形，旋转后拼到地图上，边缘要对得上（城接城、路接路、竹林接竹林）。 / Draw a tile, rotate it and place it so every touching edge matches.</R>
      <R k="随从 Follower">可在刚放的地块上派 1 个随从占住城镇、道路或古寺（已有人占的不行）。每人 7 个，算完分收回。 / Optionally claim a town, road or temple on that tile if nobody holds it. You have 7; they return after scoring.</R>
      <R k="完成 Finished">城镇：每块 2 分，每个灯笼 +2。道路：每块 1 分。古寺：周围 8 格填满得 9 分。人数多者得分，平手都得。 / Town: 2 per tile and per lantern. Road: 1 per tile. Temple: 9 when surrounded. Most followers scores; ties all score.</R>
      <R k="终局 End">地块用完后，未完成的城镇每块/每灯笼 1 分，道路每块 1 分，古寺 1 + 周围块数。 / Unfinished at the end: 1 per tile or lantern; temple 1 + neighbours.</R>
    </div>
  )
}

// ---- tile art: drawn unrotated in 100×100 units, then turned as a whole ----
const MID = [[50, 0], [100, 50], [50, 100], [0, 50]]
const turnPt = ([x, y], rot) => { for (let i = 0; i < rot % 4; i++) [x, y] = [100 - y, x]; return [x, y] }

function townShape(sides) {
  if (sides.length === 4) return { d: 'M0 0H100V100H0Z', turn: 0 }
  if (sides.length === 1) return { d: 'M0 0 Q50 62 100 0Z', turn: sides[0] }
  if (sides.length === 3) { const gap = [0, 1, 2, 3].find((s) => !sides.includes(s)); return { d: 'M0 100 V0 H100 V100 Q50 45 0 100Z', turn: (gap + 2) % 4 } }
  const [a, b] = sides
  if (b - a === 2) return { d: 'M0 0 Q50 40 100 0 V100 Q50 60 0 100Z', turn: a === 1 ? 0 : 1 }
  return { d: 'M0 0 H100 V100 Q48 52 0 0Z', turn: b - a === 1 ? a : 3 } // two neighbouring sides
}

// where a follower stands for each feature (before rotation)
export function anchor(t, f) {
  const feat = E.features(t)[f]
  if (feat.type === 'temple') return [50, 50]
  const s = feat.sides
  if (feat.type === 'road') {
    if (s.length === 2) return [(MID[s[0]][0] + 100 + MID[s[1]][0]) / 4, (MID[s[0]][1] + 100 + MID[s[1]][1]) / 4]
    return [(MID[s[0]][0] * 2 + 50) / 3, (MID[s[0]][1] * 2 + 50) / 3]
  }
  if (s.length === 1) return turnPt([50, 15], s[0])
  if (s.length === 4) return [50, 50]
  if (s.length === 3) return turnPt([50, 30], ([0, 1, 2, 3].find((x) => !s.includes(x)) + 2) % 4)
  if (s[1] - s[0] === 2) return [50, 50]
  return turnPt([72, 28], s[1] - s[0] === 1 ? s[0] : 3)
}

function House({ x, y, s = 1, roof = '#b4463a' }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-8" y="-2" width="16" height="11" fill="#fff1d6" stroke="#4a2e1c" strokeWidth="2" />
      <path d="M-13 0 Q-6 -3 0 -12 Q6 -3 13 0Z" fill={roof} stroke="#4a2e1c" strokeWidth="2" strokeLinejoin="round" />
    </g>
  )
}

export function TileArt({ t, rot = 0 }) {
  const d = E.TILES[t]
  const single = d.roads.filter((s) => s.length === 1)
  const upright = (x, y, child) => <g transform={`rotate(${-rot * 90} ${x} ${y})`}>{child}</g>
  return (
    <g transform={`rotate(${rot * 90} 50 50)`}>
      <rect width="100" height="100" fill="#8fbf6a" />
      {[[16, 24], [30, 76], [72, 68], [82, 34], [52, 88], [20, 52]].map(([x, y]) => <path key={x} d={`M${x} ${y} v-12 m0 6 l6 -5 m-6 1 l-6 -5`} stroke="#4f8a45" strokeWidth="2.5" fill="none" strokeLinecap="round" />)}
      {d.roads.map((s, i) => {
        const path = s.length === 2 ? `M${MID[s[0]]} Q50 50 ${MID[s[1]]}` : `M${MID[s[0]]} L50 50`
        return <g key={i} fill="none"><path d={path} stroke="#7d6648" strokeWidth="17" /><path d={path} stroke="#f3e3bd" strokeWidth="11" /></g>
      })}
      {d.towns.map((sides, i) => {
        // two separate towns on neighbouring sides are drawn shallower so they read as two
        const apart = d.towns.length === 2 && d.e !== 'tftf'
        const sh = apart ? { d: 'M2 0 Q50 44 98 0Z', turn: sides[0] } : townShape(sides)
        return <path key={i} d={sh.d} transform={`rotate(${sh.turn * 90} 50 50)`} fill="#d9a45f" stroke="#6d4224" strokeWidth="4" />
      })}
      {d.towns.map((sides, i) => {
        const [x, y] = anchor(t, i)
        return <g key={'h' + i}>{upright(x, y, <><House x={x - (sides.length > 1 ? 11 : 9)} y={y + 1} s={0.75} /><House x={x + (sides.length > 1 ? 10 : 9)} y={y - 1} s={0.75} roof="#3f6f8c" /></>)}</g>
      })}
      {d.lantern && (() => { const [x, y] = anchor(t, 0); return upright(x, y + 18, <g><ellipse cx={x} cy={y + 18} rx="7" ry="9" fill="#e0342b" stroke="#4a1a10" strokeWidth="2" /><path d={`M${x - 5} ${y + 9}h10M${x - 5} ${y + 27}h10M${x} ${y + 27}v4`} stroke="#ffd35a" strokeWidth="3" /></g>) })()}
      {single.length >= 3 && upright(50, 50, <House x={50} y={50} s={1.3} roof="#8a6a3a" />)}
      {d.temple && upright(50, 50, <g stroke="#4a2e1c" strokeWidth="2.5" strokeLinejoin="round">
        <circle cx="50" cy="50" r="27" fill="#e9dfc0" />
        <rect x="37" y="50" width="26" height="18" fill="#c8473a" /><rect x="45" y="56" width="10" height="12" fill="#4a2e1c" />
        <path d="M29 52 Q42 49 50 36 Q58 49 71 52Z" fill="#2f7f74" /><path d="M36 40 Q45 38 50 28 Q55 38 64 40Z" fill="#2f7f74" />
      </g>)}
      <rect width="100" height="100" fill="none" stroke="rgba(36,41,46,.55)" strokeWidth="2" />
    </g>
  )
}

export const TilePic = ({ t, rot = 0, size = 100, children }) => <svg width={size} height={size} viewBox="0 0 100 100" style={{ display: 'block', borderRadius: size * 0.08 }}><TileArt t={t} rot={rot} />{children}</svg>

function Follower({ x, y, color, s = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-6 -6 C-9 -20 9 -20 6 -6 L17 -1 V5 L8 4 L12 17 H3 L0 10 L-3 17 H-12 L-8 4 L-17 5 V-1Z" fill={color} stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
    </g>
  )
}

// bounding box (in cells) of everything on the table, at least minW × minH
function bounds(cells, minW, minH) {
  let x0 = Math.min(...cells.map((c) => c.x)), x1 = Math.max(...cells.map((c) => c.x))
  let y0 = Math.min(...cells.map((c) => c.y)), y1 = Math.max(...cells.map((c) => c.y))
  if (x1 - x0 + 1 < minW) { const pad = minW - (x1 - x0 + 1); x0 -= Math.floor(pad / 2); x1 += Math.ceil(pad / 2) }
  if (y1 - y0 + 1 < minH) { const pad = minH - (y1 - y0 + 1); y0 -= Math.floor(pad / 2); y1 += Math.ceil(pad / 2) }
  return { x0, y0, cols: x1 - x0 + 1, rows: y1 - y0 + 1 }
}

// placed tiles and followers, as SVG children in cell×100 coordinates
function MapLayer({ u }) {
  return (
    <>
      {u.board.map((c) => <g key={E.key(c.x, c.y)} transform={`translate(${c.x * 100} ${c.y * 100})`}><TileArt t={c.t} rot={c.rot} /></g>)}
      {u.last && <rect x={u.last.x * 100 + 3} y={u.last.y * 100 + 3} width="94" height="94" fill="none" stroke="#ffd12e" strokeWidth="7" />}
      {u.followers.map((w) => {
        const c = u.board.find((b) => b.x === w.x && b.y === w.y)
        const [x, y] = turnPt(anchor(c.t, w.f), c.rot)
        return <Follower key={`${w.x},${w.y},${w.f}`} x={w.x * 100 + x} y={w.y * 100 + y} color={colorOf(u, w.pid)} s={1.25} />
      })}
    </>
  )
}

function PhoneMap({ u, spots, rot, pick, onSpot }) {
  const box = useRef(null)
  const b = bounds([...u.board, ...spots], 5, 4)
  const cell = Math.max(42, Math.min(68, Math.floor(343 / b.cols)))
  const focus = u.last || { x: 0, y: 0 }
  useEffect(() => {
    const el = box.current
    if (!el) return
    el.scrollLeft = (focus.x - b.x0 + 0.5) * cell - el.clientWidth / 2
    el.scrollTop = (focus.y - b.y0 + 0.5) * cell - el.clientHeight / 2
  }, [u.board.length]) // eslint-disable-line
  return (
    <div ref={box} className="rounded-xl overflow-auto shrink-0" style={{ maxHeight: 340, background: '#e9e0c4', border: '3px solid #24292e' }}>
      <svg width={b.cols * cell} height={b.rows * cell} viewBox={`${b.x0 * 100} ${b.y0 * 100} ${b.cols * 100} ${b.rows * 100}`} style={{ display: 'block', margin: '0 auto' }}>
        <MapLayer u={u} />
        {spots.map((s) => {
          const on = pick && pick.x === s.x && pick.y === s.y, now = s.rots.includes(rot)
          return (
            <g key={E.key(s.x, s.y)} transform={`translate(${s.x * 100} ${s.y * 100})`} onClick={() => onSpot(s)} style={{ cursor: 'pointer' }}>
              {on && <TileArt t={u.tile} rot={rot} />}
              <rect x="5" y="5" width="90" height="90" rx="10" fill={on ? 'none' : now ? 'rgba(34,197,94,.55)' : 'rgba(120,113,90,.22)'} stroke={on ? '#f59e0b' : now ? '#15803d' : '#8a8266'} strokeWidth={on ? 9 : 5} strokeDasharray={now ? 'none' : '12 9'} pointerEvents="all" />
            </g>
          )
        })}
      </svg>
    </div>
  )
}

const Supply = ({ n, color }) => (
  <svg width="30" height="30" viewBox="-20 -20 40 40" style={{ verticalAlign: 'middle' }}><Follower x={0} y={1} color={color} />{n !== undefined && <text x="0" y="6" textAnchor="middle" fontSize="15" fontWeight="900" fill="#fff" stroke="#24292e" strokeWidth="3" paintOrder="stroke">{n}</text>}</svg>
)

function Final({ u, by, t }) {
  const top = [...u.order].sort((a, b) => u.scores[b] - u.scores[a])
  return <>
    <div className="cute text-3xl">🏆 <Who p={by[top[0]]} /></div>
    {top.map((p) => <div key={p} className="flex items-center gap-2 text-base"><b className="flex-1 truncate text-left"><Who p={by[p]} /></b><span className="text-sm whitespace-nowrap">{Object.keys(TYPE).map((k) => `${TYPE[k][0]}${u.tally?.[p]?.[k] ?? 0}`).join(' ')}</span><b className="w-10 text-right">{u.scores[p]}</b></div>)}
    <div className="text-sm">{t('地图拼好啦！', 'The map is complete!')}</div>
  </>
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [rot, setRot] = useState(0)
  const [pick, setPick] = useState(null)
  const turnKey = `${u.board.length}-${u.left}-${u.turn}`
  const [k0, setK0] = useState(turnKey)
  if (k0 !== turnKey) { setK0(turnKey); setRot(0); setPick(null) }
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), meId = me.pid
  const placing = m.mine && u.phase === 'place'
  const spot = placing && pick ? u.spots.find((s) => s.x === pick.x && s.y === pick.y) : null
  const turnTile = () => {
    if (!spot) return setRot((rot + 1) % 4)
    for (let i = 1; i <= 4; i++) if (spot.rots.includes((rot + i) % 4)) return setRot((rot + i) % 4)
  }
  const tap = (s) => { setPick({ x: s.x, y: s.y }); if (!s.rots.includes(rot)) setRot(s.rots[0]) }
  const lastTile = u.last && u.board.find((c) => c.x === u.last.x && c.y === u.last.y)
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="flex justify-between items-center font-black text-sm">
        <span><Supply n={u.supply[meId]} color={colorOf(u, meId)} /> {t('随从', 'followers')}</span>
        <span className="opacity-80">{t(`剩 ${u.left} 块`, `${u.left} tiles left`)}</span>
        <span className="text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span><span>🪙 {u.scores[meId]}</span>
      </div>
      {u.phase !== 'over' && (m.mine ? <div className="cute text-xl text-center text-amber-300 pop">{u.phase === 'place' ? t('轮到你拼图了！', 'Your turn!') : t('要派随从吗？', 'Place a follower?')}</div> : <div className="text-center opacity-80">{t('等待', 'Waiting for')} <Who p={by[u.turn]} />…</div>)}

      {u.phase === 'over' && <div className="rounded-2xl bg-amber-400/20 border-4 border-amber-400 p-3 text-center pop"><Final u={u} by={by} t={t} /></div>}

      {u.tile !== null && <div className="flex items-center justify-center gap-3">
        <TilePic t={u.tile} rot={rot} size={96} />
        {placing && <button onClick={turnTile} className="btn bg-violet-500 !py-3">🔄 {t('旋转', 'Rotate')}</button>}
      </div>}

      {u.phase === 'follow' && m.mine && lastTile && <div className="flex flex-col items-center gap-2">
        <TilePic t={lastTile.t} rot={lastTile.rot} size={160}>
          {m.options.map((o, i) => { const [x, y] = turnPt(anchor(lastTile.t, o.f), lastTile.rot); return <g key={o.f} onClick={() => send({ a: 'follow', f: o.f })} style={{ cursor: 'pointer' }}><circle cx={x} cy={y} r="13" fill={colorOf(u, meId)} stroke="#fff" strokeWidth="3" /><text x={x} y={y + 6} textAnchor="middle" fontSize="17" fontWeight="900" fill="#fff">{i + 1}</text></g> })}
        </TilePic>
        <div className="w-full grid grid-cols-2 gap-2">
          {m.options.map((o, i) => <button key={o.f} onClick={() => send({ a: 'follow', f: o.f })} className="btn bg-emerald-500 !py-3 !px-1 !text-base">{i + 1}. {TYPE[o.type][0]} {t(TYPE[o.type][1], TYPE[o.type][2])}<div className="text-xs">{o.open ? t(`现有 ${o.tiles} 块`, `${o.tiles} tile(s)`) : t(`立即 +${o.pts}`, `+${o.pts} now`)}</div></button>)}
          <button onClick={() => send({ a: 'follow', f: -1 })} className="btn bg-white/20 !py-3 col-span-2">{t('不派随从', 'No follower')}</button>
        </div>
      </div>}

      {placing && <>
        <button disabled={!spot || !spot.rots.includes(rot)} onClick={() => send({ a: 'place', x: pick.x, y: pick.y, rot })} className="btn bg-sky-500 !py-3">{spot ? t('✔ 放在这里', '✔ Place here') : t('点地图上的绿格子', 'Tap a green spot')}</button>
        <div className="text-center text-xs opacity-70">{t('虚线格要转一下才能放，点它会自动旋转', 'Dashed spots need another rotation; tap one to turn automatically')}</div>
      </>}

      <PhoneMap u={u} spots={placing ? u.spots : []} rot={rot} pick={pick} onSpot={tap} />

      <div className="flex flex-wrap justify-center gap-x-3 text-sm font-black">
        {u.order.map((p) => <span key={p} className="whitespace-nowrap"><Supply color={colorOf(u, p)} /><Avatar a={by[p]?.avatar} size={22} /> {u.scores[p]}</span>)}
      </div>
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
      if (e.k === 'score') { const who = e.ids.map(name); say(`${who.join('和')}完成了${TYPE[e.type][1]}，得${e.pts}分`, `${who.join(' and ')} finished a ${TYPE[e.type][2].toLowerCase()}, ${e.pts} points`, { priority: 1 }) }
      else if (e.k === 'end') say('地块用完了，山河拼图完成！', 'No tiles left. The map is complete!', { priority: 2 })
    }
  }, [u.events, name])
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players)
  useCalls(u, name)
  const b = bounds([...u.board, ...u.spots], 7, 5)
  const scored = [...u.events].reverse().find((e) => e.k === 'score')
  const recent = scored && u.events.at(-1).seq - scored.seq < 4
  return (
    <>
      <div className="no-outline absolute" style={{ left: 20, top: 68, width: 894, height: 640, borderRadius: 24, background: '#e9e0c4', border: '5px solid #24292e', boxSizing: 'border-box', overflow: 'hidden' }}>
        <svg width="100%" height="100%" viewBox={`${b.x0 * 100 - 10} ${b.y0 * 100 - 10} ${b.cols * 100 + 20} ${b.rows * 100 + 20}`} preserveAspectRatio="xMidYMid meet">
          <MapLayer u={u} />
          {u.spots.map((s) => <rect key={E.key(s.x, s.y)} x={s.x * 100 + 8} y={s.y * 100 + 8} width="84" height="84" rx="10" fill="rgba(255,255,255,.3)" stroke="#8a8266" strokeWidth="3" strokeDasharray="10 8" />)}
        </svg>
      </div>

      {recent && <div key={scored.seq} className="tvpanel absolute px-6 py-2 text-2xl font-black text-center pop" style={{ left: 217, top: 82, width: 500 }}>{TYPE[scored.type][0]} {scored.ids.map(name).join(' · ')} +{scored.pts}</div>}
      {u.phase === 'over' && <div className="tvpanel absolute px-6 py-4 text-center pop" style={{ left: 247, top: 210, width: 440 }}><Final u={u} by={by} t={t} /></div>}

      <TVPanel>
        <div className="cute text-2xl">🏯 {t('山河拼图', 'Mountains & Rivers')}</div>
        <div className="text-base mb-2">{t(`剩余地块 ${u.left} / ${u.total}`, `Tiles left ${u.left} / ${u.total}`)}</div>
        {u.tile !== null && <div className="flex items-center gap-3 mb-2">
          <TilePic t={u.tile} size={110} />
          <div className="min-w-0 flex-1"><div className="text-base">{t('轮到', 'Turn')}</div><div className="font-black text-xl truncate">{name(u.turn)}</div><div className="cute text-3xl">⏱ {secs(u.deadline)}</div></div>
        </div>}
        {u.phase === 'follow' && <div className="text-center text-lg font-black mb-2">{name(u.turn)} {t('考虑派随从…', 'is choosing…')} ⏱ {secs(u.deadline)}</div>}
        {u.order.map((p) => (
          <div key={p} className="flex items-center gap-2 text-xl rounded-xl px-1 mb-1" style={{ background: u.turn === p ? '#ffe9a8' : 'transparent' }}>
            <Supply n={u.supply[p]} color={colorOf(u, p)} />
            <Avatar a={by[p]?.avatar} size={34} />
            <b className="flex-1 truncate">{by[p]?.name}</b><b>{u.scores[p]}</b>
          </div>
        ))}
      </TVPanel>
    </>
  )
}
