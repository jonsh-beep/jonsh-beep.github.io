import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, Who, R, TVPanel, RulesBox } from '../ui'
import { say } from '../../utils/voiceModerator'
import * as E from './engine'
import { Sprite } from '../../components/art/Art'
import { FLOOR, BONUS, MARK, colorAt, colOf, canPlace } from './engine'

export const id = 'tiles', icon = '🏺', zh = '青瓷花砖', en = 'Porcelain Tiles', min = 2, max = 10
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

export function Settings() {
  return <div className="text-sm opacity-80">无需设置：有人砌满一横行后结束 / No settings: ends after someone fills a wall row</div>
}

export function Rules({ big }) {
  return (
    <RulesBox big={big}>
      <R k="选砖 Draft">轮流从一个茶盘或茶几中央拿走某一种颜色的全部花砖；茶盘剩下的移到中央。 / Take every tile of one colour from a tray or the centre; a tray's leftovers move to the centre.</R>
      <R k="备料 Rows">放进左侧 1–5 格中的一行（同色，且墙上该行还没有此色）；多出的掉到地上。 / Put them in one staging row (same colour, not yet on that wall row); extras fall to the floor.</R>
      <R k="上墙 Wall">一轮结束，摆满的行各移一块上墙，按横竖相连块数得分；地上的扣分。 / At round end each full row sends one tile to the wall, scoring its connected lines; floor tiles cost points.</R>
      <R k="先手 Seal">第一个从中央拿砖的人拿到先手印（占一格地面），下轮先走。 / The first to draw from the centre takes the seal (a floor slot) and starts next round.</R>
      <R k="结束 End">有人砌满一横行，该轮结束即终局：横行 +2，竖列 +7，集齐一色 +10。 / A full wall row ends the game: +2 per row, +7 per column, +10 per completed colour.</R>
      <R k="人数 Players">2–10 人，茶盘数 = 人数×2+1。5 人起袋中每色花砖 = 人数×5 块（共 人数×25），每步限时 30 秒。 / 2–10 players, with 2 trays per player plus 1. From 5 players the bag holds 5 tiles of each colour per player (25 × players in all) and a turn lasts 30 seconds.</R>
    </RulesBox>
  )
}

// ---- art ----
export const GLAZE = [
  { zh: '翠', en: 'Jade', fill: '#3e9e78', edge: '#1d5c44' },
  { zh: '钴蓝', en: 'Cobalt', fill: '#2f5fb8', edge: '#173367' },
  { zh: '琥珀', en: 'Amber', fill: '#e3a12c', edge: '#8a590c' },
  { zh: '绛红', en: 'Crimson', fill: '#c23b4a', edge: '#701d28' },
  { zh: '墨', en: 'Ink', fill: '#3b3944', edge: '#16151b' },
]
// painted tiles tl-0..4, one motif per glaze so colours are also told apart by shape
export function Tile({ c, s = 32, ghost }) {
  return <Sprite name={`tl-${c}`} size={s} title={GLAZE[c].en} style={{ display: 'block', flexShrink: 0, opacity: ghost ? 0.3 : 1 }} />
}
function Seal({ s = 32 }) {
  return (
    <span className="no-outline relative block shrink-0" style={{ width: s, height: s }} aria-label="first mover seal">
      <Sprite name="tl-seal" size={s} />
      <span className="absolute inset-0 flex items-center justify-center font-black" style={{ color: '#c23b4a', fontSize: s * 0.55, textShadow: '0 0 3px #fff, 0 0 3px #fff' }}>先</span>
    </span>
  )
}
const Slot = ({ s, children, dashed = true }) => <span className="inline-flex items-center justify-center" style={{ width: s, height: s, borderRadius: s * 0.18, border: children || !dashed ? 'none' : '2px dashed #b9ad8c', background: children ? 'transparent' : '#f4eedd', boxSizing: 'border-box', flexShrink: 0 }}>{children}</span>

