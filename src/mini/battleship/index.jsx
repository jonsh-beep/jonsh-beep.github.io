import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, Who, R } from '../ui'
import { say } from '../../utils/voiceModerator'
import { sfx } from '../../utils/soundEngine'
import * as E from './engine'

export const id = 'battleship', icon = '🚢', zh = '海战棋', en = 'Battleship', min = 2, max = 8
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

export function Settings({ settings, set }) {
  const on = settings.again !== false
  const Btn = ({ v, children }) => <button onClick={() => set({ again: v })} className={`flex-1 rounded-xl py-2 font-black ${on === v ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{children}</button>
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">打中再打一次 / Shoot again on a hit</div>
      <div className="flex gap-2"><Btn v>开 On</Btn><Btn v={false}>关 Off</Btn></div>
    </div>
  )
}

export function Rules({ big }) {
  return (
    <div className={`flex flex-col ${big ? 'text-2xl gap-4' : 'text-base gap-3'}`}>
      <R k="布阵 Place">在手机上摆好舰队（点船选中，再点格子移动，可旋转，或随机摆放）。 / Arrange your fleet: tap a ship, tap a square to move it, rotate, or shuffle.</R>
      <R k="开火 Fire">轮流选一个对手和一个格子开炮。打中可再打一次。 / Pick a rival and a square. A hit earns another shot.</R>
      <R k="胜利 Win">舰队全沉就出局，最后剩下的人获胜。 / Lose every ship and you're out; the last fleet afloat wins.</R>
      <R k="海域 Sea">2–3 人用 10×10（5 艘），4–8 人用 8×8（4 艘）。 / 10×10 with 5 ships for 2–3, 8×8 with 4 ships for more.</R>
    </div>
  )
}

// one sea. ships = what to draw as hulls; shots = {cell: 1 hit | 0 miss}
export function Sea({ size, cell, ships = [], sunk = [], shots = {}, onCell, selected = null, last = null }) {
  const hull = new Set((ships || []).flatMap((s) => E.cellsOf(s, size)))
  const dead = new Set(sunk.flatMap((s) => E.cellsOf(s, size)))
  const sel = selected != null && ships?.[selected] ? new Set(E.cellsOf(ships[selected], size)) : null
  return (
    <div className="no-outline inline-grid" style={{ gridTemplateColumns: `repeat(${size}, ${cell}px)`, background: '#2b7a9e', border: '3px solid #24292e', borderRadius: 8, overflow: 'hidden' }}>
      {Array.from({ length: size * size }).map((_, c) => {
        const shot = shots[c]
        const bg = dead.has(c) ? '#7a2e2e' : sel?.has(c) ? '#f59e0b' : hull.has(c) ? '#8a96a3' : 'transparent'
        const inner = shot === 1 ? <span style={{ fontSize: cell * 0.7 }}>{dead.has(c) ? '☠️' : '🔥'}</span> : shot === 0 ? <span style={{ width: cell * 0.26, height: cell * 0.26, borderRadius: '50%', background: '#e8f4fa' }} /> : null
        const style = { width: cell, height: cell, background: bg, border: '1px solid rgba(255,255,255,.22)', boxSizing: 'border-box', outline: last === c ? '3px solid #fde047' : 'none', outlineOffset: -3, lineHeight: 1 }
        return onCell
          ? <button key={c} onClick={() => onCell(c)} aria-label={`cell ${c}`} className="flex items-center justify-center p-0" style={style}>{inner}</button>
          : <span key={c} className="flex items-center justify-center" style={style}>{inner}</span>
      })}
    </div>
  )
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [sel, setSel] = useState(0)
  const [target, setTarget] = useState(null)
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), size = u.size
  const cell = Math.floor(340 / size)
  const rivals = u.order.filter((p) => p !== me.pid && u.boards[p].left > 0)
  const aimAt = rivals.includes(target) ? target : rivals[0]
  const move = (c) => {
    const ships = m.ships.map((s) => ({ ...s }))
    const tapped = ships.findIndex((s) => E.cellsOf(s, size).includes(c))
    if (tapped >= 0) return setSel(tapped)
    const s = ships[sel]
    s.x = Math.min(c % size, s.h ? size - s.len : size - 1); s.y = Math.min(Math.floor(c / size), s.h ? size - 1 : size - s.len)
    if (E.fits(s, ships.filter((_, i) => i !== sel), size)) send({ a: 'layout', ships }); else sfx.pop()
  }
  const rotate = () => {
    const ships = m.ships.map((s) => ({ ...s }))
    const s = ships[sel]
    s.h = !s.h; s.x = Math.min(s.x, s.h ? size - s.len : size - 1); s.y = Math.min(s.y, s.h ? size - 1 : size - s.len)
    if (E.fits(s, ships.filter((_, i) => i !== sel), size)) send({ a: 'layout', ships }); else sfx.pop()
  }
  const mine = u.boards[me.pid], l = u.last
  return (
    <div className="flex-1 flex flex-col items-center p-3 gap-2 overflow-auto">
      <div className="flex justify-between w-full font-black text-sm"><span>🚢 ×{mine.left}</span><span className="text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span><span>⭐ {u.scores[me.pid]}</span></div>
      {u.phase === 'place' && <>
        <div className="text-center font-bold">{m.ready ? t('等待其他人布阵…', 'Waiting for the others…') : t('点船选中，再点空格移动', 'Tap a ship, then a square to move it')}</div>
        <Sea size={size} cell={cell} ships={m.ships} selected={m.ready ? null : sel} onCell={m.ready ? undefined : move} />
        {!m.ready && <div className="grid grid-cols-3 gap-2 w-full">
          <button onClick={rotate} className="btn bg-sky-500 !py-3">🔄 {t('旋转', 'Rotate')}</button>
          <button onClick={() => send({ a: 'random' })} className="btn bg-violet-500 !py-3">🎲 {t('随机', 'Shuffle')}</button>
          <button onClick={() => send({ a: 'ready' })} className="btn bg-emerald-500 !py-3">✅ {t('准备', 'Ready')}</button>
        </div>}
      </>}
      {u.phase === 'play' && <>
        {m.mine ? <div className="cute text-xl text-amber-300 pop">{t('轮到你开炮！', 'Your shot!')}</div> : <div className="opacity-80">{t('等待', 'Waiting for')} <Who p={by[u.turn]} />…</div>}
        {l && <div className="text-sm font-bold"><Who p={by[l.by]} /> → <Who p={by[l.target]} />：{l.out ? t('全军覆没！', 'Fleet destroyed!') : l.sunk ? t('击沉！', 'Sunk!') : l.hit ? t('打中！', 'Hit!') : t('落空', 'Miss')}</div>}
        {mine.left > 0 && aimAt && <>
          <div className="flex gap-2 flex-wrap justify-center">{rivals.map((p) => <button key={p} onClick={() => setTarget(p)} className={`rounded-2xl px-2 py-1 font-black text-sm flex items-center gap-1 ${aimAt === p ? 'bg-amber-400 text-[#35165f]' : 'bg-white/20'}`}><Avatar a={by[p]?.avatar} size={28} />{by[p]?.name} 🚢{u.boards[p].left}</button>)}</div>
          <Sea size={size} cell={cell} shots={u.boards[aimAt].shots} sunk={u.boards[aimAt].sunk} onCell={m.mine ? (c) => u.boards[aimAt].shots[c] === undefined && send({ a: 'fire', target: aimAt, cell: c }) : undefined} />
        </>}
        {mine.left === 0 && <div className="cute text-xl">💀 {t('舰队覆没，观战中', 'Your fleet is gone – watch the rest')}</div>}
        <div className="text-xs opacity-80">{t('我的舰队', 'My fleet')}</div>
        <Sea size={size} cell={Math.floor(190 / size)} ships={m.ships} shots={mine.shots} sunk={mine.sunk} />
      </>}
      {u.phase === 'over' && <div className="rounded-2xl bg-amber-400/20 border-4 border-amber-400 p-3 text-center w-full pop">
        <div className="cute text-2xl">🏆 <Who p={by[u.winner]} /> {t('获胜！', 'wins!')}</div>
      </div>}
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), n = u.order.length, l = u.last
  const seen = useRef(l?.seq || 0)
  useEffect(() => {
    if (!l || l.seq <= seen.current) return
    seen.current = l.seq
    if (l.out) say(`${name(l.target)}全军覆没！`, `${name(l.target)}'s fleet is destroyed!`, { priority: 2 })
    else if (l.sunk) say('击沉！', 'Sunk!', { priority: 1 })
    else say(l.hit ? '打中！' : '落空', l.hit ? 'Hit!' : 'Miss')
    if (l.hit) sfx.boom(); else sfx.flip()
  }, [l?.seq]) // eslint-disable-line
  const cols = n <= 4 ? n : Math.ceil(n / 2), rows = n <= 4 ? 1 : 2
  const px = Math.min(Math.floor(1200 / cols) - 24, rows === 1 ? 470 : 250)
  const cell = Math.floor((px - 6) / u.size)
  return (
    <>
      <div className="absolute text-center cute text-3xl" style={{ left: 0, right: 0, top: 68 }}>
        {u.phase === 'place' ? t('布置舰队中…', 'Placing fleets…') : u.phase === 'over' ? `🏆 ${name(u.winner)} ${t('获胜！', 'wins!')}` : `${name(u.turn)} ${t('开炮中', 'is aiming')} ⏱ ${secs(u.deadline)}`}
        {l && u.phase === 'play' && <span className="ml-6 text-amber-300">{name(l.by)} → {name(l.target)} {l.sunk ? t('击沉！', 'sunk!') : l.hit ? t('打中！', 'hit!') : t('落空', 'miss')}</span>}
      </div>
      <div className="absolute flex flex-wrap justify-center content-center gap-x-5 gap-y-3" style={{ left: 30, right: 30, top: 118, bottom: 12 }}>
        {u.order.map((p) => { const b = u.boards[p]; return (
          <div key={p} className="flex flex-col items-center gap-1" style={{ opacity: b.left ? 1 : 0.55 }}>
            <div className="tvpanel flex items-center gap-2 px-3 py-0.5" style={{ background: u.turn === p ? '#ffe9a8' : undefined }}><Avatar a={by[p]?.avatar} size={34} /><b className="text-lg">{by[p]?.name}</b><b>🚢{b.left}</b><b>⭐{u.scores[p]}</b>{u.phase === 'place' && <b>{b.ready ? '✅' : '✍️'}</b>}</div>
            <Sea size={u.size} cell={cell} shots={b.shots} sunk={b.sunk} ships={b.ships} last={l?.target === p ? l.cell : null} />
          </div>
        ) })}
      </div>
    </>
  )
}
