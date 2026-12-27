import { byIdOf, Spectator, R, RulesBox } from '../ui'
import { useModerator } from '../sixui'
import * as E from './engine'
import { TV as Screen, Phone as Pad } from './view'
import { useT } from '../../i18n'

export const id = 'siege', icon = '🏰', zh = '灯城攻防', en = 'Lane Siege', min = 2, max = 10
export { defaults, resume } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

export function Settings({ settings, set }) {
  const { t } = useT()
  const choice = (title, key, list, now, label) => (
    <div className="flex flex-col gap-1">
      <div className="font-bold">{title}</div>
      <div className="flex gap-2">{list.map((k) => <button key={k} onClick={() => set({ [key]: k })} aria-pressed={now === k} className={`flex-1 rounded-xl py-2 font-black ${now === k ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{label(k)}</button>)}</div>
    </div>
  )
  return (
    <div className="flex flex-col gap-2">
      {choice('最多回合 / Rounds', 'rounds', E.ROUND_CHOICES, settings.rounds || E.defaults.rounds, (k) => t(`${k} 回合`, `${k} rounds`))}
      {choice('布阵时间 / Prepare time', 'prep', E.PREP_CHOICES, settings.prep || E.defaults.prep, (k) => t(`${k} 秒`, `${k} s`))}
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players)
  useModerator(u.events, name)
  return <Screen u={u} by={by} t={t} name={name} />
}

export function Phone({ me, send }) {
  const { t } = useT()
  if (!me.mg) return <Spectator t={t} />
  return <Pad s={{ ...me.mg, pid: me.pid }} send={send} />
}

export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="目标 Goal">红队对蓝队。打灭对方的灯心；回合打完就比谁的灯心剩得多。 / Red against blue. Put out the other lantern; after the last round the brighter one wins.</R>
    <R k="分队 Teams">开局在手机上选红队或蓝队，两边人数平均。每人一条路（最少 3 路，最多 10 路）。 / Pick red or blue; teams stay even. One lane per player (3 to 10).</R>
    <R k="回合 Round">布阵 → 开战（自动打）。全部人点「准备完成」就马上开战。 / Prepare, then the clash runs by itself. It starts as soon as everyone taps Done.</R>
    <R k="建造 Build">每条路你方有 3 个格子，可以建在任何一路：防御塔、兵营、光环或聚宝箱。可升到 3 级；自己建的可拆，退 70%。 / Your team has 3 spots on every lane: towers, camps, auras or a treasury. Up to level 3; sell your own for 70%.</R>
    <R k="出兵 Send">任何一路都能派兵去打对方。每队每路每回合最多 10 队。两队的兵在路上相遇会打起来。 / Send troops down any lane, 10 squads per team per lane. Troops that meet fight each other.</R>
    <R k="兵营 Camps">每回合自动免费出兵，几级出几队。 / Camps send free troops every round, one squad per level.</R>
    <R k="光环 Auras">战鼓旗：这一路我军伤害 +25%/级、更快。护灵阵：这一路我方塔伤害 +25%/级，其他建筑受到的伤害也减少（最多一半）。聚宝箱：每回合 +30/级。 / War banner: your troops on the lane +25% damage a level, and faster. Ward: your towers there hit harder, and your other buildings there take less damage (at most half). Treasury: +30 coins a round a level.</R>
    <R k="升级兵 Troops">每人自己升级兵种（整局有效）：2 级 +35%，3 级 +75% 血量和伤害。 / Upgrade your own troop types for the match: level 2 +35%, level 3 +75% health and damage.</R>
    <R k="灯币 Coins">每回合有收入；击杀敌兵有赏金；拆掉敌方建筑拿它花费的 40%；打到敌灯每点 2 币；落后有补贴。 / Round income; bounties for takedowns; 40% of the price of any building your troops raze; 2 coins per core damage; a catch-up bonus.</R>
    <R k="号令 Command">开战时每人 1 次号令：急行军（加速）或护盾。 / One command each per clash: Rally (speed) or Shield.</R>
    <R k="预警 Warning">布阵时电视用 ❗ 标出每队集结最多的路。没被打掉的建筑下回合修好。 / The TV marks each team's biggest push with ❗. Buildings that survive are repaired next round.</R>
  </RulesBox>
}
