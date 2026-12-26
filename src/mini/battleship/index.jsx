import { useEffect, useRef, useState } from 'react'
import { Sprite } from '../../components/art/Art'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, Who, R } from '../ui'
import { say } from '../../utils/voiceModerator'
import { sfx, haptic } from '../../utils/soundEngine'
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
      <R k="布阵 Place">在手机上摆好舰队（点船选中，再点格子移动，可旋转，或随机布阵）。 / Arrange your fleet: tap a ship, tap a square to move it, rotate, or randomize.</R>
      <R k="开火 Fire">轮流选一个对手和一个格子，再按“开炮！”。打中可再打一次（房主可关掉）。 / Pick a rival and a square, then press FIRE. A hit earns another shot (the host can turn this off).</R>
      <R k="胜利 Win">舰队全沉就出局，最后剩下的人获胜。 / Lose every ship and you're out; the last fleet afloat wins.</R>
      <R k="海域 Sea">2–3 人用 10×10（5 艘），4–8 人用 8×8（4 艘）。 / 10×10 with 5 ships for 2–3, 8×8 with 4 ships for more.</R>
    </div>
  )
}

// ship art by length: [sprite, how tall it is drawn, in cells] - masts, oars and flags hang over the sides
const HULL = { 2: ['bs-boat', 0.95], 3: ['bs-junk', 1.3], 4: ['bs-dragon', 1.65], 5: ['bs-dragon', 1.75] }
const at = (cell, size, px) => ({ left: (cell % size) * px, top: Math.floor(cell / size) * px, width: px, height: px })

function Ship({ s, px, tone = '' }) {
  const [sprite, tall] = HULL[s.len]
  const w = s.len * px, h = tall * px
  const cx = (s.x + (s.h ? s.len / 2 : 0.5)) * px, cy = (s.y + (s.h ? 0.5 : s.len / 2)) * px
  return <Sprite name={sprite} w={w} h={h} className={`bs-ship ${tone}`} style={{ left: cx - w / 2, top: cy - h / 2, objectFit: 'fill', transform: s.h ? undefined : 'rotate(90deg)' }} />
}
const Mark = ({ name, cell, size, px, scale, className = '' }) => (
  <span className="bs-mark" style={at(cell, size, px)}><Sprite name={name} size={px * scale} className={className} /></span>
)

// the ships still afloat and the ones gone down, as little pictures
function Fleet({ n, sunk, h = 18 }) {
  const gone = sunk.map((s) => s.len)
  return <span className="flex items-center gap-1">{E.fleetFor(n).map((len, i) => {
    const k = gone.indexOf(len)
    if (k >= 0) gone.splice(k, 1)
    return <Sprite key={i} name={HULL[len][0]} w={h * (0.5 + len * 0.45)} h={h} style={{ objectFit: 'fill', filter: k >= 0 ? 'grayscale(1) brightness(.45)' : 'none' }} />
  })}</span>
}