// staging rows | wall, then the floor line. onRow makes rows tappable.
export function Board({ b, s = 26, gap = 2, gains, pick, onRow }) {
  const valid = (r) => pick != null && canPlace(b, r, pick)
  const Line = onRow ? 'button' : 'div'
  return (
    <div className="no-outline flex flex-col" style={{ gap, color: '#24292e', textShadow: 'none' }}>
      {b.rows.map((line, r) => (
        <Line key={r} {...(onRow ? { onClick: () => onRow(r), disabled: !valid(r), 'aria-label': `row ${r + 1}` } : {})} className="flex items-center" style={{ gap, borderRadius: 6, boxShadow: onRow && valid(r) ? '0 0 0 3px #f59e0b' : 'none', background: onRow && valid(r) ? '#ffe9a8' : 'transparent', opacity: onRow && pick != null && !valid(r) ? 0.45 : 1 }}>
          {[0, 1, 2, 3, 4].map((i) => (i < 4 - r ? <span key={i} style={{ width: s, height: s }} /> : <Slot key={i} s={s}>{i >= 5 - line.n && <Tile c={line.c} s={s} />}</Slot>))}
          <span className="font-black text-center" style={{ width: s * 0.45, fontSize: s * 0.5 }}>▸</span>
          {[0, 1, 2, 3, 4].map((c) => {
            const g = gains?.find((x) => x.r === r && x.c === c)
            return (
              <span key={c} className="relative inline-flex" style={{ borderRadius: s * 0.18, boxShadow: g ? '0 0 0 2px #f59e0b' : 'none' }}>
                <Tile c={colorAt(r, c)} s={s} ghost={!b.wall[r][c]} />
                {g && <span className="absolute font-black pop" style={{ right: -4, top: -6, background: '#fbdc93', border: '2px solid #24292e', borderRadius: 999, fontSize: s * 0.4, padding: '0 3px', lineHeight: 1.2 }}>+{g.pts}</span>}
              </span>
            )
          })}
        </Line>
      ))}
      <Line {...(onRow ? { onClick: () => onRow(-1), disabled: pick == null, 'aria-label': 'floor' } : {})} className="flex items-center" style={{ gap, marginTop: 2, borderRadius: 6, boxShadow: onRow && pick != null ? '0 0 0 3px #e8665a' : 'none', background: onRow && pick != null ? '#fbe0da' : 'transparent' }}>
        {FLOOR.map((v, i) => (
          <span key={i} className="relative inline-flex">
            <Slot s={s}>{b.floor[i] === MARK ? <Seal s={s} /> : b.floor[i] !== undefined ? <Tile c={b.floor[i]} s={s} /> : null}</Slot>
            {b.floor[i] === undefined && <span className="absolute inset-0 flex items-center justify-center font-black" style={{ fontSize: s * 0.42, color: '#c8473a' }}>{v}</span>}
          </span>
        ))}
        <span className="font-black flex-1 text-right pr-1" style={{ fontSize: s * 0.42 }}>{onRow ? '⤓' : ''}</span>
      </Line>
    </div>
  )
}

const groups = (tiles) => [0, 1, 2, 3, 4].map((c) => [c, tiles.filter((x) => x === c).length]).filter(([, n]) => n)
const rowName = (row, t) => (row === -1 ? t('地上', 'floor') : t(`第 ${row + 1} 行`, `row ${row + 1}`))
const signed = (n) => (n > 0 ? `+${n}` : `${n}`)
const gained = (x) => x.gains.reduce((s, g) => s + g.pts, 0)

function RoundLine({ x, t }) {
  return (
    <>
      <span className="text-emerald-300">{t('上墙', 'Wall')} +{gained(x)}</span>
      <span className="text-rose-300"> {t('地面', 'Floor')} {x.penalty}</span>
      {x.bonus && <span className="text-amber-300"> {t('终局', 'Bonus')} {signed(x.bonus.pts)} <span className="text-xs">({t(`${x.bonus.rows}行 ${x.bonus.cols}列 ${x.bonus.colors}色`, `${x.bonus.rows} rows, ${x.bonus.cols} cols, ${x.bonus.colors} colours`)})</span></span>}
    </>
  )
}

