// Lane Siege screens. The TV is the battlefield; every choice is made on the phones.
import { useEffect, useState } from 'react'
import { useT } from '../../i18n'
import { Piece, teamArt } from './art'
import { ART } from '../../components/art/Art'
import { Avatar } from '../../components/art/Avatars'
import { TEAMS, TEAM, BUILDINGS, GROUPS, UNITS, NUDGES, MODES, MAX_LVL, slotX, enemyOf, troopUpCost, laneName, onLane } from './cards'
import { secs } from '../ui'
import { MyMoney } from '../MoneyUI'

const INK = '#24292e', CREAM = '#faf6ec'
const card = { background: CREAM, color: INK, border: `3px solid ${INK}`, borderRadius: 18, boxShadow: '0 4px 0 rgba(36,41,46,.35)', textShadow: 'none' }
// the coin emoji comes out grey on some TVs, so the coin is drawn
const Coin = ({ size = 18 }) => <span aria-hidden className="inline-block shrink-0 rounded-full align-middle" style={{ width: size, height: size, background: 'radial-gradient(circle at 35% 30%, #fff3b0, #f4b400 70%)', border: `2px solid ${INK}` }} />
const PHASE = { pick: ['选队', 'Pick teams'], prep: ['布阵', 'Prepare'], clash: ['开战', 'Clash'], over: ['终局', 'Over'] }
const FACES = { red: ['runner', 'bruiser', 'pulse', 'campRunner'], blue: ['sapper', 'swarm', 'mortar', 'frost'] }
const artOf = (kind) => BUILDINGS[kind]?.art || kind
// seconds left, counting on its own between updates from the TV
function useSecs(deadline) {
  const [, again] = useState(0)
  useEffect(() => { const i = setInterval(() => again((n) => n + 1), 400); return () => clearInterval(i) }, [])
  return secs(deadline)
}

// a building as it looks on the field: cannons face the enemy, banners fly their team's colours
function Look({ kind, team, size }) {
  const d = BUILDINGS[kind]
  return <Piece k={teamArt(d.art, team)} size={size} flip={team === 'red' && d.art === 'mortar'} />
}

// ---- TV: the battlefield only ----
const FIELD_W = 1240, FIELD_H = 530, BASE_W = 62, GAP = 16
// Each lane is a road from the red lantern on the left to the blue lantern on the right, with a strip of lawn above it for
// both teams' buildings. Six lanes or more stand in two columns, so nothing gets too small to read from the sofa.
function layout(n) {
  const cols = n > 5 ? 2 : 1, rows = Math.ceil(n / cols), colW = (FIELD_W - GAP * (cols - 1)) / cols, rowH = FIELD_H / rows, span = colW - 2 * (BASE_W + 12)
  const tile = Math.min(90, Math.round(rowH * 0.53), Math.round(span * 0.13) - 2), road = Math.min(64, Math.round(rowH * 0.34)), unit = Math.min(72, Math.round(road * 1.3))
  const lanes = Array.from({ length: n }, (_, l) => {
    const x0 = Math.floor(l / rows) * (colW + GAP), top = (l % rows) * rowH + Math.max(0, (rowH - tile - road - 4) / 2 - 3)
    const from = x0 + BASE_W + 12
    return { x0, top, towerY: top + tile / 2, roadY: top + tile + 4 + road / 2, along: (x) => from + x * span }
  })
  return { cols, rows, colW, rowH, tile, road, unit, span, lanes }
}
// the garden the lanes run through, and a flagstone path between bamboo rails (both painted)
const MEADOW = { backgroundImage: `url(${ART('siege-bg.jpg')})`, backgroundSize: 'cover', backgroundPosition: 'center' }
const PATH = { backgroundImage: `url(${ART('siege/road.webp')})`, backgroundSize: 'auto 100%', backgroundRepeat: 'repeat-x' }
const Burst = ({ x, y, size }) => <svg className="absolute animate-pulse pointer-events-none" style={{ left: x - size / 2, top: y - size / 2 }} width={size} height={size} viewBox="0 0 100 100"><path d="M50 4 L61 34 L93 22 L72 50 L95 74 L62 68 L52 96 L40 68 L8 80 L28 52 L6 28 L38 34 Z" fill="#ffe14a" stroke="#c4531d" strokeWidth="6" /></svg>

