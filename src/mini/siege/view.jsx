// Lane Siege screens. The TV is the battlefield; every choice is made on the phones.
import { useEffect, useState } from 'react'
import { useT } from '../../i18n'
import { Piece } from './art'
import { Avatar } from '../../components/art/Avatars'
import { TOWERS, UNITS, NUDGES, MODES, SLOT_AT, laneName, onLane } from './cards'
import { secs } from '../ui'
import { MyMoney } from '../MoneyUI'

const INK = '#24292e'
const ATK = '#c8473a', DEF = '#1f7a70', CREAM = '#faf6ec'
const card = { background: CREAM, color: INK, border: `3px solid ${INK}`, borderRadius: 18, boxShadow: '0 4px 0 rgba(36,41,46,.35)', textShadow: 'none' }
// the coin emoji comes out grey on some TVs, so the coin is drawn
const Coin = ({ size = 18 }) => <span aria-hidden className="inline-block shrink-0 rounded-full align-middle" style={{ width: size, height: size, background: 'radial-gradient(circle at 35% 30%, #fff3b0, #f4b400 70%)', border: `2px solid ${INK}` }} />
const PHASE = { pick: ['选边', 'Pick sides'], prep: ['布阵', 'Prepare'], clash: ['开战', 'Clash'], pay: ['结算', 'Payout'], over: ['终局', 'Over'] }
const SIDE = { def: ['守城', 'Defend', DEF], atk: ['攻城', 'Attack', ATK] }
// seconds left, counting on its own between updates from the TV
function useSecs(deadline) {
  const [, again] = useState(0)
  useEffect(() => { const i = setInterval(() => again((n) => n + 1), 400); return () => clearInterval(i) }, [])
  return secs(deadline)
}

// ---- TV: the battlefield only ----
const FIELD_W = 1232, FIELD_H = 522
// Each lane is a dirt road with a strip of lawn above it for the towers. Six lanes or more stand in two columns, so
// nothing gets too small to read from the sofa. Every lane runs from its gate on the left to a lantern on the right.
function layout(n) {
  const cols = n > 5 ? 2 : 1, rows = Math.ceil(n / cols), colW = FIELD_W / cols, rowH = FIELD_H / rows
  const tile = Math.min(90, Math.round(rowH * 0.53)), road = Math.min(64, Math.round(rowH * 0.34)), unit = Math.min(76, Math.round(road * 1.3))
  const lanes = Array.from({ length: n }, (_, l) => {
    const x0 = Math.floor(l / rows) * colW, top = (l % rows) * rowH + Math.max(0, (rowH - tile - road - 4) / 2 - 3) // a little high, so the last lane's health bars fit
    const from = x0 + 92, to = x0 + colW - 84
    return { x0, top, towerY: top + tile / 2, roadY: top + tile + 4 + road / 2, along: (x) => from + x * (to - from) }
  })
  return { cols, rows, colW, rowH, tile, road, unit, lanes }
}
const LAWN = { backgroundColor: '#7fb547', backgroundImage: 'conic-gradient(rgba(255,255,255,.13) 25%, rgba(0,0,0,.04) 0 50%, rgba(255,255,255,.13) 0 75%, rgba(0,0,0,.04) 0)', backgroundSize: '104px 104px' }
const DIRT = { backgroundColor: '#d3ab6e', backgroundImage: 'radial-gradient(circle at 30% 35%, rgba(122,88,45,.35) 3px, transparent 4px), radial-gradient(circle at 75% 70%, rgba(255,240,205,.55) 4px, transparent 5px)', backgroundSize: '46px 30px, 62px 38px' }