// ---- phone ----
export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [pick, setPick] = useState(null)
  const key = `${u.round}-${u.phase}-${u.turn}-${u.events.at(-1)?.seq}`
  const [k0, setK0] = useState(key)
  if (k0 !== key) { setK0(key); setPick(null) }
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), board = u.boards[me.pid], mine = m.mine && u.phase === 'draft'
  const count = pick ? (pick.from === -1 ? u.center : u.factories[pick.from]).filter((c) => c === pick.color).length : 0
  const res = u.result?.by[me.pid]
  const big = u.order.length > 4 // 11 to 21 trays: smaller, four to a line, emptied ones put away
  const Pick = ({ from, c, n }) => {
    const on = pick?.from === from && pick?.color === c
    return (
      <button disabled={!mine} onClick={() => setPick(on ? null : { from, color: c })} aria-label={`${GLAZE[c].en} x${n}`} className={`relative rounded-xl ${big ? 'p-0.5' : 'p-1'}`} style={{ background: on ? '#f6c667' : 'transparent', boxShadow: on ? '0 0 0 3px #24292e' : 'none' }}>
        <Tile c={c} s={big ? 30 : 38} />
        {n > 1 && <span className="absolute font-black text-[11px]" style={{ right: -1, bottom: -1, background: '#fffaf0', color: '#24292e', border: '2px solid #24292e', borderRadius: 999, padding: '0 3px', lineHeight: 1.2 }}>×{n}</span>}
      </button>
    )
  }
  return (
    <div className="flex-1 flex flex-col p-2 gap-2 overflow-auto">
      <div className="flex justify-between items-center font-black text-sm">
        <span>{t(`第 ${u.round} 轮`, `Round ${u.round}`)}</span>
        <span className="text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span>
        <span>🏆 {u.scores[me.pid]}</span>
      </div>
      {u.phase === 'draft' && (mine ? <div className="cute text-xl text-center text-amber-300 pop">{pick ? t(`${count} 块${GLAZE[pick.color].zh}：点下面一行放置`, `${count} ${GLAZE[pick.color].en}: tap a row below`) : t('轮到你了！先点一种花砖', 'Your turn! Pick a colour')}</div>
        : <div className="text-center opacity-80">{t('等待', 'Waiting for')} <Who p={by[u.turn]} />…</div>)}

      {u.phase !== 'draft' && res && <div className="rounded-2xl bg-amber-400/20 border-4 border-amber-400 p-2 text-center pop">
        <div className="cute text-2xl">{u.phase === 'over' ? <>{t('胜者', 'Winner')}: <Who p={by[u.order[0]]} /></> : t(`第 ${u.result.round} 轮结算`, `Round ${u.result.round} scored`)}</div>
        <div className="font-black text-sm"><RoundLine x={res} t={t} /></div>
        <div className="font-black">{res.before} → {res.after}</div>
        {u.phase === 'score' && me.pid === pub.hostId && <button onClick={() => send({ a: 'next' })} className="btn bg-emerald-500 !py-2 mt-1 w-full">{t('下一轮', 'Next round')}</button>}
      </div>}

      {u.phase === 'draft' && <>
        {u.factories.some((f) => f.length) && <div className={`grid gap-1.5 ${big ? 'grid-cols-4' : 'grid-cols-3'}`}>
          {u.factories.map((tray, i) => (big && !tray.length ? null : (
            <div key={i} className="rounded-2xl bg-white/15 flex flex-wrap items-center justify-center content-center" style={{ minHeight: big ? 76 : 98 }}>
              {tray.length ? groups(tray).map(([c, n]) => <Pick key={c} from={i} c={c} n={n} />) : <span className="text-xs opacity-50">{t('空盘', 'empty')}</span>}
            </div>
          )))}
        </div>}
        <div className="rounded-2xl bg-white/10 p-1.5">
          <div className="text-xs font-black">{t('茶几中央', 'Centre')}{u.marker && t('（第一个拿的人得先手印）', ' (first take gets the seal)')}</div>
          <div className="flex flex-wrap items-center justify-center gap-1" style={{ minHeight: 48 }}>
            {u.marker && <Seal s={32} />}
            {groups(u.center).map(([c, n]) => <Pick key={c} from={-1} c={c} n={n} />)}
          </div>
        </div>
      </>}

      <div className={`rounded-2xl p-1.5 flex justify-center ${pick ? 'sticky bottom-0' : 'mt-auto'}`} style={{ background: '#fffaf0', border: '3px solid #24292e', zIndex: 5 }}>
        <Board b={board} s={29} gap={3} gains={u.phase !== 'draft' ? res?.gains : null} pick={pick?.color ?? null} onRow={mine ? (row) => pick && send({ a: 'take', from: pick.from, color: pick.color, row }) : null} />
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
      const who = e.pid ? name(e.pid) : ''
      if (e.k === 'take' && e.seal) say(`${who}拿到先手印`, `${who} takes the first mover seal`)
      else if (e.k === 'take' && e.row === -1) say(`${who}把花砖掉地上啦`, `${who} drops tiles on the floor`)
      else if (e.k === 'score') say('本轮结束，花砖上墙！', 'Round over. Tiling the walls!', { priority: 2 })
      else if (e.k === 'round' && e.round > 1) say(`第${e.round}轮开始`, `Round ${e.round}`, { priority: 1 })
      else if (e.k === 'over') say('花墙完工，游戏结束！', 'The walls are finished. Game over!', { priority: 3 })
    }
  }, [u.events, name])
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), n = u.order.length
  useCalls(u, name)
  const lastTake = [...u.events].reverse().find((e) => e.k === 'take')
  const drafting = u.phase === 'draft'
  if (n > 4) return <BigTable u={u} players={v.players} by={by} lastTake={lastTake} t={t} name={name} />
  const perRow = 5, rows = Math.ceil(u.factories.length / perRow)
  const seats = v.players.map((p) => p.id).filter((p) => u.boards[p]) // boards keep their place even when the ranking reorders
  return (
    <>
      {drafting ? <>
        {Array.from({ length: rows }, (_, r) => (
          <div key={r} className="absolute flex justify-center gap-3" style={{ left: 16, top: (rows === 1 ? 136 : 66) + r * 140, width: 900 }}>
            {u.factories.slice(r * perRow, (r + 1) * perRow).map((tray, i) => (
              <div key={i} className="no-outline rounded-full flex items-center justify-center" style={{ width: 134, height: 134, background: 'radial-gradient(circle, #c89a62 0 58%, #8a5a2c 60% 68%, #a8743f 70%)', border: '4px solid #24292e', boxShadow: '0 5px 0 rgba(0,0,0,.3)' }}>
                <div className="grid grid-cols-2 gap-1">{tray.map((c, k) => <Tile key={k} c={c} s={42} />)}</div>
              </div>
            ))}
          </div>
        ))}
        <div className="no-outline absolute flex flex-wrap items-center justify-center content-center gap-x-5 gap-y-1" style={{ left: 16, top: 348, width: 900, height: 128, borderRadius: 40, background: '#e8f2ec', border: '4px solid #24292e', color: '#24292e', textShadow: 'none' }}>
          <span className="font-black text-xl">{t('中央', 'Centre')}</span>
          {u.marker && <Seal s={40} />}
          {groups(u.center).map(([c, k]) => <span key={c} className="flex items-center gap-1"><Tile c={c} s={46} /><b className="text-2xl">×{k}</b></span>)}
          {!u.center.length && <span className="opacity-60">{t('剩下的花砖会放在这里', 'Leftover tiles gather here')}</span>}
        </div>
      </> : (
        <div className="tvpanel absolute flex flex-col justify-center gap-2 px-6 py-3 pop" style={{ left: 16, top: 70, width: 900, height: 400 }}>
          <div className="cute text-4xl text-center">{u.phase === 'over' ? `🏆 ${name(u.order[0])} ${t('获胜！', 'wins!')}` : t(`第 ${u.result?.round} 轮结算`, `Round ${u.result?.round} scored`)}</div>
          {u.result && u.order.map((p) => (
            <div key={p} className="flex items-center gap-3 text-xl font-black">
              <Avatar a={by[p]?.avatar} size={46} /><span className="truncate" style={{ width: 170 }}>{by[p]?.name}</span>
              <span className="flex-1"><RoundLine x={u.result.by[p]} t={t} /></span>
              <span className="cute text-3xl">{u.result.by[p].before} → {u.result.by[p].after}</span>
            </div>
          ))}
        </div>
      )}

      <TVPanel>
        <div className="cute text-2xl">🏺 {t('青瓷花砖', 'Porcelain Tiles')}</div>
        <div className="text-base mb-1">{t(`第 ${u.round} 轮 · 袋中 ${u.bag} 块`, `Round ${u.round} · ${u.bag} in bag`)}</div>
        {u.order.map((p) => (
          <div key={p} className="flex items-center gap-2 text-xl mb-1 rounded-xl px-2" style={{ background: u.turn === p ? '#ffe9a8' : 'transparent' }}>
            <Avatar a={by[p]?.avatar} size={36} /><b className="flex-1 truncate">{by[p]?.name}</b>{u.first === p && <Seal s={22} />}<b>{u.scores[p]}</b>
          </div>
        ))}
        {drafting && <>
          <div className="cute text-2xl text-center mt-1">{t('轮到', 'Turn:')} {name(u.turn)} ⏱ {secs(u.deadline)}</div>
          {lastTake && <div className="flex items-center justify-center gap-1 font-black text-base"><span className="truncate">{name(lastTake.pid)}</span><Tile c={lastTake.color} s={24} />×{lastTake.n} → {rowName(lastTake.row, t)}</div>}
        </>}
      </TVPanel>

      <div className="absolute flex justify-center" style={{ left: 8, top: 486, width: 1264, gap: 10 }}>
        {seats.map((p) => (
          <div key={p} className="no-outline rounded-2xl flex flex-col items-center py-1" style={{ width: 306, background: '#fffaf0', border: `4px solid ${u.turn === p ? '#f59e0b' : '#24292e'}`, color: '#24292e', textShadow: 'none', boxSizing: 'border-box' }}>
            <div className="flex items-center gap-2 w-full px-2" style={{ height: 30 }}>
              <Avatar a={by[p]?.avatar} size={28} /><b className="flex-1 truncate">{by[p]?.name}</b><b className="cute text-2xl">{u.scores[p]}</b>
            </div>
            <Board b={u.boards[p]} s={26} gains={drafting ? null : u.result?.by[p]?.gains} />
          </div>
        ))}
      </div>
    </>
  )
}