function Team({ side, u, by, t }) {
  const info = TEAM[side], players = u.order.filter((p) => u.team[p] === side), many = players.length > 4
  return (
    <div className="absolute flex flex-col justify-center gap-1 px-4" style={{ ...card, top: 60, height: 74, width: 400, [side === 'red' ? 'left' : 'right']: 20, borderColor: info.color }}>
      <div className="flex items-center gap-2">
        <span className="rounded-full px-3 text-lg font-black text-white whitespace-nowrap shrink-0" style={{ background: info.color }}>{t(info.zh, info.en)}</span>
        <div className={`flex-1 flex justify-end ${many ? 'gap-1' : 'gap-2'}`}>
          {players.map((p) => <span key={p} className="flex items-center gap-0.5 whitespace-nowrap"><Avatar a={by[p]?.avatar} size={many ? 20 : 26} />{u.phase === 'prep' && u.ready[p] && <b className="text-sm" style={{ color: '#1f7a4d' }}>✓</b>}<b className={`flex items-center gap-0.5 ${many ? 'text-sm' : 'text-base'}`}><Coin size={many ? 10 : 14} />{u.coins[p]}</b></span>)}
        </div>
      </div>
      <div className="flex items-center gap-2"><b className="text-sm">{t('灯心', 'Core')}</b><div className="flex-1 h-4 rounded-full overflow-hidden" style={{ background: '#d8d2c2', border: `2px solid ${INK}` }}><div className="h-full" style={{ width: `${(u.core[side] / u.coreMax) * 100}%`, background: info.color, transition: 'width .3s' }} /></div><b>{u.core[side]}</b></div>
    </div>
  )
}

function Sides({ u, by, t, name }) {
  return TEAMS.map((side, i) => (
    <div key={side} className="absolute flex flex-col items-center gap-3 p-5" style={{ ...card, top: 180, left: i ? 660 : 140, width: 480, height: 430, borderColor: TEAM[side].color, borderWidth: 6, background: TEAM[side].soft }}>
      <div className="cute text-5xl" style={{ color: TEAM[side].color }}>{t(TEAM[side].zh, TEAM[side].en)}</div>
      <div className="flex items-end justify-center gap-3">{FACES[side].map((k) => (BUILDINGS[k] ? <Look key={k} kind={k} team={side} size={84} /> : <Piece key={k} k={k} size={84} flip={side === 'blue'} />))}</div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-2 w-full">
        {u.order.filter((p) => u.team[p] === side).map((p) => <div key={p} className="flex items-center gap-2 text-2xl font-black pop"><Avatar a={by[p]?.avatar} size={44} /><span className="truncate">{name(p)}</span></div>)}
      </div>
    </div>
  ))
}

function Result({ u, by, t, name }) {
  const color = u.winner === 'draw' ? INK : TEAM[u.winner].color
  return (
    <div className="absolute flex flex-col items-center gap-2 p-5 pop" style={{ ...card, left: 200, width: 880, top: 170, borderColor: color, borderWidth: 6 }}>
      <div className="cute text-5xl" style={{ color }}>{u.winner === 'draw' ? t('平手！', 'A draw!') : t(`${TEAM[u.winner].zh}胜利！`, `${TEAM[u.winner].en} wins!`)}</div>
      <div className="text-lg font-black">{t(`第 ${u.round} 回合 · 红灯 ${u.core.red} · 蓝灯 ${u.core.blue}`, `Round ${u.round} · red ${u.core.red} · blue ${u.core.blue}`)}</div>
      <div className="grid grid-cols-2 gap-6 w-full">
        {TEAMS.map((side) => (
          <div key={side}>
            <div className="flex items-center gap-2 cute text-2xl" style={{ color: TEAM[side].color }}><span className="flex-1">{t(TEAM[side].zh, TEAM[side].en)}</span><span className="w-14 text-right text-base">{t('击杀', 'Kills')}</span><span className="w-14 text-right text-base">{t('拆毁', 'Razed')}</span><span className="w-14 text-right text-base">{t('破灯', 'Damage')}</span></div>
            {u.order.filter((p) => u.team[p] === side).sort((a, b) => u.stats[b].dmg - u.stats[a].dmg || u.stats[b].kills - u.stats[a].kills).map((p) => <div key={p} className="flex items-center gap-2 text-lg font-black leading-8"><Avatar a={by[p]?.avatar} size={28} /><span className="flex-1 truncate">{name(p)}</span>{['kills', 'razed', 'dmg'].map((k) => <span key={k} className="w-14 text-right">{u.stats[p][k]}</span>)}</div>)}
          </div>
        ))}
      </div>
    </div>
  )
}

