import { useEffect, useState } from 'react'
import { charSrc } from '../../components/art/Avatars'
import { ART as asset } from '../../components/art/Art'
import { bigTable, colorAt, loopAt, FLY_FROM, FLY_TO } from './engine'

export const COL = ['#e8665a', '#f2b632', '#4a90d9', '#48ab7a']
const SOFT = ['#f8c3bb', '#fbe3a6', '#bcd9f5', '#bfe6cf']
export const CRANE = ['lu-red', 'lu-yellow', 'lu-blue', 'lu-green']
export const COLOR_NAME = [['红', 'Red'], ['黄', 'Yellow'], ['蓝', 'Blue'], ['绿', 'Green']]
const INK = '#24292e', U = 40

// the 52 loop squares on a 15×15 grid, clockwise; colour c's arm is the red one turned c quarter-turns
const LOOP = [
  [1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0], [7, 0], [8, 0],
  [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6], [14, 7], [14, 8],
  [13, 8], [12, 8], [11, 8], [10, 8], [9, 8], [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14], [7, 14], [6, 14],
  [6, 13], [6, 12], [6, 11], [6, 10], [6, 9], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8], [0, 7], [0, 6],
]
const rot = ([x, y], c) => (c ? rot([14 - y, x], c - 1) : [x, y])
const PARK = [[1.3, 1.3], [3.7, 1.3], [1.3, 3.7], [3.7, 3.7]]
const DONE = [[6, 6.5], [6, 7.5], [5.75, 7], [6.45, 7]]
const px = ([x, y]) => [x * U + U / 2, y * U + U / 2]

export function spotOf(color, p, i) {
  if (p < 0) return px(rot(PARK[i], color))
  if (p === 0) return px(rot([2, 5], color))
  if (p <= 50) return px(LOOP[loopAt(color, p)])
  if (p < 56) return px(rot([p - 50, 7], color))
  return px(rot(DONE[i], color))
}

// from 5 players an airfield is shared: one row of parking per player, one place per plane
export function parkOf(color, row, rows, i, planes) {
  const [x, y] = px(rot([2.5, 2.5], color))
  return [x + (i - (planes - 1) / 2) * 52, y + (row - (rows - 1) / 2) * 54]
}

// walk the moved token square by square
function useHop(last) {
  const [s, setS] = useState(() => ({ seq: last?.seq, k: 99 }))
  if (last && s.seq !== last.seq) setS({ seq: last.seq, k: 0 })
  const busy = !!last && s.seq === last.seq && s.k < last.path.length
  useEffect(() => {
    if (!busy) return
    const id = setTimeout(() => setS((x) => ({ ...x, k: x.k + 1 })), 170)
    return () => clearTimeout(id)
  }, [busy, s.k, s.seq])
  return busy ? s.k : null
}

export function Die({ n, size = 100, roll = 0 }) {
  const dots = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[n]
  return (
    <span key={roll} className={roll ? 'dice-roll' : ''} style={{ display: 'inline-block', lineHeight: 0 }}>
      <svg viewBox="0 0 100 100" width={size} height={size}>
        <rect x="4" y="4" width="92" height="92" rx="20" fill="#fffdf5" stroke={INK} strokeWidth="5" />
        {dots ? dots.map((d) => <circle key={d} cx={26 + (d % 3) * 24} cy={26 + Math.floor(d / 3) * 24} r={n === 1 ? 14 : 9} fill={n === 1 ? '#c8473a' : INK} />)
          : <text x="50" y="68" textAnchor="middle" fontSize="52" fontWeight="900" fill={INK}>?</text>}
      </svg>
    </span>
  )
}

function Squares() {
  return (
    <g>
      <rect x="1" y="1" width="598" height="598" rx="24" fill="#faf3df" stroke={INK} strokeWidth="3" />
      {[0, 1, 2, 3].map((c) => {
        const [cx, cy] = px(rot([2.5, 2.5], c))
        return (
          <g key={c}>
            <rect x={cx - 116} y={cy - 116} width="232" height="232" rx="30" fill={COL[c]} stroke={INK} strokeWidth="3" />
            <rect x={cx - 92} y={cy - 92} width="184" height="184" rx="26" fill="#fff9ea" stroke={INK} strokeWidth="2" />
            {PARK.map((p, i) => { const [x, y] = px(rot(p, c)); return <circle key={i} cx={x} cy={y} r="22" fill={SOFT[c]} stroke={COL[c]} strokeWidth="3" /> })}
          </g>
        )
      })}
      {LOOP.map((cell, i) => {
        const [x, y] = px(cell)
        return <g key={i}><rect x={x - 19} y={y - 19} width="38" height="38" rx="7" fill={COL[colorAt(i)]} stroke={INK} strokeWidth="1.6" /><circle cx={x} cy={y} r="11" fill="#fff9ea" opacity=".75" /></g>
      })}
      {[0, 1, 2, 3].map((c) => (
        <g key={c}>
          {[1, 2, 3, 4, 5].map((k) => { const [x, y] = px(rot([k, 7], c)); return <rect key={k} x={x - 19} y={y - 19} width="38" height="38" rx="7" fill={SOFT[c]} stroke={COL[c]} strokeWidth="3" /> })}
          <polygon points={[[5.5, 5.5], [5.5, 8.5], [7, 7]].map((p) => px(rot(p, c)).join(',')).join(' ')} fill={COL[c]} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        </g>
      ))}
      {[0, 1, 2, 3].map((c) => {
        const [ax, ay] = px(LOOP[loopAt(c, FLY_FROM)]), [bx, by] = px(LOOP[loopAt(c, FLY_TO)])
        const deg = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI
        return (
          <g key={c}>
            <path d={`M${ax} ${ay}L${bx} ${by}`} stroke={INK} strokeWidth="7" strokeLinecap="round" strokeDasharray="7 11" opacity=".55" />
            <path d={`M${ax} ${ay}L${bx} ${by}`} stroke={COL[c]} strokeWidth="4" strokeLinecap="round" strokeDasharray="7 11" />
            <path transform={`translate(${ax + (bx - ax) * 0.25} ${ay + (by - ay) * 0.25}) rotate(${deg})`} d="M14 0 L-8 -11 L-3 0 L-8 11Z" fill={COL[c]} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
            <circle cx={ax} cy={ay} r="8" fill="#fff" stroke={INK} strokeWidth="2.5" />
          </g>
        )
      })}
      {[0, 1, 2, 3].map((c) => {
        const [x, y] = px(rot([2, 5], c))
        return <g key={c} transform={`translate(${x} ${y}) rotate(${c * 90})`}><circle r="19" fill="#fff9ea" stroke={COL[c]} strokeWidth="4" strokeDasharray="6 4" /><path d="M-8 8 L0 18 L8 8Z" fill={COL[c]} /></g>
      })}
    </g>
  )
}

