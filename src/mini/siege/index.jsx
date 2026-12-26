import { byIdOf, Spectator, R, RulesBox } from '../ui'
import { useModerator } from '../sixui'
import { useT } from '../../i18n'
import * as E from './engine'
import { TV as Field, Phone as Pad } from './view'

export const id = 'siege', icon = '🏰', zh = '灯城攻防', en = 'Lane Siege', min = 2, max = 10
export { defaults, resume } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

export function Settings({ settings, set }) {
  const now = settings.rounds || 6
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">局长 / Length</div>
      <div className="flex gap-2">{[[4, '短局', 'Short'], [6, '标准', 'Standard'], [8, '长局', 'Long']].map(([k, a, b]) => <button key={k} onClick={() => set({ rounds: k })} aria-pressed={now === k} className={`flex-1 rounded-xl py-2 font-black leading-tight ${now === k ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{a} {b}<br /><span className="text-xs opacity-80">{k} 回合</span></button>)}</div>
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players)
  useModerator(u.events, name)
  return <Field u={u} by={by} t={t} name={name} />
}

export function Phone({ me, send }) {
  const { t } = useT()
  if (!me.mg) return <Spectator t={t} />
  return <Pad s={{ ...me.mg, pid: me.pid }} send={send} />
}

export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="目标 Goal">守方保住灯心到最后一回合；攻方把灯心打到 0。 / Defence keeps the lantern core lit through the last round; attack drains it to 0.</R>
    <R k="分队 Teams">开局在手机上选守城或攻城，两边人数平均。每人一条路（最少 3 路，最多 10 路）。 / Pick a side on your phone; teams stay even. One lane per player (3 to 10).</R>
    <R k="回合 Round">布阵（守方建塔、攻方排兵）→ 开战（自动打）→ 结算。 / Prepare (build and queue) → Clash (runs by itself) → Payout.</R>
    <R k="灯币 Coins">每人自己的钱包。每回合有收入；守方击杀有赏金，攻方打到灯心和让塔停火有奖励；落后的一方有补贴。 / Your own purse: round income, bounties for defenders, rewards for core damage and silenced towers, a catch-up bonus for the trailing side.</R>
    <R k="塔 Towers">脉冲塔快打单个；臼炮炸一片；寒冰柱减速；拒马挡路。可升到 3 级，拆自己的塔退 70%，可选打最前、最壮或最近。 / Pulse: fast single shots. Mortar: splash. Frost: slows. Barricade: blocks. Up to level 3; sell your own for 70%; aim first, strongest or closest.</R>
    <R k="兵 Troops">疾狐快而脆；铁牛厚甲；小鬼群让单体塔打不过来（怕臼炮）；雷貉让塔停火。每路每回合最多 8 队。 / Runner: fast, fragile. Bruiser: armoured. Swarm: wastes single shots, fears mortars. Saboteur: silences towers. 8 squads per lane per round.</R>
    <R k="号令 Command">开战时每个攻方玩家可下 1 次号令：急行军（加速）或护盾。 / During the clash each attacker gives one command: Rally (speed) or Shield.</R>
    <R k="预警 Warning">布阵时，电视会用 ❗ 标出兵力最多的那一路。 / While preparing, the TV marks the lane with the biggest push with ❗.</R>
  </RulesBox>
}