function Field({ u, by, t }) {
  const n = u.lanes, L = layout(n)
  const fights = u.units.filter((o) => o.team === 'red').flatMap((o) => {
    const foe = u.units.find((p) => p.team === 'blue' && p.lane === o.lane && p.x - o.x <= 0.04 && p.x - o.x >= -0.025)
    return foe ? [{ key: o.id, lane: o.lane, x: (o.x + foe.x) / 2 }] : []
  })
  return (
    <div className="absolute" style={{ left: 20, top: 140, width: FIELD_W, height: FIELD_H, textShadow: 'none' }}>
      {Array.from({ length: L.cols }, (_, c) => TEAMS.map((team) => {
        const x = c * (L.colW + GAP) + (team === 'red' ? 0 : L.colW - BASE_W)
        return <div key={c + team} className="absolute" style={{ left: x - 4, top: 14, bottom: 14, width: BASE_W, borderRadius: 30, background: `linear-gradient(${team === 'red' ? 90 : 270}deg, ${TEAM[team].color}77, ${TEAM[team].color}00)` }} />
      }))}
      {L.lanes.map((lane, l) => {
        const rush = u.warn.filter((w) => w.lane === l)
        const has = (team, kind) => u.builds.some((b) => b.team === team && b.lane === l && b.kind === kind)
        return <div key={l}>
          {TEAMS.map((team) => has(team, 'ward') && <div key={team} className="absolute animate-pulse" style={{ left: lane.along(team === 'red' ? 0.05 : 0.55), width: L.span * 0.4, top: lane.top, height: L.tile, borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(160,255,200,.6), transparent)' }} />)}
          <div className="absolute" style={{ left: lane.x0 + 34, width: L.colW - 68, top: lane.roadY - L.road / 2, height: L.road, borderRadius: L.road / 2, boxShadow: '0 5px 10px rgba(40,60,20,.28)', ...PATH }} />
          {TEAMS.map((team) => has(team, 'drum') && <div key={team} className="absolute animate-pulse" style={{ left: lane.along(team === 'red' ? 0 : 0.5), width: L.span * 0.5, top: lane.roadY - L.road / 2 + 6, height: L.road - 12, borderRadius: L.road / 2, background: `linear-gradient(${team === 'red' ? 90 : 270}deg, ${TEAM[team].color}77, ${TEAM[team].color}11)` }} />)}
          <div className="absolute flex justify-center" style={{ left: lane.along(0.5) - 70, width: 140, top: lane.top + 2 }}>
            <span className="font-black rounded-full px-2 whitespace-nowrap" style={{ fontSize: 13, lineHeight: '18px', background: rush.length === 1 ? TEAM[rush[0].team].color : rush.length ? '#7b3fa0' : 'rgba(250,246,236,.92)', color: rush.length ? '#fff' : INK, border: `2px solid ${rush.length ? '#fff' : INK}`, boxShadow: '0 2px 0 rgba(36,41,46,.3)' }}>{rush.length > 0 && '❗'}{t(...laneName(l, n))}</span>
          </div>
          {TEAMS.flatMap((team) => [0, 1, 2].map((k) => {
            const b = u.builds.find((o) => o.team === team && o.lane === l && o.slot === k), x = lane.along(slotX(team, k)), size = L.tile, wall = b?.kind === 'wall', color = TEAM[team].color
            return <div key={team + k} className="absolute" style={{ left: x - size / 2, top: lane.towerY - size / 2, width: size, height: size }}>
              {/* a round stone pad marks each spot; a built one glows in its team's colour */}
              <div className="absolute" style={{ left: 2, right: 2, bottom: -1, height: size * 0.36, borderRadius: '50%', background: b ? `radial-gradient(closest-side, ${color}cc, ${color}44 70%, transparent)` : 'radial-gradient(closest-side, rgba(245,236,208,.85), rgba(214,199,160,.55) 70%, transparent)', border: b ? 'none' : `1.5px solid ${color}88` }} />
              {b && !wall && <div className="absolute" style={{ left: -size * 0.08, top: -size * 0.18, opacity: b.off ? 0.4 : 1, filter: 'drop-shadow(0 4px 3px rgba(30,50,10,.4))' }}><Look kind={b.kind} team={team} size={size * 1.16} /></div>}
              {wall && <span className="absolute inset-x-0 bottom-0 flex items-center justify-center font-black text-white" style={{ height: size * 0.36, fontSize: size * 0.22 }}>▼</span>}
              {b && <>
                {b.lvl > 1 && <span className="absolute -bottom-1 -right-1 rounded-full px-1 font-black" style={{ fontSize: 11, lineHeight: '13px', background: '#ffd94d', color: INK, border: `2px solid ${INK}` }}>{b.lvl}★</span>}
                <span className="absolute -top-1 -left-2"><Avatar a={by[b.by]?.avatar} size={Math.max(18, size * 0.36)} /></span>
                {b.off && <span className="absolute -top-2 -right-2 text-xl">⚡</span>}
                {b.hp < 1 && <div className="absolute rounded-full overflow-hidden" style={{ left: 6, right: 6, bottom: -6, height: 6, background: '#3a241a', border: `1.5px solid ${INK}` }}><div className="h-full" style={{ width: `${b.hp * 100}%`, background: '#9be15d' }} /></div>}
              </>}
            </div>
          }))}
          {/* a barricade is the one thing that stands on the road: it has to be in the way */}
          {u.builds.filter((o) => o.lane === l && o.kind === 'wall').map((o) => <div key={o.id} className="absolute" style={{ left: lane.along(slotX(o.team, o.slot)) - L.unit / 2, top: lane.roadY - L.unit / 2, filter: `drop-shadow(0 0 4px ${TEAM[o.team].color})` }}><Piece k="wall" size={L.unit} /></div>)}
        </div>
      })}

      {/* each team's lantern tower guards its end of the lanes */}
      {Array.from({ length: L.cols }, (_, c) => TEAMS.map((team) => (
        <div key={c + team} className="absolute flex flex-col items-center justify-center" style={{ left: c * (L.colW + GAP) + (team === 'red' ? -14 : L.colW - BASE_W - 14), top: 0, bottom: 0, width: BASE_W + 28 }}>
          <div style={{ filter: `drop-shadow(0 0 10px rgba(255,226,140,.9)) drop-shadow(0 6px 4px rgba(30,40,10,.35))` }}><Piece k={teamArt('tower', team)} size={BASE_W + 40} /></div>
          <b className="rounded-full px-3 text-lg text-white -mt-1" style={{ background: TEAM[team].color, border: `3px solid ${INK}` }}>{u.core[team]}</b>
        </div>
      )))}

      <svg className="absolute inset-0 pointer-events-none" width={FIELD_W} height={FIELD_H}>
        {u.shots.map((sh, k) => { const lane = L.lanes[sh.lane], x = lane.along(sh.x); return <g key={k}><line x1={lane.along(slotX(sh.team, sh.slot))} y1={lane.towerY - L.tile * 0.2} x2={x} y2={lane.roadY} stroke={sh.kind === 'frost' ? '#d5f3ff' : sh.team === 'red' ? '#ffb09a' : '#a9d4ff'} strokeWidth="5" strokeLinecap="round" strokeDasharray={sh.kind === 'mortar' ? '2 12' : '14 10'} />{sh.kind === 'mortar' && <circle cx={x} cy={lane.roadY} r={L.unit * 0.65} fill="rgba(255,140,40,.45)" stroke="#e8731f" strokeWidth="4" />}</g> })}
      </svg>

      {u.units.map((o) => {
        const lane = L.lanes[o.lane], color = TEAM[o.team].color, size = L.unit * (o.lvl > 1 ? 1 + (o.lvl - 1) * 0.08 : 1)
        // a crowd spreads across the path, and only its leader wears the owner's face
        const spread = ((o.id % 3) - 1) * L.road * 0.13, leads = u.units.find((p) => p.lane === o.lane && p.by === o.by).id === o.id
        return (
          <div key={o.id} className="absolute" style={{ left: lane.along(o.x) - size / 2, top: lane.roadY - size / 2 + (o.team === 'red' ? -5 : 1) + spread, width: size, height: size, zIndex: 10 + (o.id % 3), transition: 'left .2s linear' }}>
            <div className="absolute" style={{ left: '8%', right: '8%', bottom: -1, height: 12, borderRadius: '50%', background: color, opacity: 0.75 }} />
            <div className="absolute inset-0" style={{ filter: o.slow ? 'drop-shadow(0 0 6px #7fd8ff) drop-shadow(0 0 4px #7fd8ff)' : o.guard ? 'drop-shadow(0 0 6px #fff27a) drop-shadow(0 0 4px #fff27a)' : 'none' }}><Piece k={o.kind} size={size} flip={o.team === 'blue'} /></div>
            {leads && <span className="absolute -top-1 -right-2"><Avatar a={by[o.by]?.avatar} size={Math.max(18, L.unit * 0.36)} /></span>}
            {o.lvl > 1 && <span className="absolute -top-2 left-0 font-black" style={{ color: '#ffe14a', textShadow: '0 1px 2px #000', fontSize: 12 }}>{'★'.repeat(o.lvl - 1)}</span>}
            <div className="absolute rounded-full overflow-hidden" style={{ left: 6, right: 6, bottom: -5, height: 7, background: '#3a241a', border: `1.5px solid ${INK}` }}><div className="h-full" style={{ width: `${o.hp * 100}%`, background: o.team === 'red' ? '#ff7a5c' : '#5cb0ff' }} /></div>
          </div>
        )
      })}
      {fights.map((f) => <Burst key={f.key} x={L.lanes[f.lane].along(f.x)} y={L.lanes[f.lane].roadY - L.unit * 0.35} size={L.unit * 0.55} />)}
      {u.pops.map((p) => { const lane = L.lanes[p.lane]; return <div key={p.id} className="absolute cute text-xl whitespace-nowrap" style={{ left: lane.along(p.x) - 10, top: lane.roadY - L.unit, color: p.team === 'red' ? '#ffb09a' : '#bfe0ff', textShadow: '0 2px 0 #000, 0 0 3px #000' }}>{p.text}</div> })}
    </div>
  )
}

export function TV({ u, by, name }) {
  const { t } = useT()
  const left = useSecs(u.deadline)
  const n = u.lanes, done = u.order.filter((p) => u.ready[p]).length
  const massing = u.warn.map((w) => [`${TEAM[w.team].zh}在${n === 3 ? '' : ' '}${laneName(w.lane, n)[0]}集结`, `${TEAM[w.team].en} is massing on ${laneName(w.lane, n)[1]}`])
  const lost = u.last && u.round > 1 ? [`上回合：红灯 −${u.last.red} · 蓝灯 −${u.last.blue}`, `Last round: red −${u.last.red} · blue −${u.last.blue}`] : ['在手机上建造和排兵，好了就点「准备完成」', 'Build and queue on your phone, then tap Done']
  const news = u.phase === 'prep' ? (massing.length ? [`❗ ${massing.map((m) => m[0]).join('，')}`, `❗ ${massing.map((m) => m[1]).join(', ')}`] : lost) : [u.events.at(-1)?.zh || '', u.events.at(-1)?.en || '']
  if (u.phase === 'pick') return <>
    <div className="absolute cute text-center text-3xl" style={{ ...card, left: 340, width: 600, top: 68, padding: 10 }}>{t(`选队 · ${n} 条路 · ⏱ ${left}`, `Pick a team · ${n} lanes · ⏱ ${left}`)}</div>
    <Sides u={u} by={by} t={t} name={name} />
  </>
  return <>
    <Team side="red" u={u} by={by} t={t} />
    <div className="absolute flex flex-col items-center justify-center leading-none" style={{ ...card, left: 440, width: 400, top: 60, height: 74, background: '#24365a', color: '#fff', borderColor: '#f4c95d' }}>
      <div className="text-base font-black">{u.round > u.rounds ? t('加时', 'Overtime') : t(`第 ${u.round} / ${u.rounds} 回合`, `Round ${u.round} / ${u.rounds}`)} · {t(...PHASE[u.phase])}{u.phase === 'prep' && ` · ${t('准备', 'done')} ${done}/${u.order.length}`}</div>
      {u.phase !== 'over' && <div className="cute text-4xl" style={{ color: '#ffd36a' }}>⏱ {left}</div>}
    </div>
    <Team side="blue" u={u} by={by} t={t} />
    <Field u={u} by={by} t={t} />
    <div className="absolute flex items-center justify-center text-lg font-black" style={{ ...card, left: 20, width: 1240, top: 676, height: 38 }}>{t(...news).replace('{a}', u.events.at(-1)?.a ? name(u.events.at(-1).a) : '')}</div>
    {u.phase === 'over' && <Result u={u} by={by} t={t} name={name} />}
  </>
}

// ---- phones ----
function Head({ s, left, t }) {
  const info = TEAM[s.mine]
  return (
    <div className="flex items-center gap-2 px-3 py-2 shrink-0" style={{ ...card, borderColor: info.color }}>
      <span className="rounded-full px-3 py-1 font-black text-white whitespace-nowrap" style={{ background: info.color }}>{t(info.zh, info.en)}</span>
      <span className="text-sm font-black leading-tight">{s.round}/{s.rounds} · {t(...PHASE[s.phase])} ⏱ {left}<br /><span style={{ color: TEAM.red.color }}>{t('红灯', 'Red')} {s.core.red}</span> · <span style={{ color: TEAM.blue.color }}>{t('蓝灯', 'Blue')} {s.core.blue}</span></span>
      <b className="ml-auto text-xl flex items-center gap-1"><Coin />{s.coins}</b>
    </div>
  )
}

// every lane as the TV shows it: red's three spots on the left, blue's on the right. Only my own spots can be chosen.
function MiniMap({ s, t, at, setAt }) {
  const low = s.lanes > 4
  const spot = (team, l, k) => {
    const b = s.builds.find((o) => o.team === team && o.lane === l && o.slot === k), mine = team === s.mine, on = mine && at[0] === l && at[1] === k
    return <button key={team + k} onClick={() => setAt([l, mine ? k : at[1]])} aria-pressed={on} aria-label={`${t(...laneName(l, s.lanes))} ${t(TEAM[team].zh, TEAM[team].en)} ${k + 1}`} className={`relative flex-1 min-w-0 rounded-lg flex items-center justify-center ${low ? 'h-9' : 'h-12'}`}
      style={{ background: b ? (mine ? CREAM : 'rgba(250,246,236,.6)') : mine ? 'rgba(105,72,34,.4)' : 'rgba(105,72,34,.15)', border: on ? '3px solid #ffd94d' : `2px ${b || mine ? 'solid' : 'dashed'} ${TEAM[team].color}`, boxShadow: on ? '0 0 10px 3px rgba(255,217,77,.85)' : 'none', opacity: mine ? 1 : 0.85 }}>
      {b ? <><Look kind={b.kind} team={team} size={low ? 28 : 38} />{b.lvl > 1 && <span className="absolute right-0 bottom-0 text-[10px] font-black" style={{ color: INK }}>{b.lvl}★</span>}</> : mine && <span className="text-xl text-white">＋</span>}
    </button>
  }
  return (
    <div className="flex flex-col gap-1.5 p-2 rounded-2xl shrink-0" style={{ border: `3px solid ${INK}`, ...MEADOW }}>
      {Array.from({ length: s.lanes }, (_, l) => {
        const label = laneName(l, s.lanes), queued = s.queue.filter((q) => q.lane === l), rush = s.warn.some((w) => w.lane === l && w.team !== s.mine), sel = at[0] === l
        return (
          <div key={l} className="flex flex-col gap-0.5">
            <div className="flex items-center gap-1">
              <button onClick={() => setAt([l, at[1]])} className="w-11 shrink-0 text-xs font-black rounded-md py-1" style={{ background: sel ? '#ffd94d' : 'rgba(30,55,20,.7)', color: sel ? INK : '#fff' }}>{rush ? '❗' : ''}{t(...label)}</button>
              {[0, 1, 2].map((k) => spot('red', l, k))}
              <span className="w-1 self-stretch rounded" style={{ background: 'rgba(255,255,255,.7)' }} />
              {[2, 1, 0].map((k) => spot('blue', l, k))}
            </div>
            <div className="flex items-center justify-center gap-0.5 rounded-full overflow-hidden" style={{ marginLeft: 48, height: queued.length ? 22 : 11, ...PATH }}>
              {queued.map((q, i) => <Piece key={i} k={q.kind} size={18} flip={s.mine === 'blue'} />)}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function Building({ s, send, t, at }) {
  const [buy, setBuy] = useState('pulse')
  const [lane, slot] = at
  const here = s.builds.find((b) => b.team === s.mine && b.lane === lane && b.slot === slot)
  const where = `${onLane(lane, s.lanes)}第 ${slot + 1} 格`
  const act = (a, extra) => send({ a, lane, slot, ...extra })
  if (here) {
    const d = BUILDINGS[here.kind]
    return (
      <div className="p-2 flex flex-col gap-2 shrink-0" style={card}>
        <div className="flex items-center gap-2"><Look kind={here.kind} team={s.mine} size={52} /><div className="leading-tight"><b className="text-lg">{t(d.zh, d.en)} {'★'.repeat(here.lvl)}</b><div className="text-xs">{t(...d.note)}{d.unit ? t(` · 每回合 ${here.lvl} 队`, ` · ${here.lvl} a round`) : ''}</div></div></div>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn bg-emerald-500" disabled={!here.up || s.coins < here.up} onClick={() => act('up')}>{here.up ? <>⬆ {t('升级', 'Upgrade')} <Coin size={14} />{here.up}</> : t('已满级', 'Max level')}</button>
          <button className="btn bg-rose-400" disabled={here.by !== s.pid} onClick={() => act('sell')}>{here.by === s.pid ? <>{t('拆掉', 'Sell')} +<Coin size={14} />{here.sell}</> : t('队友的', "Teammate's")}</button>
        </div>
        {d.range && <div className="flex gap-1 text-sm font-black">{Object.entries(MODES).map(([m, label]) => <button key={m} onClick={() => act('mode', { mode: m })} aria-pressed={here.mode === m} className="flex-1 rounded-full py-1" style={{ border: `2px solid ${INK}`, background: here.mode === m ? '#ffd94d' : 'transparent' }}>{t('打', '')}{t(...label)}</button>)}</div>}
      </div>
    )
  }
  const d = BUILDINGS[buy]
  return <>
    <button className="btn bg-emerald-500 !py-3 shrink-0" disabled={s.coins < d.cost} onClick={() => act('build', { kind: buy })}>{t(`${where}建${d.zh}`, `Build ${d.en} on ${laneName(lane, s.lanes)[1]}, spot ${slot + 1}`)} · <Coin size={14} />{d.cost}</button>
    <div className="text-center text-xs font-bold text-white shrink-0">{t(...d.note)}</div>
    {Object.entries(GROUPS).map(([group, title]) => (
      <div key={group} className="shrink-0">
        <div className="text-sm font-black text-white mb-1">{t(...title)}</div>
        <div className="grid grid-cols-4 gap-1.5">
          {Object.entries(BUILDINGS).filter(([, b]) => b.group === group).map(([k, b]) => (
            <button key={k} onClick={() => setBuy(k)} aria-pressed={buy === k} className="flex flex-col items-center p-1 leading-tight" style={{ ...card, borderRadius: 12, background: buy === k ? '#fff0c2' : CREAM, borderColor: buy === k ? '#e8833a' : INK, opacity: s.coins < b.cost ? 0.45 : 1 }}>
              <Look kind={k} team={s.mine} size={38} />
              <b className="text-xs">{t(b.zh, b.en)}</b>
              <span className="text-xs font-black" style={{ color: '#a8620f' }}><Coin size={11} />{b.cost}</span>
            </button>
          ))}
        </div>
      </div>
    ))}
  </>
}

const unitNumbers = (d, lvl, t) => t(`血 ${Math.round(d.hp * [1, 1, 1.35, 1.75][lvl])} · 灯伤 ${Math.round(d.core * [1, 1, 1.35, 1.75][lvl])}`, `${Math.round(d.hp * [1, 1, 1.35, 1.75][lvl])} hp · ${Math.round(d.core * [1, 1, 1.35, 1.75][lvl])} core`)
function Sending({ s, send, t, lane }) {
  return <>
    <div className="text-center text-sm font-black text-white shrink-0">{t(`点兵种，派往${laneName(lane, s.lanes)[0]}的敌灯`, `Tap a troop to send it down ${laneName(lane, s.lanes)[1]}`)}</div>
    <div className="grid grid-cols-2 gap-2 shrink-0">
      {Object.entries(UNITS).map(([k, d]) => (
        <button key={k} onClick={() => send({ a: 'send', lane, kind: k })} disabled={s.coins < d.cost} className="flex items-center gap-2 p-2 text-left leading-tight disabled:opacity-45" style={card}>
          <Piece k={k} size={48} flip={s.mine === 'blue'} />
          <span><b>{t(d.zh, d.en)} {'★'.repeat(s.troops[k] - 1)}</b><br /><span className="text-xs font-black" style={{ color: '#a8620f' }}><Coin size={11} />{d.cost}</span> <span className="text-xs">{t(...d.note)}</span></span>
        </button>
      ))}
    </div>
    <button onClick={() => send({ a: 'undo' })} disabled={!s.queue.some((q) => q.pid === s.pid)} className="btn bg-white/20 shrink-0">↩ {t('撤销上一队', 'Undo last')}</button>
  </>
}

function Training({ s, send, t }) {
  return <>
    <div className="text-center text-sm font-black text-white shrink-0">{t('升级后整局有效，兵营出的兵也一起变强', 'Lasts the whole match, for camp troops too')}</div>
    <div className="flex flex-col gap-1.5 shrink-0">
      {Object.entries(UNITS).map(([k, d]) => {
        const lvl = s.troops[k], cost = troopUpCost(k, lvl)
        return (
          <div key={k} className="flex items-center gap-2 p-2" style={card}>
            <Piece k={k} size={44} flip={s.mine === 'blue'} />
            <div className="flex-1 leading-tight"><b>{t(d.zh, d.en)} {'★'.repeat(lvl)}</b><div className="text-xs">{unitNumbers(d, lvl, t)}{lvl < MAX_LVL && <span style={{ color: '#1f7a4d' }}> → {unitNumbers(d, lvl + 1, t)}</span>}</div></div>
            <button className="btn bg-emerald-500 !px-3" disabled={!cost || s.coins < cost} onClick={() => send({ a: 'train', kind: k })}>{cost ? <>⬆ <Coin size={13} />{cost}</> : t('满级', 'Max')}</button>
          </div>
        )
      })}
    </div>
  </>
}

const TABS = [['build', '🏗️', '建造', 'Build'], ['send', '⚔️', '出兵', 'Send'], ['train', '⭐', '升级兵', 'Troops']]
function Prep({ s, send, t, left }) {
  const [at, setAt] = useState([0, 2]), [tab, setTab] = useState('build')
  const spot = [Math.min(at[0], s.lanes - 1), at[1]]
  const ready = s.ready[s.pid], done = Object.values(s.ready).filter(Boolean).length, all = Object.keys(s.ready).length
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="flex-1 min-h-0 overflow-auto flex flex-col gap-2 p-2">
        <Head s={s} left={left} t={t} />
        <MiniMap s={s} t={t} at={spot} setAt={setAt} />
        <div className="grid grid-cols-3 gap-1.5 shrink-0">{TABS.map(([k, icon, zh, en]) => <button key={k} onClick={() => setTab(k)} aria-pressed={tab === k} className="rounded-xl py-2 font-black" style={{ background: tab === k ? '#ffd94d' : CREAM, color: INK, border: `3px solid ${INK}` }}>{icon} {t(zh, en)}</button>)}</div>
        {tab === 'build' && <Building s={s} send={send} t={t} at={spot} />}
        {tab === 'send' && <Sending s={s} send={send} t={t} lane={spot[0]} />}
        {tab === 'train' && <Training s={s} send={send} t={t} />}
        <MyMoney book={s.book} t={t} />
      </div>
      <div className="p-2 shrink-0"><button className={`btn w-full !py-3 ${ready ? 'bg-amber-400' : 'bg-sky-500'}`} onClick={() => send({ a: 'ready', on: !ready })}>{ready ? t(`已完成 ${done}/${all} · 点一下再改`, `Done ${done}/${all} · tap to change`) : t(`✓ 准备完成 ${done}/${all}`, `✓ Done ${done}/${all}`)}</button></div>
    </div>
  )
}

function Clash({ s, send, t, left }) {
  const [at, setAt] = useState([0, 2])
  const lane = Math.min(at[0], s.lanes - 1), can = s.charge && s.marching.includes(lane)
  return (
    <div className="flex-1 min-h-0 overflow-auto flex flex-col gap-2 p-2">
      <Head s={s} left={left} t={t} />
      <div className="text-center text-sm font-black text-white shrink-0">{s.charge ? t('选一条有我方兵的路，下一次号令', 'Pick a lane with your troops, then give one command') : t('本回合号令已用完，看电视！', 'Command used. Watch the TV!')}</div>
      <div className="grid grid-cols-2 gap-2 shrink-0">{Object.entries(NUDGES).map(([k, n]) => <button key={k} disabled={!can} onClick={() => send({ a: 'nudge', lane, kind: k })} className="flex flex-col items-center p-2 disabled:opacity-40" style={card}><Piece k={k} size={56} /><b>{t(n.zh, n.en)}</b><span className="text-xs">{t(`用${onLane(lane, s.lanes)}`, `On ${laneName(lane, s.lanes)[1]}`)}</span></button>)}</div>
      <MiniMap s={s} t={t} at={[lane, at[1]]} setAt={setAt} />
    </div>
  )
}

export function Phone({ s, send }) {
  const { t } = useT()
  const left = useSecs(s.deadline)
  if (s.phase === 'pick') return (
    <div className="flex-1 flex flex-col justify-center gap-3 p-3">
      <div className="text-center cute text-3xl text-white">{t(`选一队 ⏱ ${left}`, `Pick a team ⏱ ${left}`)}</div>
      {TEAMS.map((team) => {
        const mine = s.mine === team, full = !mine && s.count[team] >= s.cap
        return (
          <button key={team} disabled={full} onClick={() => send({ a: 'team', team })} aria-pressed={mine} className="flex flex-col items-center gap-1 p-4 disabled:opacity-40" style={{ ...card, borderColor: TEAM[team].color, borderWidth: mine ? 8 : 4, background: TEAM[team].soft }}>
            <span className="cute text-4xl" style={{ color: TEAM[team].color }}>{t(TEAM[team].zh, TEAM[team].en)} {mine ? '✓' : ''}</span>
            <span className="flex gap-1">{FACES[team].map((k) => (BUILDINGS[k] ? <Look key={k} kind={k} team={team} size={52} /> : <Piece key={k} k={k} size={52} flip={team === 'blue'} />))}</span>
            <span className="text-sm font-bold">{s.count[team]}/{s.cap}</span>
          </button>
        )
      })}
    </div>
  )
  if (s.phase === 'over') {
    const me = s.stats[s.pid], won = s.winner === s.mine
    return (
      <div className="flex-1 flex flex-col gap-2 p-3 overflow-auto">
        <div className="p-4 text-center" style={{ ...card, borderColor: TEAM[s.mine].color, borderWidth: 5 }}>
          <div className="cute text-4xl" style={{ color: TEAM[s.mine].color }}>{s.winner === 'draw' ? t('平手', 'Draw') : won ? t('胜利！', 'You win!') : t('惜败', 'Defeat')}</div>
          <div className="font-black mt-2">{t(`击杀 ${me.kills} · 拆毁 ${me.razed} · 打灯 ${me.dmg} · 出兵 ${me.sent}`, `${me.kills} kills · ${me.razed} razed · ${me.dmg} core damage · ${me.sent} sent`)}</div>
          <div className="text-sm font-bold mt-1">{t(`${TEAM[s.mine].zh} ${s.core[s.mine]} : ${s.core[enemyOf(s.mine)]} ${TEAM[enemyOf(s.mine)].zh}`, `${s.core[s.mine]} : ${s.core[enemyOf(s.mine)]}`)}</div>
        </div>
        <MyMoney book={s.book} t={t} />
      </div>
    )
  }
  return s.phase === 'prep' ? <Prep s={s} send={send} t={t} left={left} /> : <Clash s={s} send={send} t={t} left={left} />
}