// u = public state. names: show player names in the airfields. me/onToken: tappable own tokens.
// At a big table (5+) airfields carry no names; every token wears its player's number instead.
export default function Board({ u, by, names = false, me = null, onToken, style }) {
  const k = useHop(u.last)
  const animating = k !== null
  const shown = []
  const big = bigTable(u.order.length)
  const mates = (p) => u.order.filter((q) => u.color[q] === u.color[p]) // players sharing p's corner
  // my own tokens are drawn last at a big table, so a crowded square never hides what I want to tap
  const drawn = big && me ? [...u.order.filter((p) => p !== me), ...u.order.filter((p) => p === me)] : u.order
  drawn.forEach((p) => u.tokens[p].forEach((at, i) => {
    let pos = at
    if (animating) {
      if (p === u.last.pid && i === u.last.i) pos = k === 0 ? u.last.from : u.last.path[k - 1]
      else { const hit = u.last.knocked.find((x) => x.pid === p && x.i === i); if (hit) pos = hit.at }
    }
    const [x, y] = big && pos < 0 ? parkOf(u.color[p], mates(p).indexOf(p), mates(p).length, i, u.tokens[p].length) : spotOf(u.color[p], pos, i)
    shown.push({ p, i, pos, x, y, key: `${Math.round(x)},${Math.round(y)}` })
  }))
  const stacks = {}
  shown.forEach((s) => { (stacks[s.key] ||= []).push(s) })
  shown.forEach((s) => {
    const list = stacks[s.key], n = list.length
    const crowd = big && n > 3, r = crowd ? 16 : 11
    s.scale = s.pos === 56 ? (crowd ? 0.55 : 0.7) : n > 1 ? (crowd ? 0.65 : 0.8) : 1
    if (n > 1) { const a = (list.indexOf(s) / n) * Math.PI * 2 - Math.PI * 0.75; s.x += Math.cos(a) * r; s.y += Math.sin(a) * r }
  })
  const canTap = (s) => !animating && s.p === u.turn && u.phase === 'move' && u.movable.includes(s.i)
  return (
    <svg viewBox="0 0 600 600" style={{ display: 'block', width: '100%', height: '100%', touchAction: 'manipulation', ...style }}>
      <Squares />
      {names && !big && u.order.map((p) => { const [x, y] = px(rot([2.5, 2.5], u.color[p])); return <text key={p} x={x} y={y + 7} textAnchor="middle" fontSize="21" fontWeight="900" fill={INK}>{by[p]?.name}</text> })}
      {shown.map((s) => {
        const tap = onToken && s.p === me && canTap(s)
        const own = s.p === me, seat = big && !own // a dark badge = that player's number
        return (
          <g key={s.p + s.i} onClick={tap ? () => onToken(s.i) : undefined} style={{ transform: `translate(${s.x}px, ${s.y}px) scale(${s.scale})`, transition: 'transform .16s ease-out', cursor: tap ? 'pointer' : 'default' }}>
            {canTap(s) && <circle r="25" fill="none" stroke={INK} strokeWidth="4" strokeDasharray="8 6"><animate attributeName="r" values="23;28;23" dur="1s" repeatCount="indefinite" /></circle>}
            {tap && <circle r="31" fill="transparent" />}
            {big && own && <circle r="23" fill="none" stroke="#ffc53d" strokeWidth="5" />}
            {/* the player's character riding a paper crane of their colour */}
            <circle r="19" fill="#fff9ea" stroke={COL[u.color[s.p]]} strokeWidth="4.5" />
            <image href={charSrc(by[s.p]?.avatar)} x="-13" y="-22" width="26" height="28" preserveAspectRatio="xMidYMid meet" />
            <image href={asset(`sprites/${CRANE[u.color[s.p]]}.webp`)} x="-19" y="-5" width="38" height="25" preserveAspectRatio="xMidYMid meet" />
            <circle cx="13" cy="13" r={big ? 11 : 9} fill={seat ? INK : '#fff'} stroke={seat ? '#fff' : INK} strokeWidth="2" />
            <text x="13" y={big ? 18 : 17.5} textAnchor="middle" fontSize={big ? 14 : 13} fontWeight="900" fill={seat ? '#fff' : INK}>{seat ? u.order.indexOf(s.p) + 1 : s.i + 1}</text>
          </g>
        )
      })}
    </svg>
  )
}