function Team({ side, u, by, t, right }) {
  const def = side === 'def', players = u.order.filter((p) => u.side[p] === side), many = players.length > 4
  return (
    <div className="absolute flex flex-col justify-center gap-1 px-4" style={{ ...card, top: 60, height: 74, width: 400, [right ? 'right' : 'left']: 20, borderColor: def ? DEF : ATK }}>
      <div className="flex items-center gap-2">
        <span className="rounded-full px-3 text-lg font-black text-white whitespace-nowrap shrink-0" style={{ background: def ? DEF : ATK }}>{t(SIDE[side][0], SIDE[side][1])}</span>
        <div className={`flex-1 flex justify-end ${many ? 'gap-1' : 'gap-2'}`}>
          {players.map((p) => <span key={p} className="flex items-center gap-0.5 whitespace-nowrap"><Avatar a={by[p]?.avatar} size={many ? 20 : 26} />{u.phase === 'prep' && u.ready[p] && <b className="text-xs" style={{ color: '#1f7a4d' }}>✓</b>}<b className={`flex items-center gap-0.5 ${many ? 'text-sm' : 'text-base'}`}><Coin size={many ? 10 : 14} />{u.coins[p]}</b></span>)}
        </div>
      </div>
      {def
        ? <div className="flex items-center gap-2"><b className="text-sm">{t('灯心', 'Core')}</b><div className="flex-1 h-4 rounded-full overflow-hidden" style={{ background: '#d8d2c2', border: `2px solid ${INK}` }}><div className="h-full" style={{ width: `${(u.core / u.coreMax) * 100}%`, background: u.core > u.coreMax / 3 ? '#2fbf80' : '#e5484d', transition: 'width .3s' }} /></div><b>{u.core}/{u.coreMax}</b></div>
        : <div className="text-sm font-bold opacity-75">{u.phase === 'clash' ? t(`场上 ${u.units.length} 队`, `${u.units.length} squads on the road`) : t(`已排 ${u.queued} 队`, `${u.queued} squads queued`)}</div>}
    </div>
  )
}

function Sides({ u, by, t, name }) {
  return ['atk', 'def'].map((side, i) => (
    <div key={side} className="absolute flex flex-col items-center gap-3 p-5" style={{ ...card, top: 180, left: i ? 660 : 140, width: 480, height: 430, borderColor: SIDE[side][2], borderWidth: 5 }}>
      <div className="cute text-4xl" style={{ color: SIDE[side][2] }}>{t(SIDE[side][0], SIDE[side][1])}</div>
      <div className="flex items-end justify-center gap-3">{(side === 'def' ? ['pulse', 'mortar', 'frost', 'wall'] : ['runner', 'bruiser', 'swarm', 'sapper']).map((k) => <Piece key={k} k={k} size={84} />)}</div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-2 w-full">
        {u.order.filter((p) => u.side[p] === side).map((p) => <div key={p} className="flex items-center gap-2 text-2xl font-black pop"><Avatar a={by[p]?.avatar} size={44} /><span className="truncate">{name(p)}</span></div>)}
      </div>
    </div>
  ))
}

function Result({ u, by, t, name }) {
  const best = (side, key) => u.order.filter((p) => u.side[p] === side).sort((a, b) => u.stats[b][key] - u.stats[a][key])
  return (
    <div className="absolute flex flex-col items-center gap-3 p-5 pop" style={{ ...card, left: 260, width: 760, top: 190, borderColor: SIDE[u.winner][2], borderWidth: 6 }}>
      <div className="cute text-5xl" style={{ color: SIDE[u.winner][2] }}>{u.winner === 'def' ? t('守城胜利！', 'Defence wins!') : t('攻城胜利！', 'Attack wins!')}</div>
      <div className="text-lg font-black">{u.winner === 'def' ? t(`灯心还剩 ${u.core}/${u.coreMax}`, `Core left ${u.core}/${u.coreMax}`) : t(`第 ${u.round} 回合灯心熄灭`, `The core went dark in round ${u.round}`)}</div>
      <div className="grid grid-cols-2 gap-6 w-full">
        {[['def', 'kills', t('击杀榜', 'Takedowns')], ['atk', 'dmg', t('破城榜', 'Core damage')]].map(([side, key, title]) => (
          <div key={side}>
            <div className="cute text-2xl" style={{ color: SIDE[side][2] }}>{title}</div>
            {best(side, key).slice(0, 5).map((p, i) => <div key={p} className="flex items-center gap-2 text-xl font-black leading-9"><span className="w-7">{['🥇', '🥈', '🥉'][i] || i + 1}</span><Avatar a={by[p]?.avatar} size={30} /><span className="flex-1 truncate">{name(p)}</span><span>{u.stats[p][key]}</span></div>)}
          </div>
        ))}
      </div>
    </div>
  )
}

