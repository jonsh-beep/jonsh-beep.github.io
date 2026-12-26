import { useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { byIdOf, Spectator, R, RulesBox, secs } from '../ui'
import { INK, useModerator, Panel, Feed, PhoneHead, Note, Ranking } from '../sixui'
import { REGIONS, HEIGHT, widthOf } from './map'
import { Icon } from './art'
import { ART } from '../../components/art/Art'
import * as E from './engine'

export const id = 'smallworld', icon = '🌏', zh = '灵境争霸', en = 'Spirit Realms', min = 2, max = 5
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

const DOT = ['#e8564b', '#3f7fd6', '#3f9d5a', '#e8a22a', '#8b5cf6']
const LAND = { plain: '#f0dc9c', forest: '#a9c98a', hill: '#dcb88a', mountain: '#c4c1bd', marsh: '#a8cfc6' }
const GREY = '#b9b6ae'
const comboName = (c, t) => t(`${E.POWERS[c.power].zh}${E.RACES[c.race].zh}`, `${E.POWERS[c.power].en} ${E.RACES[c.race].en}`)

// the shared map: lit = { region: label } glows and can be tapped. `compact` drops the place names for small screens.
function Board({ u, t, lit = {}, sel = null, onTap, style, compact = false }) {
  const w = widthOf(u.open)
  return (
    <svg viewBox={`0 0 ${w} ${HEIGHT}`} className="no-outline" style={{ display: 'block', ...style }}>
      {REGIONS.filter((g) => u.open[g.id]).map((g) => {
        const l = u.land[g.id], seat = u.order.indexOf(l.owner), race = E.raceOf(u, l)
        const name = t(...E.TERRAINS[g.terrain])
        return (
          <g key={g.id}>
            <clipPath id={`sw-clip-${g.id}`}><polygon points={g.points} /></clipPath>
            <polygon points={g.points} fill={LAND[g.terrain]} />
            <image href={ART(`sprites/sw-t-${g.terrain}.webp`)} x={g.x - 70} y={g.y - 73} width="140" height="146" preserveAspectRatio="none" clipPath={`url(#sw-clip-${g.id})`} opacity={l.declined ? 0.6 : 1} />
            {l.owner && <polygon points={g.points} fill={l.declined ? GREY : DOT[seat]} opacity={l.declined ? 0.45 : 0.25} />}
            <polygon points={g.points} fill="none" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
            {l.owner && <polygon points={g.points} fill="none" stroke={l.declined ? '#8d8a82' : DOT[seat]} strokeWidth="9" strokeLinejoin="round" clipPath={`url(#sw-clip-${g.id})`} transform={`translate(${g.x} ${g.y}) scale(.94) translate(${-g.x} ${-g.y})`} />}
            {!compact && <>
              <rect x={g.x - 29} y={g.y - 56} width="58" height="24" rx="12" fill="#FAF3E3" opacity=".92" stroke={INK} strokeWidth="2" />
              <text x={g.x} y={g.y - 44} fontSize="17" fontWeight="900" textAnchor="middle" dominantBaseline="central" fill={INK}>{name}</text>
            </>}
            {race && <>
              <circle cx={g.x - 8} cy={g.y + 6} r={compact ? 38 : 32} fill={l.declined ? '#dedbd3' : '#FAF3E3'} stroke={DOT[seat]} strokeWidth="6" />
              <g opacity={l.declined ? 0.55 : 1}><Icon k={race} size={compact ? 46 : 39} x={g.x - 8} y={g.y + 6} /></g>
              <circle cx={g.x + 34} cy={g.y + 14} r="18" fill={l.declined ? '#8d8a82' : DOT[seat]} stroke="#fff" strokeWidth="3" />
              <text x={g.x + 34} y={g.y + 15} fontSize="24" fontWeight="900" textAnchor="middle" dominantBaseline="central" fill="#fff">{l.n}</text>
              {l.declined && <Icon k="decline" size={22} x={g.x + 34} y={g.y - 20} />}
              {l.burrow && <Icon k="burrow" size={24} x={g.x - 40} y={g.y + 36} />}
            </>}
          </g>
        )
      })}
      {u.last !== null && <polygon key={u.last} points={REGIONS[u.last].points} fill="none" stroke="#fff6c9" strokeWidth="5" strokeDasharray="12 8" />}
      {Object.entries(lit).map(([r, label]) => {
        const g = REGIONS[r], on = sel === g.id
        return (
          <g key={r} onClick={() => onTap(g.id)} style={{ cursor: 'pointer' }}>
            <polygon points={g.points} fill={on ? 'rgba(255,170,40,.45)' : 'transparent'} stroke="#f07a1a" strokeWidth={on ? 11 : 7} strokeLinejoin="round" />
            <rect x={g.x - 30} y={g.y + 36} width="60" height="28" rx="12" fill="#f07a1a" stroke={INK} strokeWidth="3" />
            <text x={g.x} y={g.y + 51} fontSize="22" fontWeight="900" textAnchor="middle" dominantBaseline="central" fill="#fff">{label}</text>
          </g>
        )
      })}
    </svg>
  )
}

const ComboHead = ({ c, t, extra, size }) => (
  <span className="flex items-center gap-1 font-black">
    <Icon k={c.power} size={size} /><Icon k={c.race} size={size} />
    <span className="flex-1 min-w-0 truncate">{comboName(c, t)}</span>
    <span className="whitespace-nowrap"><Icon k="token" />{E.RACES[c.race].n + E.POWERS[c.power].n}</span>
    {c.coins > 0 && <span className="whitespace-nowrap"><Icon k="coin" />+{c.coins}</span>}
    {extra}
  </span>
)
// what you hold right now (its starting size no longer matters)
const ActiveHead = ({ c, t }) => <span className="flex items-center gap-1 font-black"><Icon k={c.power} size={30} /><Icon k={c.race} size={30} />{comboName(c, t)}</span>

function ComboText({ c, t, small }) {
  return (
    <span className="block leading-tight font-bold" style={{ fontSize: small ? 11 : 12 }}>
      <span className="block">{t(E.RACES[c.race].ez, E.RACES[c.race].ee)}</span>
      <span className="block">{t(E.POWERS[c.power].ez, E.POWERS[c.power].ee)}</span>
    </span>
  )
}

export function Settings({ settings, set }) {
  const s = { ...E.defaults, ...settings }
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">游戏轮数 / Rounds</div>
      <div className="flex gap-2">{E.ROUND_CHOICES.map((n) => <button key={n} onClick={() => set({ rounds: n })} className={`flex-1 rounded-xl py-2 font-black ${s.rounds === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}</button>)}</div>
    </div>
  )
}

export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="组合 Combo">没有现役种族时，从明牌中挑一个「能力＋种族」。往后挑要在跳过的每张上放 1 金，归以后拿走它的人。 / With no active race, take a Power + Race combo. Skipping one costs 1 coin, left on it for whoever takes it.</R>
    <R k="征服 Conquer">首次从地图边缘进入，之后攻相邻地区。费用＝2＋守军数（高山再 +1）。 / Enter from the map edge, then attack neighbours. Cost = 2 + defenders (+1 on mountains).</R>
    <R k="骰子 Die">最后一攻若差 1-3 兵，可掷骰（0,0,0,1,2,3）补足（「狂战」种族除外）。 / On your last attack, if 1-3 short, roll a die (0,0,0,1,2,3) to make it up (not for the Berserk power).</R>
    <R k="部署 Deploy">被攻下的一方损失 1 兵，其余撤回重整。回合末把余兵放到自己地上。 / A beaten defender loses 1 token and regroups the rest. Place your spare tokens before ending.</R>
    <R k="衰落 Decline">本回合还没进攻、且这个种族收过一次金，就可以改为衰落：每地留 1 兵继续收金，下回合换新组合。最多保留 1 个衰落种族。 / Instead of attacking, once your race has collected income at least once, you may decline: 1 token per territory keeps earning and you pick anew next turn. Only one declined race stays.</R>
    <R k="胜利 Win">回合末每块领地 1 金，外加异能奖励；打满轮数后金币最多者胜。 / Each turn earns 1 coin per territory plus bonuses. Most coins after the last round wins.</R>
  </RulesBox>
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [sel, setSel] = useState(null)
  const [sure, setSure] = useState(null) // the turn on which "decline" was tapped once
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), s = u.p[me.pid], act = s.active
  const target = m.targets.find((x) => x.r === sel)
  const lit = !m.mine ? {} : u.phase === 'deploy' ? Object.fromEntries(m.places.map((r) => [r, '+1'])) : Object.fromEntries(m.targets.map((x) => [x.r, x.die ? `🎲${x.cost}` : x.cost]))
  const turnKey = `${u.round}-${u.turn}`, asking = sure === turnKey
  const attack = () => { send({ a: 'attack', r: sel }); setSel(null) }
  const tap = (r) => {
    if (u.phase === 'deploy') send({ a: 'place', r })
    else if (r === sel) attack()
    else setSel(r)
  }
  const status = !m.mine ? t(`${by[u.turn]?.name} 的回合`, `${by[u.turn]?.name}'s turn`)
    : u.phase === 'pick' ? t('挑一个组合', 'Pick a combo')
      : u.phase === 'deploy' ? t(`点地区放兵（剩 ${s.hand}）`, `Tap to place troops (${s.hand} left)`)
        : m.targets.length ? t('点亮框地区进攻', 'Tap a lit territory') : t('打不动了，结束征服', 'No attack left, finish')
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <PhoneHead left={<><Icon k="coin" /> {s.coins} · <Icon k="token" /> {s.hand}</>} right={t(`第 ${u.round}/${u.rounds} 轮`, `Round ${u.round}/${u.rounds}`)} deadline={u.deadline} />
      {u.phase === 'over' ? <Note hot>{t(`🏆 ${by[u.winner]?.name} 获胜！`, `🏆 ${by[u.winner]?.name} wins!`)}</Note> : <Note hot={m.mine}>{status}</Note>}
      {u.phase === 'over' && <div className="rounded-2xl bg-white/10 p-2"><Ranking order={u.order} scores={u.scores} by={by} unit=" 🪙" /></div>}
      {m.mine && u.phase === 'pick' && <div className="flex flex-col gap-2">
        {u.row.map((c, i) => (
          <button key={`${c.race}-${c.power}`} disabled={i > s.coins} onClick={() => send({ a: 'pick', i })} className="rounded-2xl bg-white/15 p-2 text-left disabled:opacity-40">
            <ComboHead c={c} t={t} size={34} extra={<span className="text-xs whitespace-nowrap">{i ? t(`付${i}金`, `pay ${i}`) : t('免费', 'free')}</span>} />
            <ComboText c={c} t={t} />
          </button>
        ))}
      </div>}
      <div className="rounded-2xl bg-white/10 p-0.5 -mx-2"><Board u={u} t={t} lit={lit} sel={sel} onTap={tap} compact style={{ width: '100%' }} /></div>
      {m.mine && u.phase === 'conquer' && <div className="flex flex-col gap-2">
        {target && <button onClick={attack} className="btn bg-amber-400">{t(`进攻${E.TERRAINS[REGIONS[sel].terrain][0]}`, `Attack the ${E.TERRAINS[REGIONS[sel].terrain][1]}`)} · <Icon k="token" />{target.cost}{target.die && <> · <Icon k="die" />{t(`需掷 ${target.cost - s.hand}+`, `need ${target.cost - s.hand}+`)}</>}</button>}
        {act?.power === 'berserk' && <div className="text-center font-black"><Icon k="die" /> {t(`本次进攻减 ${u.die}`, `This attack is ${u.die} cheaper`)}</div>}
        <div className="flex gap-2">
          <button onClick={() => { send({ a: 'done' }); setSel(null) }} className="btn bg-emerald-500 flex-1">{t('结束征服', 'Finish')}</button>
          {m.canDecline && <button onClick={() => (asking ? send({ a: 'decline' }) : setSure(turnKey))} className={`btn flex-1 ${asking ? 'bg-rose-500' : 'bg-white/20'}`}><Icon k="decline" /> {asking ? t('确认衰落？', 'Sure?') : t('衰落', 'Decline')}</button>}
        </div>
      </div>}
      {m.mine && u.phase === 'deploy' && <button onClick={() => send({ a: 'end' })} className="btn bg-emerald-500">{t('自动部署并结束回合', 'Auto-place and end turn')}</button>}
      {u.roll && u.roll.pid === me.pid && <div className="text-center font-black"><Icon k="die" /> {u.roll.v} · {u.roll.ok ? t('进攻成功', 'Success') : t('进攻失败', 'Failed')}</div>}
      {act && <div className="rounded-2xl bg-white/10 p-2">
        <ActiveHead c={act} t={t} />
        <ComboText c={act} t={t} />
      </div>}
      {s.declined && <div className="text-xs font-bold text-center"><Icon k="decline" /><Icon k={s.declined.race} /> {t(`衰落中：${E.RACES[s.declined.race].zh}`, `In decline: ${E.RACES[s.declined.race].en}`)}</div>}
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players)
  useModerator(u.events, name)
  const over = u.phase === 'over'
  const phase = { pick: t('挑选组合', 'picking a combo'), conquer: t('征服中', 'conquering'), deploy: t('部署中', 'deploying') }[u.phase]
  return (
    <>
      <div className="absolute flex flex-col" style={{ left: 12, width: 240, top: 64, gap: 6 }}>
        {u.order.map((p, i) => {
          const s = u.p[p], turn = u.turn === p && !over
          return (
            <div key={p} className="tvpanel flex items-center gap-2 px-2" style={{ height: 107, borderRadius: 18, boxShadow: turn ? '0 0 0 5px #f6a81f' : undefined }}>
              <span className="flex flex-col items-center" style={{ width: 52 }}><Avatar a={by[p]?.avatar} size={48} /><span className="rounded-full" style={{ width: 34, height: 10, background: DOT[i] }} /></span>
              <span className="min-w-0 flex-1 font-black leading-5">
                <span className="block truncate">{name(p)}</span>
                <span className="block text-lg leading-6"><Icon k="coin" />{s.coins}{s.gain > 0 && <span className="text-sm"> (+{s.gain})</span>}{s.hand > 0 && <span className="text-sm"> · <Icon k="token" />{s.hand}</span>}</span>
                <span className="block truncate text-sm leading-7">{s.active ? <><Icon k={s.active.power} size={24} /><Icon k={s.active.race} size={24} /> {comboName(s.active, t)}</> : t('待选种族', 'No race yet')}</span>
                {s.declined && <span className="block truncate text-xs opacity-70"><Icon k="decline" size={18} /><Icon k={s.declined.race} size={18} /> {t(E.RACES[s.declined.race].zh, E.RACES[s.declined.race].en)}</span>}
              </span>
            </div>
          )
        })}
      </div>
      <div className="tvpanel absolute" style={{ left: 260, top: 62, width: 755, height: 564, padding: 4 }}>
        <Board u={u} t={t} style={{ width: '100%', height: '100%' }} />
      </div>
      <Panel id="smallworld" icon="🌏" title={t('灵境争霸', 'Spirit Realms')}>
        {over ? <>
          <div className="text-base font-black mb-1">{t(`🏆 ${name(u.winner)} 获胜！`, `🏆 ${name(u.winner)} wins!`)}</div>
          <Ranking order={u.order} scores={u.scores} by={by} unit=" 🪙" />
        </> : <>
          <div className="text-sm font-black leading-5">{t(`第 ${u.round}/${u.rounds} 轮`, `Round ${u.round}/${u.rounds}`)} ⏱ {secs(u.deadline)}<br />{name(u.turn)} · {phase}</div>
          {u.roll && <div className="text-sm font-black"><Icon k="die" /> {u.roll.v} · {u.roll.ok ? t('进攻成功', 'Success') : t('进攻失败', 'Failed')}</div>}
          {!u.roll && u.p[u.turn].active?.power === 'berserk' && <div className="text-sm font-black"><Icon k="die" /> {t(`狂战减费 ${u.die}`, `Berserk discount ${u.die}`)}</div>}
          <div className="flex flex-col gap-1 mt-1">
            {u.row.map((c) => (
              <div key={`${c.race}-${c.power}`} className="rounded-lg px-1.5 py-0.5 text-sm" style={{ border: '2px solid rgba(122,84,56,.45)' }}>
                <ComboHead c={c} t={t} size={26} />
                <ComboText c={c} t={t} small />
              </div>
            ))}
          </div>
        </>}
        <Feed events={u.events} name={name} t={t} n={3} />
      </Panel>
    </>
  )
}