// 5-10 players: no side panel. Trays and results take the top; every board, with its score, sits below,
// five to a line at most.
function BigTable({ u, players, by, lastTake, t, name }) {
  const n = u.order.length, drafting = u.phase === 'draft'
  const seats = players.map((p) => p.id).filter((p) => u.boards[p]) // boards keep their place even when the ranking reorders
  const oneLine = n === 5, lines = oneLine ? [seats] : [seats.slice(0, Math.ceil(n / 2)), seats.slice(Math.ceil(n / 2))]
  const perRow = Math.ceil(u.factories.length / 2), d = oneLine ? 134 : 100, tile = oneLine ? 42 : 30
  return (
    <>
      {drafting ? <>
        {[0, 1].map((r) => (
          <div key={r} className="absolute flex justify-center" style={{ left: 8, top: (oneLine ? 72 : 66) + r * (d + (oneLine ? 12 : 4)), width: 1264, gap: 10 }}>
            {u.factories.slice(r * perRow, (r + 1) * perRow).map((tray, i) => (
              <div key={i} className="no-outline rounded-full flex items-center justify-center shrink-0" style={{ width: d, height: d, background: 'radial-gradient(circle, #c89a62 0 58%, #8a5a2c 60% 68%, #a8743f 70%)', border: '4px solid #24292e', boxSizing: 'border-box' }}>
                <div className="grid grid-cols-2 gap-1">{tray.map((c, k) => <Tile key={k} c={c} s={tile} />)}</div>
              </div>
            ))}
          </div>
        ))}
        <div className="no-outline absolute flex items-center gap-4 px-6" style={{ left: 16, top: oneLine ? 384 : 276, width: 1248, height: oneLine ? 130 : 82, borderRadius: 36, background: '#e8f2ec', border: '4px solid #24292e', color: '#24292e', textShadow: 'none', boxSizing: 'border-box' }}>
          <div className="flex-1 min-w-0 flex flex-wrap items-center justify-center content-center gap-x-4">
            <span className="font-black text-xl">{t('中央', 'Centre')}</span>
            {u.marker && <Seal s={40} />}
            {groups(u.center).map(([c, k]) => <span key={c} className="flex items-center gap-1"><Tile c={c} s={42} /><b className="text-2xl">×{k}</b></span>)}
            {!u.center.length && <span className="opacity-60">{t('剩下的花砖会放在这里', 'Leftover tiles gather here')}</span>}
          </div>
          <div className="shrink-0 text-center overflow-hidden" style={{ width: 400 }}>
            <div className="cute text-2xl truncate">{t('轮到', 'Turn:')} {name(u.turn)} ⏱ {secs(u.deadline)}</div>
            <div className="flex items-center justify-center gap-1 font-black text-base" style={{ height: 26 }}>
              {lastTake ? <><span className="truncate">{name(lastTake.pid)}</span><Tile c={lastTake.color} s={24} />×{lastTake.n} → {rowName(lastTake.row, t)}</> : <span>{t(`第 ${u.round} 轮 · 袋中 ${u.bag} 块`, `Round ${u.round} · ${u.bag} in bag`)}</span>}
            </div>
          </div>
        </div>
      </> : (
        <div className="tvpanel absolute flex flex-col justify-center gap-2 px-6 py-2 overflow-hidden pop" style={{ left: 16, top: 66, width: 1248, height: oneLine ? 462 : 294 }}>
          <div className="cute text-3xl text-center truncate">{u.phase === 'over' ? `🏆 ${name(u.order[0])} ${t('获胜！', 'wins!')}` : t(`第 ${u.result?.round} 轮结算`, `Round ${u.result?.round} scored`)}</div>
          {u.result && <div className="grid grid-flow-col gap-x-6" style={{ gridTemplateRows: `repeat(${Math.ceil(n / 2)}, 42px)`, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
            {u.order.map((p) => (
              <div key={p} className="flex items-center gap-2 font-black min-w-0">
                <Avatar a={by[p]?.avatar} size={32} /><span className="truncate text-lg" style={{ width: 130 }}>{by[p]?.name}</span>
                <span className="flex-1 min-w-0 text-base leading-tight overflow-hidden" style={{ maxHeight: 42 }}><RoundLine x={u.result.by[p]} t={t} /></span>
                <span className="cute text-2xl whitespace-nowrap">{u.result.by[p].before} → {u.result.by[p].after}</span>
              </div>
            ))}
          </div>}
        </div>
      )}

      {lines.map((line, r) => (
        <div key={r} className="absolute flex justify-center gap-1" style={{ left: 8, top: oneLine ? 542 : 366 + r * 176, width: 1264 }}>
          {line.map((p) => (
            <div key={p} className="no-outline rounded-2xl flex flex-col items-center overflow-hidden" style={{ width: 249, height: 173, background: u.turn === p ? '#ffe9a8' : '#fffaf0', border: `3px solid ${u.turn === p ? '#f59e0b' : '#24292e'}`, color: '#24292e', textShadow: 'none', boxSizing: 'border-box' }}>
              <div className="flex items-center gap-1.5 w-full px-2" style={{ height: 27 }}>
                <Avatar a={by[p]?.avatar} size={24} /><b className="flex-1 truncate">{by[p]?.name}</b>{u.first === p && <Seal s={22} />}<b className="cute text-2xl leading-none">{u.scores[p]}</b>
              </div>
              <Board b={u.boards[p]} s={22} gap={1} gains={drafting ? null : u.result?.by[p]?.gains} />
            </div>
          ))}
        </div>
      ))}
    </>
  )
}