export function TV({ u, by, name }) {
  const { t } = useT()
  const left = useSecs(u.deadline)
  const n = u.lanes, L = layout(n)
  const news = u.warn.length
    ? [`${u.warn.map((l) => laneName(l, n)[0]).join('、')}${u.phase === 'prep' ? '大军集结！' : '快攻到灯心了！'}`, `${u.phase === 'prep' ? 'A big push is gathering on' : 'Troops near the core on'} ${u.warn.map((l) => laneName(l, n)[1]).join(', ')}`]
    : u.phase === 'prep' ? ['守方在手机上布塔，攻方在手机上排兵', 'Defenders build and attackers queue troops on their phones']
      : u.phase === 'pay' ? [u.last?.leaked ? `本回合灯心受损 ${u.last.leaked}` : '本回合灯心毫发无伤', u.last?.leaked ? `The core lost ${u.last.leaked} this round` : 'The core is untouched this round']
        : [u.events.at(-1)?.zh || '', u.events.at(-1)?.en || '']
  if (u.phase === 'pick') return <>
    <div className="absolute cute text-center text-3xl" style={{ ...card, left: 340, width: 600, top: 68, padding: 10 }}>{t(`选边 · ${n} 条路 · ⏱ ${left}`, `Pick a side · ${n} lanes · ⏱ ${left}`)}</div>
    <Sides u={u} by={by} t={t} name={name} />
  </>
  return <>
    <Team side="atk" u={u} by={by} t={t} />
    <div className="absolute flex flex-col items-center justify-center leading-none" style={{ ...card, left: 440, width: 400, top: 60, height: 74, background: '#24365a', color: '#fff', borderColor: '#f4c95d' }}>
      <div className="text-base font-black">{t(`第 ${u.round} / ${u.rounds} 回合`, `Round ${u.round} / ${u.rounds}`)} · {t(...PHASE[u.phase])}</div>
      {u.phase !== 'over' && <div className="cute text-4xl" style={{ color: '#ffd36a' }}>⏱ {left}</div>}
    </div>
    <Team side="def" u={u} by={by} t={t} right />

    <div className="absolute overflow-hidden" style={{ left: 20, top: 140, width: FIELD_W + 8, height: FIELD_H + 8, borderRadius: 24, border: `4px solid ${INK}`, textShadow: 'none', ...LAWN }}>
      {L.lanes.map((lane, l) => {
        const rush = u.warn.includes(l)
        return <div key={l}>
          <div className="absolute" style={{ left: lane.x0 + 40, width: L.colW - 96, top: lane.roadY - L.road / 2, height: L.road, borderRadius: 14, borderTop: '4px solid #9a7642', borderBottom: '4px solid #9a7642', boxShadow: rush ? '0 0 16px 6px rgba(255,88,70,.85)' : '0 3px 0 rgba(40,70,20,.3)', ...DIRT }} />
          <div className="absolute flex items-center justify-center" style={{ left: lane.x0 + 8, top: lane.top + (L.tile + L.road + 4 - Math.min(78, L.tile + L.road)) / 2, width: 78, height: Math.min(78, L.tile + L.road) }}><Piece k="gate" size={Math.min(78, L.tile + L.road)} /></div>
          <div className="absolute font-black rounded-full px-2 whitespace-nowrap" style={{ left: lane.x0 + 80, top: lane.top + 2, fontSize: 13, lineHeight: '18px', background: rush ? '#e5484d' : 'rgba(30,55,20,.7)', color: '#fff' }}>{rush && '❗'}{t(...laneName(l, n))}</div>
          {SLOT_AT.map((at, k) => {
            const tw = u.towers.find((o) => o.lane === l && o.slot === k), x = lane.along(at), wall = tw?.kind === 'wall', size = L.tile
            return <div key={k} className="absolute" style={{ left: x - size / 2, top: lane.towerY - size / 2, width: size, height: size }}>
              <div className="absolute" style={{ left: 2, right: 2, bottom: 0, height: size * 0.42, borderRadius: '50%', background: tw ? 'rgba(105,72,34,.55)' : 'rgba(105,72,34,.3)', border: tw ? `3px solid ${DEF}` : '2px dashed rgba(255,255,255,.75)' }} />
              {!tw && <span className="absolute inset-x-0 bottom-0 flex items-center justify-center font-black" style={{ height: size * 0.42, fontSize: size * 0.34, color: 'rgba(255,255,255,.85)' }}>＋</span>}
              {tw && !wall && <div className="absolute" style={{ left: 0, top: -3, opacity: tw.off ? 0.4 : 1, filter: 'drop-shadow(0 3px 2px rgba(30,50,10,.45))' }}><Piece k={tw.kind} size={size} /></div>}
              {wall && <span className="absolute inset-x-0 bottom-0 flex items-center justify-center font-black text-white" style={{ height: size * 0.42, fontSize: size * 0.22 }}>{t('拒马', 'Wall')} ▼</span>}
              {tw && <><span className="absolute -bottom-1 -right-1 rounded-full px-1 font-black" style={{ fontSize: 11, lineHeight: '13px', background: '#ffd94d', color: INK, border: `2px solid ${INK}` }}>{tw.lvl}★</span><span className="absolute -top-1 -left-3"><Avatar a={by[tw.by]?.avatar} size={Math.max(20, size * 0.4)} /></span>{tw.off && <span className="absolute -top-2 -right-2 text-xl">⚡</span>}</>}
            </div>
          })}
          {/* a barricade is the one thing that stands on the road: it has to be in the way */}
          {u.towers.filter((o) => o.lane === l && o.kind === 'wall').map((o) => <div key={o.id} className="absolute" style={{ left: Math.max(lane.along(SLOT_AT[o.slot]) - L.unit / 2, lane.along(SLOT_AT[o.slot] - 0.035) + L.unit * 0.2), top: lane.roadY - L.unit / 2, opacity: o.broken ? 0.3 : o.off ? 0.55 : 1 }}><Piece k="wall" size={L.unit} /></div>)}
        </div>
      })}

      {Array.from({ length: L.cols }, (_, c) => (
        <div key={c} className="absolute flex flex-col items-center justify-center" style={{ left: (c + 1) * L.colW - 66, top: 6, bottom: 6, width: 60, borderRadius: 18, background: 'rgba(60,40,20,.45)', border: `3px solid ${INK}` }}>
          <div style={{ filter: 'drop-shadow(0 0 14px rgba(255,210,77,.95))' }}><Piece k="core" size={56} /></div>
          <b className="text-lg text-white">{u.core}</b>
        </div>
      ))}

      <svg className="absolute inset-0 pointer-events-none" width={FIELD_W} height={FIELD_H}>
        {u.shots.map((sh, k) => { const lane = L.lanes[sh.lane], x = lane.along(sh.x); return <g key={k}><line x1={lane.along(SLOT_AT[sh.slot])} y1={lane.towerY - L.tile * 0.2} x2={x} y2={lane.roadY} stroke={sh.kind === 'frost' ? '#d5f3ff' : '#fff27a'} strokeWidth="5" strokeLinecap="round" strokeDasharray={sh.kind === 'mortar' ? '2 12' : '14 10'} />{sh.kind === 'mortar' && <circle cx={x} cy={lane.roadY} r={L.unit * 0.65} fill="rgba(255,140,40,.45)" stroke="#e8731f" strokeWidth="4" />}</g> })}
      </svg>

      {u.units.map((o) => { const lane = L.lanes[o.lane]; return (
        <div key={o.id} className="absolute" style={{ left: lane.along(o.x) - L.unit / 2, top: lane.roadY - L.unit / 2 - 4, width: L.unit, height: L.unit, transition: 'left .2s linear' }}>
          <div className="absolute" style={{ left: '12%', right: '12%', bottom: 0, height: 10, borderRadius: '50%', background: 'rgba(70,45,15,.4)' }} />
          <div className="absolute inset-0" style={{ filter: o.slow ? 'drop-shadow(0 0 6px #7fd8ff) drop-shadow(0 0 4px #7fd8ff)' : o.guard ? 'drop-shadow(0 0 6px #2f8fd0) drop-shadow(0 0 4px #2f8fd0)' : 'none' }}><Piece k={o.kind} size={L.unit} /></div>
          <span className="absolute -top-1 -right-2"><Avatar a={by[o.by]?.avatar} size={Math.max(18, L.unit * 0.36)} /></span>
          <div className="absolute rounded-full overflow-hidden" style={{ left: 6, right: 6, bottom: -4, height: 7, background: '#5a1f1a', border: `1.5px solid ${INK}` }}><div className="h-full" style={{ width: `${o.hp * 100}%`, background: '#ff8a5c' }} /></div>
        </div>
      ) })}
      {u.pops.map((p) => { const lane = L.lanes[p.lane]; return <div key={p.id} className="absolute cute text-xl pop" style={{ left: lane.along(p.x) + L.unit / 3, top: lane.roadY - L.unit, color: p.bad ? '#ff6b5e' : '#ffe36a', textShadow: '0 2px 0 #000, 0 0 3px #000' }}>{p.text}</div> })}
    </div>

    <div className="absolute flex items-center justify-center text-lg font-black" style={{ ...card, left: 20, width: 1240, top: 676, height: 38 }}>{t(...news).replace('{a}', u.events.at(-1)?.a ? name(u.events.at(-1).a) : '')}</div>
    {u.phase === 'over' && <Result u={u} by={by} t={t} name={name} />}
  </>
}