// one sea. ships = hulls to show (yours, or everyone's at the end); sunk ones are shown to all. shots = {cell: 1 hit | 0 miss}
export function Sea({ size, cell: px, ships = null, sunk = [], shots = {}, onCell, selected = null, last = null, aim = null }) {
  const g = Math.max(11, Math.round(px * 0.45)) // room for the coordinates
  const dead = new Set(sunk.flatMap((s) => E.cellsOf(s, size)))
  const down = (s) => dead.has(E.cellsOf(s, size)[0])
  const coord = { fontSize: Math.max(9, Math.round(g * 0.72)) }
  return (
    <div className="bs-sea no-outline" style={{ gridTemplateColumns: `${g}px ${size * px}px`, gridTemplateRows: `${g}px ${size * px}px` }}>
      <span />
      <div className="flex">{Array.from({ length: size }, (_, i) => <b key={i} className="bs-coord" style={{ ...coord, width: px }}>{'ABCDEFGHIJ'[i]}</b>)}</div>
      <div className="flex flex-col">{Array.from({ length: size }, (_, i) => <b key={i} className="bs-coord" style={{ ...coord, height: px }}>{i + 1}</b>)}</div>
      <div className="relative" style={{ width: size * px, height: size * px }}>
        {Array.from({ length: size * size }, (_, c) => onCell
          ? <button key={c} onClick={() => onCell(c)} aria-label={`cell ${c}`} className="bs-cell p-0" style={at(c, size, px)} />
          : <span key={c} className="bs-cell" style={at(c, size, px)} />)}
        {(ships || sunk).map((s, i) => <Ship key={i} s={s} px={px} tone={down(s) ? 'bs-wreck' : ships && selected === i ? 'bs-picked' : ''} />)}
        {sunk.map((s, i) => {
          const w = Math.min(s.len, 3) * px * 0.95
          return <span key={i} className="bs-mark" style={{ left: (s.x + (s.h ? s.len / 2 : 0.5)) * px - w / 2, top: (s.y + (s.h ? 0.5 : s.len / 2)) * px - w / 2, width: w, height: w }}><Sprite name="bs-sunk" size={w} className="bs-spin" /></span>
        })}
        {Object.entries(shots).map(([c, hit]) => +c === last?.cell ? null
          : hit ? (dead.has(+c) ? null : <Mark key={c} name="bs-hit" cell={+c} size={size} px={px} scale={1.05} />)
            : <Mark key={c} name="bs-miss" cell={+c} size={size} px={px} scale={1.05} />)}
        {last && <span key={`l${last.seq}`} className="bs-mark bs-last" style={at(last.cell, size, px)}>
          <Sprite name={last.hit ? 'bs-hit' : 'bs-miss'} size={px * (last.hit ? 1.5 : 1.3)} className="bs-pop" />
          {last.hit && [0, 1, 2].map((i) => <i key={i} className="bs-smoke" style={{ width: px * 0.55, height: px * 0.55, animationDelay: `${0.15 + i * 0.22}s`, left: `${10 + i * 20}%` }} />)}
        </span>}
        {aim != null && <span className="bs-aim" style={at(aim, size, px)} />}
      </div>
    </div>
  )
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [sel, setSel] = useState(0)
  const [target, setTarget] = useState(null)
  const [aim, setAim] = useState(null)
  const [tab, setTab] = useState(m?.mine ? 'attack' : 'fleet')
  useEffect(() => { setTab(m?.mine ? 'attack' : 'fleet'); setAim(null) }, [m?.mine]) // the radar comes up on your turn
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), size = u.size
  const px = Math.floor(320 / size)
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
  const enemy = aimAt && u.boards[aimAt]
  const locked = aim != null && enemy && enemy.shots[aim] === undefined ? aim : null
  const fire = () => { if (!m.mine || locked == null) return; send({ a: 'fire', target: aimAt, cell: locked }); setAim(null); haptic(50) }
  const myLast = l?.target === me.pid ? { cell: l.cell, seq: l.seq, hit: l.hit } : null
  return (
    <div className="flex-1 flex flex-col items-center p-3 gap-2 overflow-auto">
      <div className="flex justify-between items-center w-full font-black text-sm"><Fleet n={u.order.length} sunk={mine.sunk} /><span className="text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span><span>⭐ {u.scores[me.pid]}</span></div>
      {u.phase === 'place' && <>
        <div className="text-center font-bold">{m.ready ? t('等待其他人布阵…', 'Waiting for the others…') : t('点船选中，再点空格移动', 'Tap a ship, then a square to move it')}</div>
        <Sea size={size} cell={px} ships={m.ships} selected={m.ready ? null : sel} onCell={m.ready ? undefined : move} />
        {!m.ready && <div className="flex flex-col gap-2 w-full">
          <div className="grid grid-cols-2 gap-2">
            <button onClick={rotate} className="btn bg-sky-500 !py-3">🔄 {t('旋转', 'Rotate')}</button>
            <button onClick={() => send({ a: 'random' })} className="btn bg-violet-500 !py-3">🎲 {t('随机布阵', 'Randomize')}</button>
          </div>
          <button onClick={() => send({ a: 'ready' })} className="btn bg-emerald-500 !py-4 !text-2xl">⚔️ {t('确认开战', 'Ready')}</button>
        </div>}
      </>}
      {u.phase === 'play' && <>
        {m.mine ? <div className="cute text-xl text-amber-300 pop">{t('轮到你开炮！', 'Your shot!')}</div> : <div className="opacity-85">{t('等待', 'Waiting for')} <Who p={by[u.turn]} />…</div>}
        {l && <div className="text-sm font-bold"><Who p={by[l.by]} /> → <Who p={by[l.target]} />：{l.out ? t('全军覆没！', 'Fleet destroyed!') : l.sunk ? t('击沉！', 'Sunk!') : l.hit ? t('打中！', 'Hit!') : t('落空', 'Miss')}</div>}
        <div className="grid grid-cols-2 gap-1 w-full rounded-2xl bg-black/25 p-1">
          {[['attack', t('进攻海图', 'Attack Radar')], ['fleet', t('我方舰队', 'My Fleet')]].map(([k, label]) => <button key={k} onClick={() => setTab(k)} className={`rounded-xl py-2 font-black ${tab === k ? 'bg-amber-400 text-[#35165f]' : 'opacity-80'}`}>{label}</button>)}
        </div>
        {tab === 'attack' ? (mine.left > 0 && enemy ? <>
          <div className="flex gap-2 flex-wrap justify-center">{rivals.map((p) => <button key={p} onClick={() => { setTarget(p); setAim(null) }} className={`rounded-2xl px-2 py-1 font-black text-sm flex items-center gap-1 ${aimAt === p ? 'bg-amber-400 text-[#35165f]' : 'bg-white/20'}`}><Avatar a={by[p]?.avatar} size={28} />{by[p]?.name}</button>)}</div>
          <Sea size={size} cell={px} shots={enemy.shots} sunk={enemy.sunk} aim={locked} onCell={(c) => enemy.shots[c] === undefined && (sfx.pop(), setAim(c))} />
          <button onClick={fire} disabled={!m.mine || locked == null} className="bs-fire">{!m.mine ? t('等你的回合', 'Not your turn') : locked == null ? t('先点一个格子', 'Tap a square') : `${t('开炮！', 'FIRE')} ${'ABCDEFGHIJ'[locked % size]}${Math.floor(locked / size) + 1}`}</button>
        </> : <div className="cute text-xl">💀 {t('舰队覆没，观战中', 'Your fleet is gone – watch the rest')}</div>)
          : <Sea size={size} cell={px} ships={m.ships} shots={mine.shots} sunk={mine.sunk} last={myLast} />}
      </>}
      {u.phase === 'over' && <>
        <div className="rounded-2xl bg-amber-400/20 border-4 border-amber-400 p-3 text-center w-full pop">
          <div className="cute text-2xl">🏆 <Who p={by[u.winner]} /> {t('获胜！', 'wins!')}</div>
        </div>
        <Sea size={size} cell={px} ships={m.ships} shots={mine.shots} sunk={mine.sunk} />
      </>}
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), n = u.order.length, l = u.last
  const seen = useRef(l?.seq || 0)
  const [quake, setQuake] = useState(false)
  useEffect(() => {
    if (!l || l.seq <= seen.current) return
    seen.current = l.seq
    if (l.out) say(`${name(l.target)}全军覆没！`, `${name(l.target)}'s fleet is destroyed!`, { priority: 2 })
    else if (l.sunk) say('击沉！', 'Sunk!', { priority: 1 })
    else say(l.hit ? '打中！' : '落空', l.hit ? 'Hit!' : 'Miss')
    if (!l.hit) { sfx.flip(); return }
    sfx.boom(); setQuake(true)
    const off = setTimeout(() => setQuake(false), 500)
    return () => clearTimeout(off)
  }, [l?.seq]) // eslint-disable-line
  const two = n > 4, cols = two ? Math.ceil(n / 2) : n
  const grid = two ? 222 : Math.min(500, Math.floor(1240 / cols) - 44)
  const px = Math.floor(grid / u.size)
  return (
    <>
      <div className="absolute flex justify-center items-center gap-3" style={{ left: 0, right: 0, top: 60, height: 44 }}>
        <div className="tvpanel cute text-3xl px-6 py-0.5 whitespace-nowrap">
          {u.phase === 'place' ? t('布置舰队中…', 'Placing fleets…') : u.phase === 'over' ? `🏆 ${name(u.winner)} ${t('获胜！', 'wins!')}` : <>{t(`轮到 ${name(u.turn)} 开炮！`, `${name(u.turn)}'s shot!`)} <span className="text-2xl">⏱ {secs(u.deadline)}</span></>}
        </div>
        {l && u.phase === 'play' && <div className="tvpanel cute text-xl px-4 py-1 whitespace-nowrap">{name(l.by)} → {name(l.target)} {'ABCDEFGHIJ'[l.cell % u.size]}{Math.floor(l.cell / u.size) + 1} {l.sunk ? t('击沉！', 'sunk!') : l.hit ? t('打中！', 'hit!') : t('落空', 'miss')}</div>}
      </div>
      <div className={`absolute flex flex-wrap justify-center content-center gap-x-4 gap-y-2 ${quake ? 'bs-quake' : ''}`} style={{ left: 16, right: 16, top: 108, bottom: 6 }}>
        {u.order.map((p) => { const b = u.boards[p]; return (
          <div key={p} className="flex flex-col items-center gap-1" style={{ opacity: b.left ? 1 : 0.6 }}>
            <div className="tvpanel flex items-center gap-2 px-3 py-0.5" style={u.turn === p ? { outline: '4px solid #fbbf24', boxShadow: '0 0 18px 6px rgba(251,191,36,.7)' } : undefined}>
              <Avatar a={by[p]?.avatar} size={two ? 30 : 42} />
              <div className="flex flex-col leading-tight">
                <span className="flex items-center gap-2"><b className={two ? 'text-sm' : 'text-lg'}>{by[p]?.name}</b><b className={two ? 'text-sm' : ''}>⭐{u.scores[p]}</b>{u.phase === 'place' && <b>{b.ready ? '✅' : '✍️'}</b>}</span>
                <Fleet n={n} sunk={b.sunk} h={two ? 14 : 18} />
              </div>
            </div>
            <Sea size={u.size} cell={px} shots={b.shots} sunk={b.sunk} ships={b.ships} last={l?.target === p ? { cell: l.cell, seq: l.seq, hit: l.hit && !l.sunk } : null} />
          </div>
        ) })}
      </div>
    </>
  )
}