// ---- phones: your side, your coins, your cards ----
function Head({ s, left, t }) {
  return (
    <div className="flex items-center gap-2 px-3 py-2" style={{ ...card, borderColor: SIDE[s.mySide][2] }}>
      <span className="rounded-full px-3 py-1 font-black text-white" style={{ background: SIDE[s.mySide][2] }}>{t(SIDE[s.mySide][0], SIDE[s.mySide][1])}</span>
      <span className="text-sm font-black leading-tight">{t(`${s.round}/${s.rounds}`, `${s.round}/${s.rounds}`)} · {t(...PHASE[s.phase])} ⏱ {left}<br />{t('灯心', 'Core')} {s.core}/{s.coreMax}</span>
      <b className="ml-auto text-xl flex items-center gap-1"><Coin />{s.coins}</b>
    </div>
  )
}
function Buy({ k, info, coins, sel, onClick, t }) {
  return (
    <button onClick={onClick} aria-pressed={sel} className="flex flex-col items-center gap-0.5 p-2 text-center leading-tight" style={{ ...card, background: sel ? '#fff0c2' : CREAM, borderColor: sel ? '#e8833a' : INK, opacity: coins < info.cost ? 0.45 : 1 }}>
      <Piece k={k} size={52} />
      <b className="text-base">{t(info.zh, info.en)} <span style={{ color: '#a8620f' }}><Coin size={13} />{info.cost}</span></b>
      <span className="text-xs">{t(...info.note)}</span>
    </button>
  )
}

function DefendPhone({ s, send, t, left }) {
  const [at, setAt] = useState([0, 1]), [buy, setBuy] = useState('pulse')
  const lane = Math.min(at[0], s.lanes - 1), slot = at[1]
  const here = s.towers.find((k) => k.lane === lane && k.slot === slot)
  const prep = s.phase === 'prep', ready = s.ready[s.pid]
  const act = (a, extra) => send({ a, lane, slot, ...extra })
  return (
    <div className="flex-1 flex flex-col gap-2 p-3 overflow-auto">
      <Head s={s} left={left} t={t} />
      <div className="flex flex-col gap-1.5 p-2 rounded-2xl shrink-0" style={{ border: `3px solid ${INK}`, ...LAWN, backgroundSize: '64px 64px' }}>
        {Array.from({ length: s.lanes }, (_, l) => { const label = laneName(l, s.lanes), low = s.lanes > 4; return (
          <div key={l} className="flex flex-col gap-1"><div className="flex items-center gap-2">
            <b className="w-12 text-sm text-white" style={{ textShadow: '0 1px 2px #000' }}>{t(...label)}</b>
            {[0, 1, 2].map((i) => {
              const tw = s.towers.find((k) => k.lane === l && k.slot === i), on = lane === l && slot === i
              return <button key={i} onClick={() => setAt([l, i])} aria-pressed={on} aria-label={`${t(...label)} ${i + 1}`} className={`relative flex-1 rounded-xl flex items-center justify-center ${low ? 'h-9' : 'h-14'}`} style={{ background: tw ? CREAM : 'rgba(105,72,34,.35)', border: on ? '3px solid #ffd94d' : tw ? `2px solid ${INK}` : '2px dashed rgba(255,255,255,.75)', boxShadow: on ? '0 0 10px 3px rgba(255,217,77,.8)' : 'none', opacity: tw?.off || tw?.broken ? 0.5 : 1 }}>{tw ? <><Piece k={tw.kind} size={low ? 30 : 44} /><span className="absolute right-1 bottom-0 text-xs font-black" style={{ color: INK }}>{tw.lvl}★</span></> : <span className="text-2xl text-white/85">＋</span>}</button>
            })}
            <span className="w-6 text-center">{s.warn.includes(l) ? '❗' : ''}</span>
          </div><div className="rounded-full" style={{ marginLeft: 52, marginRight: 28, height: low ? 8 : 14, borderTop: '2px solid #9a7642', borderBottom: '2px solid #9a7642', ...DIRT }} /></div>
        ) })}
        <div className="flex justify-between text-xs text-white px-12 font-bold" style={{ textShadow: '0 1px 2px #000' }}><span>← {t('敌人从这边来', 'enemy side')}</span><span>{t('灯心', 'core')} →</span></div>
      </div>
      {here
        ? <div className="p-2 flex flex-col gap-2 shrink-0" style={card}>
          <div className="flex items-center gap-2"><Piece k={here.kind} size={44} /><b>{t(TOWERS[here.kind].zh, TOWERS[here.kind].en)} {'★'.repeat(here.lvl)}</b></div>
          {prep && <div className="grid grid-cols-2 gap-2">
            <button className="btn bg-emerald-500" disabled={!here.up || s.coins < here.up} onClick={() => act('up')}>{here.up ? <>⬆ {t('升级', 'Upgrade')} <Coin size={14} />{here.up}</> : t('已满级', 'Max level')}</button>
            <button className="btn bg-rose-400" disabled={here.by !== s.pid} onClick={() => act('sell')}>{here.by === s.pid ? <>{t('拆掉', 'Sell')} +<Coin size={14} />{here.sell}</> : t('队友的塔', "Teammate's")}</button>
          </div>}
          {here.kind !== 'wall' && <div className="flex gap-1 text-sm font-black">{Object.entries(MODES).map(([m, label]) => <button key={m} onClick={() => act('mode', { mode: m })} aria-pressed={here.mode === m} className="flex-1 rounded-full py-1" style={{ border: `2px solid ${INK}`, background: here.mode === m ? '#ffd94d' : 'transparent' }}>{t('打', '')}{t(...label)}</button>)}</div>}
        </div>
        : prep && <>
          <div className="grid grid-cols-2 gap-2 shrink-0">{Object.entries(TOWERS).map(([k, info]) => <Buy key={k} k={k} info={info} coins={s.coins} sel={buy === k} onClick={() => setBuy(k)} t={t} />)}</div>
          <button className="btn bg-emerald-500 !py-3 shrink-0" disabled={s.coins < TOWERS[buy].cost} onClick={() => act('build', { kind: buy })}>{t(`${onLane(lane, s.lanes)}第 ${slot + 1} 格建${TOWERS[buy].zh}`, `Build ${TOWERS[buy].en} on ${laneName(lane, s.lanes)[1]}, slot ${slot + 1}`)}</button>
        </>}
      {prep && <button className="btn bg-sky-500 !py-3 mt-auto shrink-0" disabled={ready} onClick={() => send({ a: 'ready' })}>{ready ? t('已就绪，等其他人…', 'Ready, waiting…') : t('布好了 ✓', 'Ready ✓')}</button>}
      {s.phase === 'clash' && <div className="p-3 text-center font-black mt-auto shrink-0" style={card}>{t('开战中，看电视！点自己的塔可以换目标。', 'Watch the TV! Tap a tower to change what it aims at.')}</div>}
      {s.phase === 'pay' && <MyMoney book={s.book} t={t} />}
    </div>
  )
}

function AttackPhone({ s, send, t, left }) {
  const [lane, setLane] = useState(0)
  const at = Math.min(lane, s.lanes - 1)
  const prep = s.phase === 'prep', clash = s.phase === 'clash', ready = s.ready[s.pid]
  return (
    <div className="flex-1 flex flex-col gap-2 p-3 overflow-auto">
      <Head s={s} left={left} t={t} />
      <div className="flex flex-col gap-1.5">
        {Array.from({ length: s.lanes }, (_, l) => { const label = laneName(l, s.lanes), low = s.lanes > 4, queued = s.queue.filter((q) => q.lane === l); return (
          <button key={l} onClick={() => setLane(l)} aria-pressed={at === l} className="flex items-center gap-2 px-2 py-1.5 text-left" style={{ ...card, background: at === l ? '#ffe3dc' : CREAM, borderColor: at === l ? ATK : INK }}>
            <b className="w-12 shrink-0">{t(...label)}{s.warn.includes(l) ? '❗' : ''}</b>
            <span className={`flex-1 min-w-0 flex overflow-hidden ${low ? 'gap-3' : 'flex-col'}`}>
              <span className="flex items-center gap-0.5 min-h-7"><span className="text-xs opacity-60">{t('敌塔', 'Towers')}</span>{s.towers.filter((k) => k.lane === l).sort((a, b) => a.slot - b.slot).map((k) => <Piece key={k.slot} k={k.kind} size={28} />)}{!s.towers.some((k) => k.lane === l) && <b className="text-sm" style={{ color: DEF }}>{t('空的！', 'none!')}</b>}</span>
              {prep && <span className="flex items-center min-h-7"><span className="text-xs opacity-60">{t('我军', 'Queued')}</span>{queued.map((q, i) => <Piece key={i} k={q.kind} size={queued.length > 5 ? 20 : 28} />)}</span>}
              {clash && s.troops.includes(l) && <b className="text-sm self-center" style={{ color: ATK }}>{t('有兵在路上', 'troops moving')}</b>}
            </span>
          </button>
        ) })}
      </div>
      {prep && <>
        <div className="grid grid-cols-2 gap-2 shrink-0">{Object.entries(UNITS).map(([k, info]) => <Buy key={k} k={k} info={info} coins={s.coins} onClick={() => s.coins >= info.cost && send({ a: 'queue', lane: at, kind: k })} t={t} />)}</div>
        <div className="grid grid-cols-3 gap-2 mt-auto shrink-0">
          <button onClick={() => send({ a: 'undo' })} disabled={!s.queue.some((q) => q.pid === s.pid)} className="btn bg-white/20">↩ {t('撤销', 'Undo')}</button>
          <button onClick={() => send({ a: 'ready' })} disabled={ready} className="btn bg-rose-500 col-span-2 !py-3">{ready ? t('已就绪，等其他人…', 'Ready, waiting…') : t('出兵！', 'Send!')}</button>
        </div>
      </>}
      {clash && <>
        <div className="text-center text-sm font-black text-white">{s.charge ? t('选一条路，再下一次号令', 'Pick a lane, then give one command') : t('本回合号令已用完', 'Your command is used')}</div>
        <div className="grid grid-cols-2 gap-2 shrink-0">{Object.entries(NUDGES).map(([k, n]) => <button key={k} disabled={!s.charge || !s.troops.includes(at)} onClick={() => send({ a: 'nudge', lane: at, kind: k })} className="flex flex-col items-center p-3 disabled:opacity-40" style={card}><Piece k={k} size={64} /><b>{t(n.zh, n.en)}</b><span className="text-xs">{t(`用${onLane(at, s.lanes)}`, `On ${laneName(at, s.lanes)[1]}`)}</span></button>)}</div>
      </>}
      {s.phase === 'pay' && <MyMoney book={s.book} t={t} />}
    </div>
  )
}

export function Phone({ s, send }) {
  const { t } = useT()
  const left = useSecs(s.deadline)
  if (s.phase === 'pick') return (
    <div className="flex-1 flex flex-col justify-center gap-3 p-3">
      <div className="text-center cute text-3xl text-white">{t(`选一边 ⏱ ${left}`, `Pick a side ⏱ ${left}`)}</div>
      {['def', 'atk'].map((side) => {
        const mine = s.mySide === side, full = !mine && s.count[side] >= s.cap
        return (
          <button key={side} disabled={full} onClick={() => send({ a: 'side', side })} aria-pressed={mine} className="flex flex-col items-center gap-1 p-4 disabled:opacity-40" style={{ ...card, borderColor: SIDE[side][2], borderWidth: mine ? 6 : 3, background: mine ? '#fff0c2' : CREAM }}>
            <span className="cute text-3xl" style={{ color: SIDE[side][2] }}>{t(SIDE[side][0], SIDE[side][1])} {mine ? '✓' : ''}</span>
            <span className="flex gap-1">{(side === 'def' ? ['pulse', 'mortar', 'frost', 'wall'] : ['runner', 'bruiser', 'swarm', 'sapper']).map((k) => <Piece key={k} k={k} size={52} />)}</span>
            <span className="text-sm font-bold">{side === 'def' ? t('建塔守住灯心', 'Build towers to save the core') : t('派兵打灭灯心', 'Send troops to put the core out')} · {s.count[side]}/{s.cap}</span>
          </button>
        )
      })}
    </div>
  )
  if (s.phase === 'over') return (
    <div className="flex-1 flex flex-col gap-2 p-3 overflow-auto">
      <div className="p-4 text-center" style={{ ...card, borderColor: SIDE[s.winner][2], borderWidth: 5 }}>
        <div className="cute text-4xl" style={{ color: SIDE[s.winner][2] }}>{s.winner === s.mySide ? t('胜利！', 'You win!') : t('惜败', 'Defeat')}</div>
        <div className="font-black mt-2">{s.mySide === 'def' ? t(`你击杀 ${s.stats[s.pid].kills} 队 · 建塔 ${s.stats[s.pid].built} 座`, `${s.stats[s.pid].kills} takedowns · ${s.stats[s.pid].built} towers`) : t(`你打掉灯心 ${s.stats[s.pid].dmg} · 出兵 ${s.stats[s.pid].sent} 队`, `${s.stats[s.pid].dmg} core damage · ${s.stats[s.pid].sent} squads`)}</div>
      </div>
      <MyMoney book={s.book} t={t} />
    </div>
  )
  return s.mySide === 'def' ? <DefendPhone s={s} send={send} t={t} left={left} /> : <AttackPhone s={s} send={send} t={t} left={left} />
}
