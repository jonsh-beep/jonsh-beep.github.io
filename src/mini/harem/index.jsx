import { useEffect, useState } from 'react'
import { useT } from '../../i18n'
import { Avatar } from '../../components/art/Avatars'
import { Sprite } from '../../components/art/Art'
import * as E from './engine'
import { secs, byIdOf, Spectator, RulesBox, R, ActionDock, Hold } from '../ui'

export const id = 'harem', icon = '👑', zh = '后宫升级', en = 'Harem Ascension', min = 3, max = 8
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

const PHASE = { pick: ['布差', 'Errands'], plan: ['筹谋', 'Scheming'], reveal: ['翻牌', 'Reveal'], over: ['终局', 'The end'] }
const PARTY = { peony: ['🌸', '牡丹党', 'House Peony'], crab: ['🌺', '海棠党', 'House Crabapple'] }
export const DO = { work: ['🧵', '尽力办差', 'Work hard'], boast: ['✨', '借势邀功', 'Take credit'] }
// the second action of a day: icon, name, what it does
export const MOVE = {
  shoot: ['🏹', '使绊子', 'Sabotage', `花 1 支冷箭，那项 −1。害它办砸，第二天你功绩 +${E.TRICK.hit}`, `Costs an arrow: that errand −1. Sink it and you gain ${E.TRICK.hit} merit next day`],
  help: ['🤝', '帮一把', 'Lend a hand', `别人那项 +1。办成了你功绩 +${E.TRICK.help}`, `Another errand +1. If it passes you gain ${E.TRICK.help}`],
  dress: ['💄', '打扮', 'Dress up', `翻牌子多 ${E.FAVOR.dress} 支签`, `+${E.FAVOR.dress} lots in the draw`],
  guard: ['🛡️', '护身', 'Shield', '这次办砸只扣一半', 'A failure costs half'],
  buff: ['💪', '加成', 'Boost', '我这项多 1 点（不能连着两天用）', '+1 point on your errand (not two days running)'],
  sister: ['🎀', '结金兰', 'Sworn sister', '邀一个人，以后同组办砸最多扣 2', 'Invite one: together you lose 2 at most'],
  party: ['🕯️', '拉暗党', 'Recruit', '邀人入党，同组办砸只扣一半', 'Invite to your faction: together you lose half'],
  spy: ['👂', '打探', 'Spy', '翻牌后看到 TA 做了什么', 'Learn what she did, after the reveal'],
  bet: ['🎭', '押注', 'Wager', `押别人的差事成败，押中得 ${E.TRICK.bet} 两`, `Bet on another errand: ${E.TRICK.bet} silver if right`],
  arrow: ['🎯', '买冷箭', 'Buy arrow', '多 1 支冷箭', 'One more arrow'],
}
const DIAGNOSIS = { joy: ['喜脉', 'With child'], gut: ['积食', 'Indigestion'] }

const nameOf = (by, p) => by[p]?.name || '?'
const rankName = (r, t) => t(E.RANKS[r].zh, E.RANKS[r].en)
const standings = (u) => [...u.order].sort((a, b) => u.merit[b] - u.merit[a] || u.rank[b] - u.rank[a])
const cardName = (c, t) => t(E.CARDS[c].zh, E.CARDS[c].en)
const moveName = (k, t) => `${MOVE[k][0]} ${t(MOVE[k][1], MOVE[k][2])}`
const chip = (on) => `rounded-xl px-2 py-1 font-black text-sm border-2 ${on ? 'bg-amber-400 border-[#24292e]' : 'border-[#24292e]/30'}`
const panel = 'rounded-2xl bg-white/10 p-2 text-sm'

export function eventText(u, by, t) {
  if (!u.event) return ''
  const e = E.EVENTS[u.event], d = u.eventData || {}
  let extra = ''
  if (u.event === 'letter' && d.p) extra = t(`（${nameOf(by, d.p)}）`, ` (${nameOf(by, d.p)})`)
  if (u.event === 'soup') extra = `（${nameOf(by, d.a)} ⇄ ${nameOf(by, d.b)}）`
  if (u.event === 'drunk') extra = d.names?.length ? `（${d.names.map((p) => nameOf(by, p)).join(t('、', ', '))}）` : t('：昨夜无事', ': a quiet night')
  if (u.event === 'doctor' && d.answer) extra = t(`：是${DIAGNOSIS[d.answer][0]}！`, `: ${DIAGNOSIS[d.answer][1]}!`)
  return `${e.icon} ${t(e.zh, e.en)}${extra} · ${t(e.tz, e.te)}`
}
const bossText = (u, by, t) => (u.bossPick ? (u.bossPick.kind === 'reward' ? t(`💰 内务府：赏 ${nameOf(by, u.bossPick.p)}（日例加倍）`, `💰 ${nameOf(by, u.bossPick.p)}’s stipend is doubled`) : t(`✂️ 内务府：扣 ${nameOf(by, u.bossPick.p)}（没有日例）`, `✂️ ${nameOf(by, u.bossPick.p)}’s stipend is stopped`)) : '')

export function Settings({ settings, set }) {
  const s = { ...E.defaults, ...settings }
  const Btn = ({ on, onClick, children }) => <button onClick={onClick} className={`flex-1 rounded-xl py-2 px-1 font-black text-sm ${on ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{children}</button>
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">版本 / Edition</div>
      <div className="flex gap-2"><Btn on={s.edition === 'simple'} onClick={() => set({ edition: 'simple' })}>精简版<br />Simple<br /><span className="text-xs">轻松热闹</span></Btn><Btn on={s.edition === 'advanced'} onClick={() => set({ edition: 'advanced' })}>高级版<br />Advanced<br /><span className="text-xs">更多小动作</span></Btn></div>
      <div className="font-bold mt-1">模式 / Mode</div>
      <div className="flex gap-2"><Btn on={s.mode === 'pure'} onClick={() => set({ mode: 'pure' })}>纯晋升<br />Every woman for herself</Btn><Btn on={s.mode === 'faction'} onClick={() => set({ mode: 'faction' })}>阵营（4 人起）<br />Two secret houses</Btn></div>
    </div>
  )
}

export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="目标 Goal">最先封后的人赢（阵营模式：TA 那一党全赢）。 / First to be crowned Empress wins (in faction mode, her whole house).</R>
    <R k="每天 Round">{`选一项宫务，再暗做两件事：办差（尽力出摸到的点数，或邀功只出 1 点）＋一个小动作（使绊子、帮一把、打扮、护身等）。 / Pick an errand, then do two things in secret: your errand (give your draw, or take credit and give 1) and one small move (sabotage, help, dress up, shield and more).`}</R>
    <R k="成败 Result">{`办成涨功绩，办砸扣功绩，可能降级。一个人办差办成只 +${E.TRICK.solo}。绊子害别人办砸，第二天暗功到账。 / Pass raises merit, fail costs it and can demote you. Alone on an errand, a pass earns only ${E.TRICK.solo}. Sink an errand by sabotage and you are paid a day later.`}</R>
    <R k="翻牌子 Favour">{`每天皇上抽一人，功绩 +${E.FAVOR.merit}。打扮过的机会大，昨天被抽过的人今天不抽。 / Each day the Emperor picks one: +${E.FAVOR.merit} merit. Dressing up helps; yesterday’s favourite sits out.`}</R>
    <R k="封后 Crown">升到皇贵妃且功绩够，就「候封」；第二天你的宫务办成即封后。 / An Imperial Consort with enough merit is “waiting”: if her next errand passes, she is crowned.</R>
  </RulesBox>
}

const Truth = ({ u, by, t, tv }) => (
  <div className={`rounded-2xl bg-white/15 ${tv ? 'p-3 text-base' : 'p-2 text-sm'}`}>
    {u.party && Object.keys(PARTY).map((k) => <div key={k} className="font-black">{PARTY[k][0]} {t(PARTY[k][1], PARTY[k][2])}：{u.order.filter((p) => u.party[p] === k).map((p) => nameOf(by, p)).join(t('、', ', '))}</div>)}
    {tv && <div className="font-black">🏹 {t('谁使过绊子', 'Who sabotaged')}</div>}
    {tv && <div className="grid grid-cols-3 gap-x-3">
      {(u.truth || []).map((r) => {
        const archers = Object.entries(r.acts).filter(([, a]) => a.trick?.t === 'shoot').map(([p]) => nameOf(by, p))
        return <div key={r.round}>{t(`第 ${r.round} 天`, `Day ${r.round}`)}：{archers.join(t('、', ', ')) || t('无', 'none')}</div>
      })}
    </div>}
  </div>
)

const winText = (u, by, t) => (u.mode === 'faction' && u.party?.[u.winner]
  ? t(`${nameOf(by, u.winner)} 封后！${PARTY[u.party[u.winner]][1]}胜`, `${nameOf(by, u.winner)} is crowned! ${PARTY[u.party[u.winner]][2]} wins`)
  : t(`${nameOf(by, u.winner)} 封后！`, `${nameOf(by, u.winner)} is crowned Empress!`))

// ---------- one plain sentence per step: what to do now, and what it leads to ----------
export function phoneTip(u, m, pid, t) {
  if (u.phase === 'pick') {
    if (u.boss === pid && !u.bossPick) return [t('👉 先扣或赏一个人的日例', '👉 Stop or double someone’s stipend'), t('点下面的名字，再选差事', 'Tap a name below, then pick an errand')]
    if (u.event === 'doctor' && !m.guess) return [t('👉 先猜太医的诊断', '👉 Guess the diagnosis first'), t(`猜中得 ${E.GUESS_PAY} 两，再选差事`, `A right guess pays ${E.GUESS_PAY}, then pick an errand`)]
    if (m.seat == null) return [t('👉 点一件差事', '👉 Tap an errand'), u.round === 1 ? t('目标：第一个当上皇后。和别人同组功绩多，一个人办差只 +' + E.TRICK.solo, `Goal: be crowned first. Company pays; alone earns only ${E.TRICK.solo}`) : t(`和别人同组功绩多；一个人办差办成只 +${E.TRICK.solo}`, `Company pays; alone, a pass earns only ${E.TRICK.solo}`)]
    return [t('✔ 选好了，等其他人', '✔ Chosen. Waiting for the others'), t('想换差事还可以点', 'You can still switch')]
  }
  if (u.phase === 'plan') {
    const task = u.tasks[m.seat]
    if (!task) return null
    if (m.act) return [t('✔ 已呈奏，等翻牌', '✔ Sent. Wait for the reveal'), t(`这差事的点数加起来够 ${task.need} 点就办成`, `The errand passes at ${task.need} points`)]
    if (task.team.length < 2) {
      if (m.draw >= task.need) return [t('👉 选小动作，再长按呈奏', '👉 Pick a move, then hold to send'), t('只有你一个人：别人可以射你这项', 'You are alone: others can sabotage you')]
      return [t('点数不够，这次会办砸', 'Your draw is too low to pass'), u.advanced ? t('可买💪加成或🛡️护身，再长按呈奏', 'Boost or shield, then hold to send') : t('可买🛡️护身少扣一半，再长按呈奏', 'Shield to lose half, then hold to send')]
    }
    return [t('👉 两步：办差 + 小动作', '👉 Two steps: errand + move'), t(`全组够 ${task.need} 点就办成。选好后长按最下面呈奏`, `The errand passes at ${task.need}. Then hold to send`)]
  }
  return null
}
export function tvTip(u, by, t) {
  if (u.phase === 'pick') {
    if (u.round === 1) return t('📱 手机上选一件差事。第一个当上皇后的人赢！', '📱 Pick an errand on your phone. First to be Empress wins!')
    if (u.boss && !u.bossPick) return t(`📱 选差事；${nameOf(by, u.boss)} 先决定扣或赏谁的日例`, `📱 Pick errands; ${nameOf(by, u.boss)} stops or doubles a stipend`)
    return t('📱 手机上选一件差事，下一步办差 + 一个小动作', '📱 Pick an errand; next, work it and make one move')
  }
  if (u.phase === 'plan') return t('🤫 手机上暗做两件事：办差 + 一个小动作', '🤫 In secret: your errand and one move')
  if (u.phase === 'reveal') return t('👀 办成涨功绩，办砸扣功绩。功绩够就升一级', '👀 Pass gains merit, fail loses it. Enough merit rises a rank')
  return ''
}

// Always on screen, side by side and small: the merit she has and the merit the next rank asks for.
const secretive = (m) => !!m.party || m.friends.length > 0 || m.owed > 0
function Progress({ u, m, pid, t }) {
  const rank = u.rank[pid]
  const purse = <div className="shrink-0 rounded-lg border-2 border-[#24292e]/30 px-2 leading-tight">
    <div className="text-sm font-black whitespace-nowrap">💰 {t('银两', 'Silver')} <span className="text-lg">{m.silver}</span></div>
    <div className="text-[11px] font-bold opacity-70">🏹 {t(`冷箭 ${m.arrows} 支`, `${m.arrows} arrows`)}</div>
  </div>
  if (rank === E.EMPRESS) return <div className="flex gap-1 items-center justify-center"><div className="cute text-lg flex-1">👑 {t('皇后', 'Empress')}</div>{purse}</div>
  const changed = u.phase === 'reveal' && m.was != null && m.was !== m.merit
  const next = rankName(rank + 1, t), left = Math.max(0, m.next - m.merit)
  const tile = 'flex-1 min-w-0 rounded-lg border-2 border-[#24292e]/30 px-1 leading-tight'
  return <div className="flex gap-1 items-stretch">
    <div className={tile}>
      <div className="text-sm font-black">{t('功绩', 'Merit')} {changed && <span className="opacity-60">{m.was}→</span>}<span className="text-lg">{m.merit}</span></div>
      <div className="text-[11px] font-bold opacity-70">{m.hold > 0 ? t(`低于 ${m.hold} 降级`, `below ${m.hold} you fall`) : t('起点', 'starting rank')}</div>
    </div>
    <div className={tile}>
      <div className="text-sm font-black">{rank === E.TOP ? t('候封要', 'To stand') : t(`升${next}要`, `${next} needs`)} <span className="text-lg">{m.next}</span></div>
      <div className="text-[11px] font-bold opacity-70">{u.waiting[pid] ? t('候封中：下件办成就封后', 'Waiting: pass your next errand') : left ? t(`还差 ${left}`, `${left} to go`) : t('够了！明天不扣分就升', 'Enough: lose nothing to rise')}</div>
    </div>
    {purse}
    {secretive(m) && <span className="self-center text-base" aria-hidden>🙈</span>}
  </div>
}

// ---------- phone ----------
function Pick({ u, m, me, by, send, t }) {
  const [kind, setKind] = useState('dock')
  const boss = u.boss === me.pid
  return <>
    {boss && !u.bossPick && <>
      <div className="font-black">💼 {t('你位份最高，掌内务府：', 'You hold the treasury:')}</div>
      <div className="grid grid-cols-2 gap-1">
        <button onClick={() => setKind('dock')} className={chip(kind === 'dock')}>✂️ {t('扣日例', 'Stop a stipend')}</button>
        <button onClick={() => setKind('reward')} className={chip(kind === 'reward')}>💰 {t('赏（加倍）', 'Double one')}</button>
      </div>
      <div className="grid grid-cols-3 gap-1">{u.order.filter((p) => p !== me.pid).map((p) => <button key={p} disabled={p === u.lastTarget} onClick={() => send({ a: 'boss', p, kind })} className={`${chip(false)} ${p === u.lastTarget ? 'opacity-30' : ''}`}>{nameOf(by, p)}</button>)}</div>
    </>}
    {u.event === 'doctor' && !m.guess && <>
      <div className="font-black">🩺 {t('太医诊脉，你猜？', 'What will the physician find?')}</div>
      <div className="grid grid-cols-2 gap-1">{Object.entries(DIAGNOSIS).map(([g, [z, e]]) => <button key={g} onClick={() => send({ a: 'guess', g })} className={chip(false)}>{t(z, e)}</button>)}</div>
    </>}
    <div className="font-black">{t('选一项宫务', 'Choose an errand')}</div>
    <div className="grid gap-1">{u.tasks.map((x, k) => {
      const full = x.team.length >= u.slots && m.seat !== k
      return <button key={x.card} disabled={full} onClick={() => send({ a: 'seat', k })} className={`${chip(m.seat === k)} text-left ${full ? 'opacity-30' : ''}`}>
        {E.CARDS[x.card].icon} {cardName(x.card, t)}{u.advanced ? ` · ${t(E.TIERS[x.tier].zh, E.TIERS[x.tier].en)}` : ''} <span className="opacity-60">{x.team.length}/{u.slots}</span>
        {x.team.length > 0 && <span className="ml-1 text-xs">{x.team.map((p) => nameOf(by, p)).join(t('、', ', '))}</span>}
      </button>
    })}</div>
  </>
}

// Lots in the Emperor's draw: one, one more if her errand passes, more if dressed up. What the others
// bought is secret, so the percentage assumes they did not dress and their errands pass.
function Odds({ u, pid, dress, t }) {
  if (u.hot === pid) return <div className="text-center text-xs font-black leading-tight">🏵 {t('你昨天刚得宠，今天不进抽签', 'Favoured last day: not in today’s draw')}</div>
  const lots = 2 + (dress ? E.FAVOR.dress : 0)
  const percent = Math.round((lots / (lots + 2 * (u.order.length - 1 - (u.hot ? 1 : 0)))) * 100)
  return <div className="text-center text-xs font-black leading-tight">🏵 {t(`翻牌子机会约 ${percent}%：办成有 ${lots} 支签`, `Favour about ${percent}%: ${lots} lots if you pass`)}{!dress && <span className="opacity-70">{t(`（打扮再 +${E.FAVOR.dress} 支）`, ` (+${E.FAVOR.dress} if you dress up)`)}</span>}</div>
}

// which moves are open to her now, and why one is greyed out
function movesFor(u, m, pid) {
  const noble = u.rank[pid] >= E.PIN
  const busy = u.tasks.some((x) => x.team.length), elsewhere = u.tasks.some((x, k) => k !== m.seat && x.team.length)
  const list = [
    ['shoot', busy && m.arrows > 0], ['help', elsewhere], ['dress', u.hot !== pid && m.silver >= E.PRICE.dress], ['guard', m.silver >= E.PRICE.guard],
    ...(u.advanced ? [['buff', m.silver >= E.PRICE.buff && !m.cooling]] : []),
    ...(noble && !u.advanced && !m.sworn && !m.friends.length ? [['sister', true]] : []),
    ...(noble && u.advanced ? [['party', m.friends.length < 2], ['spy', m.silver >= E.PRICE.spy], ['bet', elsewhere], ['arrow', m.arrows < E.MAX_ARROWS && m.silver >= E.PRICE.arrow]] : []),
  ]
  return list.map(([k, open]) => ({ k, open }))
}
const TARGET = { shoot: 'errand', help: 'errand', bet: 'errand', spy: 'woman', party: 'woman', sister: 'woman' }
const moveDetail = (x, u, by, t) => (x.k != null ? `（${cardName(u.tasks[x.k].card, t)}${x.t === 'bet' ? t(x.win ? ' 押成' : ' 押败', x.win ? ' to pass' : ' to fail') : ''}）` : x.p != null ? `（${nameOf(by, x.p)}）` : '')

function Plan({ u, m, me, by, send, t }) {
  const [how, setHow] = useState('work')
  const [move, setMove] = useState(null)
  const task = u.tasks[m.seat]
  if (m.act) return <>
    <div className="font-black text-center">✔ {t('已呈奏', 'Sent')}：{DO[m.act.do][0]} {t(DO[m.act.do][1], DO[m.act.do][2])}{m.act.trick && ` ＋ ${moveName(m.act.trick.t, t)}${moveDetail(m.act.trick, u, by, t)}`}</div>
    <Odds u={u} pid={me.pid} dress={m.act.trick?.t === 'dress'} t={t} />
  </>
  const solo = task.team.length < 2
  const moves = movesFor(u, m, me.pid)
  const chosen = move && moves.find((x) => x.k === move.t)?.open ? move : null
  const needs = chosen && TARGET[chosen.t]
  const ready = !needs || (needs === 'errand' ? chosen.k != null : chosen.p != null)
  const send2 = () => send({ a: 'act', do: solo ? 'work' : how, trick: chosen })
  const errands = chosen && needs === 'errand' ? u.tasks.map((x, k) => ({ ...x, k })).filter((x) => x.team.length && (chosen.t === 'shoot' || x.k !== m.seat)) : []
  const women = chosen && needs === 'woman' ? u.order.filter((p) => p !== me.pid && (chosen.t === 'spy' || u.rank[p] <= u.rank[me.pid])) : []
  return <>
    <div className="text-center leading-tight">
      <div className="font-black text-sm">{E.CARDS[task.card].icon} {cardName(task.card, t)} · {t(`要 ${task.need} 点`, `needs ${task.need}`)} <span className="font-bold opacity-60">（{task.team.map((p) => nameOf(by, p)).join(t('、', ', '))}）</span></div>
      <div><span className="cute text-2xl">{t(`你摸到 ${m.draw} 点`, `You drew ${m.draw}`)}</span> <span className="text-xs font-bold">{t(`银两 ${m.silver} · 冷箭 ${m.arrows}`, `${m.silver} silver · ${m.arrows} arrows`)}</span></div>
    </div>
    <div className="font-black text-sm">① {t('办差', 'Your errand')}</div>
    <div className="grid grid-cols-2 gap-1">
      <button onClick={() => setHow('work')} className={chip(solo || how === 'work')}>🧵 {t(`尽力办差（出 ${m.draw} 点）`, `Work hard (give ${m.draw})`)}</button>
      <button onClick={() => setHow('boast')} disabled={solo} className={`${chip(!solo && how === 'boast')} ${solo ? 'opacity-30' : ''}`}>✨ {t('邀功（出 1 点，功绩多）', 'Credit (give 1, earn more)')}</button>
    </div>
    <div className="font-black text-sm">② {t('小动作（挑一个，可以不做）', 'One small move (optional)')}</div>
    <div className="grid grid-cols-3 gap-1">{moves.map(({ k, open }) => <button key={k} disabled={!open} onClick={() => setMove(chosen?.t === k ? null : { t: k })} className={`${chip(chosen?.t === k)} !px-1 leading-tight ${open ? '' : 'opacity-30'}`}>{moveName(k, t)}{k === 'buff' && m.cooling ? <div className="text-[10px] font-bold">{t('昨天用过', 'used last day')}</div> : E.PRICE[k] ? <div className="text-[10px] font-bold opacity-70">{t(`${E.PRICE[k]} 两`, `${E.PRICE[k]} silver`)}</div> : k === 'shoot' ? <div className="text-[10px] font-bold opacity-70">{t(`冷箭 ${m.arrows}`, `${m.arrows} arrows`)}</div> : null}</button>)}</div>
    {chosen && <div className="rounded-xl border-2 border-dashed border-[#24292e] p-1 flex flex-col gap-1">
      <div className="text-xs font-bold text-center">{t(MOVE[chosen.t][3], MOVE[chosen.t][4])}</div>
      {errands.map((x) => <div key={x.card} className="flex items-center gap-1">
        <span className="flex-1 min-w-0 text-xs font-bold">{E.CARDS[x.card].icon} {cardName(x.card, t)}{x.k === m.seat ? t('（我这项）', ' (mine)') : ''}<span className="opacity-60"> {x.team.map((p) => nameOf(by, p)).join(t('、', ', '))}</span></span>
        {chosen.t === 'bet'
          ? [true, false].map((win) => <button key={String(win)} onClick={() => setMove({ t: 'bet', k: x.k, win })} className={chip(chosen.k === x.k && chosen.win === win)}>{win ? t('押成', 'Pass') : t('押败', 'Fail')}</button>)
          : <button onClick={() => setMove({ t: chosen.t, k: x.k })} className={chip(chosen.k === x.k)}>{chosen.t === 'shoot' ? t('射这项', 'Hit this') : t('帮这项', 'Help this')}</button>}
      </div>)}
      {needs === 'woman' && <div className="grid grid-cols-3 gap-1">{women.map((p) => <button key={p} onClick={() => setMove({ t: chosen.t, p })} className={chip(chosen.p === p)}>{nameOf(by, p)}</button>)}</div>}
    </div>}
    <Odds u={u} pid={me.pid} dress={chosen?.t === 'dress'} t={t} />
    {ready
      ? <Hold onDone={send2} className="bg-emerald-500 !py-2 !px-2 !text-base leading-tight">{t('长按呈奏：', 'Hold to send: ')}{DO[solo ? 'work' : how][0]} {t(DO[solo ? 'work' : how][1], DO[solo ? 'work' : how][2])}{chosen ? ` ＋ ${moveName(chosen.t, t)}${moveDetail(chosen, u, by, t)}` : ''}</Hold>
      : <button disabled className="btn bg-slate-500 !py-2 !text-base">{needs === 'errand' ? t('先选要下手的差事', 'Choose the errand first') : t('先选一个人', 'Choose someone first')}</button>}
  </>
}

const plain = (v) => (v < 0 ? `−${-v}` : `${v}`)
const signed = (v) => (v > 0 ? `+${v}` : `−${-v}`)
// how her merit and silver moved that day, piece by piece
function Outcome({ n, t }) {
  const wager = n.wager || 0, helpMerit = n.help || 0, shots = n.shots || 0, helps = n.helps || 0
  const parts = [
    n.errand !== 0 && t(`差事 ${signed(n.errand)}`, `errand ${signed(n.errand)}`),
    n.hot && t(`翻牌子 +${E.FAVOR.merit}`, `favour +${E.FAVOR.merit}`),
    helpMerit > 0 && t(`帮一把 +${helpMerit}`, `helping +${helpMerit}`),
    n.arrived > 0 && t(`暗功到账 +${n.arrived}`, `secret reward +${n.arrived}`),
  ].filter(Boolean)
  const sum = n.errand + (n.hot ? E.FAVOR.merit : 0) + n.arrived + helpMerit
  const extra = [
    n.hot && t(`翻牌子赏银 ${E.FAVOR.silver}`, `the Emperor ${E.FAVOR.silver}`),
    n.guess > 0 && t(`猜中脉象 ${n.guess}`, `right guess ${n.guess}`),
    wager > 0 && t(`押中 ${wager}`, `wager ${wager}`),
  ].filter(Boolean)
  const bonus = (n.hot ? E.FAVOR.silver : 0) + (n.guess || 0) + wager
  const mates = n.v != null ? n.sum - n.v - helps + shots : 0
  return <>
    <div>{t('你：', 'You: ')}{n.pass ? t('✅ 办成', '✅ passed') : t('❌ 办砸', '❌ failed')}{n.mates === 0 && n.pass ? t(`（一个人，只 +${E.TRICK.solo}）`, ` (alone: only +${E.TRICK.solo})`) : ''}{n.shot ? (n.hit ? t(' · 🏹 绊子成了', ' · 🏹 sabotage worked') : t(' · 🏹 绊子没成', ' · 🏹 sabotage failed')) : ''}
      {n.move === true && <b> · ⬆️ {t(`升为${rankName(n.rank, t)}`, `rose to ${rankName(n.rank, t)}`)}</b>}
      {n.move === false && <b> · ⬇️ {t(`降为${rankName(n.rank, t)}`, `fell to ${rankName(n.rank, t)}`)}</b>}</div>
    {n.v != null && <div>🎲 {t(`你出了 ${n.v} 点（${DO[n.did]?.[1] || ''}）`, `You gave ${n.v} (${DO[n.did]?.[2] || ''})`)}{n.mates > 0 && t(`，同组其他人 ${mates}`, `, the others ${mates}`)}{helps > 0 && t(`，有人帮 +${helps}`, `, help +${helps}`)}{shots > 0 && <b>{t(`，🏹 有人使绊子 −${shots}`, `, 🏹 sabotage −${shots}`)}</b>}{t(`，一共 ${plain(n.sum)}，要 ${n.need} 点`, `: ${plain(n.sum)} of ${n.need}`)}</div>}
    <div>{t(`功绩 ${n.from} → ${n.to}`, `Merit ${n.from} → ${n.to}`)}{parts.length > 0 && <span className="opacity-80">（{parts.join(t('，', ', '))}{n.from + sum > n.to ? t('，到顶了', ', capped') : n.from + sum < n.to ? t('，最低 0', ', floor 0') : ''}）</span>}</div>
    <div>💰 {t(`进账 +${n.pay} 两`, `+${n.pay} silver`)}{extra.length > 0 && <span className="opacity-80">（{[t(`日例 ${n.pay - bonus}`, `stipend ${n.pay - bonus}`), ...extra].join(t('，', ', '))}）</span>}{n.owed > 0 ? t(` · 暗功 +${n.owed} 第二天到账`, ` · +${n.owed} merit arrives tomorrow`) : ''}</div>
    {n.total > 0 && (n.lots === 0
      ? <div>🏵 {t('昨天刚得宠，今天不进抽签', 'Favoured the day before: not in the draw')}</div>
      : <div>🏵 {t(`翻牌子签 ${n.lots} 支`, `${n.lots} lots`)}<span className="opacity-80">（{[t('人人 1', 'base 1'), n.pass && t('办成 +1', 'passed +1'), n.dressed && t(`打扮 +${E.FAVOR.dress}`, `dressed +${E.FAVOR.dress}`)].filter(Boolean).join(t('，', ', '))}）</span>{t(`／全场 ${n.total} 支，机会 ${Math.round((n.lots / n.total) * 100)}%`, ` of ${n.total}, ${Math.round((n.lots / n.total) * 100)}%`)}{n.hot ? t('，抽中了！', ', drawn!') : t('，没抽中', ', not drawn')}</div>)}
    {n.doctor && <div>🩺 {n.doctor.said ? <>{t(`你猜${DIAGNOSIS[n.doctor.said][0]}`, `You guessed ${DIAGNOSIS[n.doctor.said][1]}`)}：<b>{n.doctor.said === n.doctor.answer ? t(`✅ 猜对了，+${n.guess} 两`, `✅ right, +${n.guess} silver`) : t(`❌ 猜错了（是${DIAGNOSIS[n.doctor.answer][0]}）`, `❌ wrong (it was ${DIAGNOSIS[n.doctor.answer][1]})`)}</b></> : t('这次没猜脉', 'No guess this time')}</div>}
  </>
}

// one line for each thing only she knows: her moves and what she overheard
function secret(x, u, by, t) {
  const who = x.p && nameOf(by, x.p)
  const cost = (k) => t(`（−${E.PRICE[k]} 两）`, ` (−${E.PRICE[k]})`)
  const errand = x.card && `${E.CARDS[x.card].icon} ${cardName(x.card, t)}`
  if (x.k === 'ears') return t(`👂 一共 ${x.n} 个绊子`, `👂 ${x.n} acts of sabotage in all`)
  if (x.k === 'item') return `${moveName(x.t, t)}${cost(x.t)}`
  if (x.k === 'shoot') return `${moveName('shoot', t)}：${errand}`
  if (x.k === 'help') return `${moveName('help', t)}：${errand}`
  if (x.k === 'spy') return `👂 ${t(`打探 ${who}`, `Spied on ${who}`)}${cost('spy')}${x.do && DO[x.do] ? t(`：${DO[x.do][1]}，出了 ${x.v} 点${x.trick ? `，小动作「${MOVE[x.trick][1]}」` : '，没做小动作'}`, `: ${DO[x.do][2]}, gave ${x.v}${x.trick ? `, ${MOVE[x.trick][2]}` : ', no move'}`) : t('：翻牌时揭晓', ': told at the reveal')}`
  if (x.k === 'arrow') return `${moveName('arrow', t)}${cost('arrow')}${t(`，现在 ${x.n} 支`, `, ${x.n} now`)}`
  if (x.k === 'bet') return `🎭 ${t('垂帘押注', 'Wager')}：${errand} ${x.win ? t('押成', 'to pass') : t('押败', 'to fail')}${x.gain == null ? t(`（押中得 ${E.TRICK.bet} 两）`, ` (${E.TRICK.bet} silver if right)`) : x.gain > 0 ? t(`，押中了，+${x.gain} 两`, `, right: +${x.gain} silver`) : t('，押错了', ', wrong')}`
  if (x.k === 'invite') return `${moveName(u.advanced ? 'party' : 'sister', t)}：${t(`邀了 ${who}`, `invited ${who}`)}${x.joined === true ? t('，对方答应了', ', accepted') : x.joined === false ? t('，没结成', ', turned down') : t('，等回复', ', waiting')}`
  return `🤝 ${t(`${who} 邀你结盟：`, `${who} invited you: `)}${x.joined ? t('你答应了', 'you accepted') : x.yes ? t('你答应了，但没结成', 'you accepted, but it did not take') : t('你婉拒了', 'you declined')}`
}

// One card a day: what the table saw, then what only she knows. The day in play is the top card.
function RoundCard({ u, r, notes, archers, by, t }) {
  const mine = notes.filter((n) => n.round === r.round)
  const n = mine.find((x) => x.k === 'result')
  const names = (ids) => ids.map((p) => nameOf(by, p)).join(t('、', ', '))
  return <div className={`${panel} font-bold`}>
    <div className="font-black">{t(`第 ${r.round} 天`, `Day ${r.round}`)}{r.live && t('（今天）', ' (now)')}</div>
    {r.event && <div className="text-xs opacity-80">{eventText(r, by, t)}</div>}
    {r.boss && <div className="text-xs opacity-80">{bossText({ bossPick: r.boss }, by, t)}</div>}
    {r.tasks.map((x) => <div key={x.card}>{E.CARDS[x.card].icon} {cardName(x.card, t)}{u.advanced ? ` · ${t(E.TIERS[x.tier].zh, E.TIERS[x.tier].en)}` : ''}：{names(x.team) || t('还没人', 'nobody yet')}
      {!r.live && x.team.length > 0 && <span className="whitespace-nowrap"> {x.pass ? '✅' : '❌'} {x.total}/{x.need}</span>}</div>)}
    {r.hot && <div>🏵 {t(`翻牌子：${nameOf(by, r.hot)}`, `The Emperor picked ${nameOf(by, r.hot)}`)}</div>}
    {archers && <div>🏹 {t('使绊子：', 'Sabotage: ')}{names(archers) || t('无', 'none')}</div>}
    {mine.length > 0 && <div className="mt-1 rounded-lg border-2 border-[#e07b00] px-2 py-1">
      {n && <Outcome n={n} t={t} />}
      {mine.filter((x) => x.k !== 'result').map((x, i) => <div key={i} className="opacity-80">{secret(x, u, by, t)}</div>)}
    </div>}
  </div>
}

function History({ u, notes, by, t }) {
  const live = u.phase === 'pick' || u.phase === 'plan'
  const rounds = [...u.log].reverse()
  if (live) rounds.unshift({ round: u.round, live: true, event: u.event, eventData: u.eventData, boss: u.bossPick, tasks: u.tasks })
  // who shot is only told at the end
  const archers = (round) => {
    const x = u.truth?.find((r) => r.round === round)
    return x ? Object.keys(x.acts).filter((p) => x.acts[p].trick?.t === 'shoot') : null
  }
  return rounds.map((r) => <RoundCard key={r.round} u={u} r={r} notes={notes} archers={archers(r.round)} by={by} t={t} />)
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [peek, setPeek] = useState(false)
  const [, tick] = useState(0)
  useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(i) }, []) // the countdown
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players)
  const tip = phoneTip(u, m, me.pid, t)
  const today = u.phase === 'pick' || u.phase === 'plan' ? E.income(u.rank[me.pid], u.bossPick, me.pid, u.event) : [...m.notes].reverse().find((n) => n.k === 'result')?.pay ?? 0
  const hold = { onPointerDown: () => setPeek(true), onPointerUp: () => setPeek(false), onPointerLeave: () => setPeek(false), onPointerCancel: () => setPeek(false), onContextMenu: (e) => e.preventDefault() }

  const parts = []
  if (m.invite) parts.push(<div key="invite" className="flex items-center gap-1"><span className="flex-1 text-sm font-black">🤝 {t(`${nameOf(by, m.invite)} 想和你结盟`, `${nameOf(by, m.invite)} offers an alliance`)}</span><button onClick={() => send({ a: 'answer', yes: true })} className={chip(true)}>{t('答应', 'Accept')}</button><button onClick={() => send({ a: 'answer', yes: false })} className={chip(false)}>{t('婉拒', 'Decline')}</button></div>)
  if (u.phase === 'pick') parts.push(<Pick key="pick" u={u} m={m} me={me} by={by} send={send} t={t} />)
  if (u.phase === 'plan') parts.push(<Plan key={`plan-${u.round}`} u={u} m={m} me={me} by={by} send={send} t={t} />)

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="shrink-0 flex flex-col gap-1 px-3 pt-2">
        {u.phase !== 'over' && <button {...hold} className="rounded-2xl bg-white/15 border-2 border-dashed border-white/40 px-1 py-0.5 touch-none select-none" aria-label={t('按住看私房', 'Hold to see your secrets')}>
            <Progress u={u} m={m} pid={me.pid} t={t} />
            {peek && secretive(m)
              ? <div className="text-sm">
                {m.owed > 0 && <div>{t(`暗功 +${m.owed} 明天到账`, `+${m.owed} merit arrives next day`)}</div>}
                {m.party && <div className="font-black">{PARTY[m.party][0]} {t(PARTY[m.party][1], PARTY[m.party][2])}{m.mates.length ? t(`（同党：${m.mates.map((p) => nameOf(by, p)).join('、')}）`, ` (with ${m.mates.map((p) => nameOf(by, p)).join(', ')})`) : ''}</div>}
                {m.friends.length > 0 && <div>🤝 {m.friends.map((p) => nameOf(by, p)).join(t('、', ', '))}{m.friendActs.map((x) => ` · ${nameOf(by, x.p)} ${DO[x.do][0]}${x.trick ? MOVE[x.trick][0] : ''}`)}</div>}
              </div>
              : null}
          </button>}
        <div className="text-center text-sm font-black">{t(`第 ${u.round} 天`, `Day ${u.round}`)} · {t(...PHASE[u.phase])} · {rankName(u.rank[me.pid], t)}{u.waiting[me.pid] ? t('（候封）', ' (waiting)') : ''} <span className="whitespace-nowrap">· 💰 {t(`今天 +${today} 两`, `+${today} today`)}</span> {u.deadline ? <span className="text-amber-300">⏱ {secs(u.deadline)}s</span> : null}</div>
        {tip && <div aria-live="polite" className="flex items-center gap-2 rounded-2xl px-2 py-1 text-center" style={{ background: '#ffe39a', color: '#24292e', border: '2px solid #24292e', textShadow: 'none' }}>
          <Sprite name={`harem-${u.rank[me.pid]}`} w={38} h={56} className="shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="font-black text-lg leading-snug">{tip[0]}</div>
            <div className="text-xs font-bold leading-snug opacity-75">{tip[1]}</div>
          </div>
        </div>}
      </div>

      <div className="flex-1 min-h-0 overflow-auto px-3 py-2 flex flex-col gap-2">
        {u.phase === 'over' && <>
          <div className="rounded-2xl bg-amber-400/20 border-4 border-amber-400 p-3 text-center pop"><div className="cute text-2xl text-amber-300">👑 {winText(u, by, t)}</div>{u.winners.includes(me.pid) && <div className="font-black">{t('你赢了！🎉', 'You win! 🎉')}</div>}</div>
          <Truth u={u} by={by} t={t} />
        </>}
        <div className={`${panel} flex flex-wrap justify-center gap-x-3`}>{standings(u).map((p) => <span key={p} className="whitespace-nowrap"><Avatar a={by[p]?.avatar} size="1.3em" /> {nameOf(by, p)} <b>{rankName(u.rank[p], t)}</b> {u.merit[p]}{u.waiting[p] ? ' ⏳' : ''}{u.boss === p && u.phase === 'pick' ? ' 💼' : ''}</span>)}</div>
        <History u={u} notes={m.notes} by={by} t={t} />
      </div>
      {parts.length > 0 && <ActionDock tall>{parts}</ActionDock>}
    </div>
  )
}

// ---------- TV ----------
export function TV({ v, t }) {
  const u = v.mg, by = byIdOf(v.players)
  const shadow = { color: '#fff', textShadow: '0 2px 0 #24292e, 0 0 6px #24292e' }
  const shown = u.phase === 'reveal'
  const moved = shown ? Object.fromEntries(u.results.moves.map((m) => [m.p, m.up])) : {}
  return <>
    <div className="absolute cute text-3xl" style={{ left: 40, top: 66, ...shadow }}>👑 {t(`第 ${u.round} 天`, `Day ${u.round}`)} · {t(...PHASE[u.phase])}{u.round > E.paceOf(u.advanced).overtime ? t(' · 加时', ' · overtime') : ''}</div>
    <div className="absolute cute text-3xl" style={{ left: 520, top: 66, ...shadow }}>{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}{u.phase === 'plan' ? ` · ${u.done}/${u.order.length}` : ''}</div>

    {u.phase !== 'over' && <>
      <div className="absolute flex gap-4 justify-center" style={{ left: 40, top: 112, width: 890 }}>
        {u.tasks.map((x, k) => {
          const res = shown && u.results.tasks[k]
          return <div key={x.card} className="tvpanel p-2 text-center" style={{ width: u.tasks.length > 2 ? 286 : 389, height: 184 }}>
            <div className={`cute whitespace-nowrap ${t('text-2xl', 'text-base')}`}>{E.CARDS[x.card].icon} {cardName(x.card, t)}</div>
            {u.advanced && <div className="text-base opacity-70">{t(E.TIERS[x.tier].zh, E.TIERS[x.tier].en)}</div>}
            <div className="flex justify-center gap-1 mt-1" style={{ minHeight: 56 }}>{x.team.map((p) => <div key={p} className="text-center" style={{ width: 70 }}><Avatar a={by[p]?.avatar} size={40} /><div className="text-xs font-black truncate">{nameOf(by, p)}</div></div>)}</div>
            {res && res.team.length > 0
              ? <div className={`cute text-4xl pop ${res.pass ? 'text-emerald-300' : 'text-rose-300'}`}>{res.pass ? t('办成！', 'DONE') : t('办砸！', 'FAILED')} <span className="text-2xl">{res.total}/{res.need}</span></div>
              : <div className="cute text-2xl">{x.team.length ? t(`要 ${x.need} 点`, `needs ${x.need}`) : t(`${u.slots} 个名额`, `${u.slots} places`)}</div>}
          </div>
        })}
      </div>

      <div className="absolute flex flex-col items-center overflow-hidden text-center font-black leading-tight" style={{ left: 40, width: 890, top: 302, height: 118 }}>
        <div className={`rounded-full px-5 cute whitespace-nowrap shrink-0 ${t('text-3xl', 'text-xl')}`} style={{ background: '#ffe39a', color: '#24292e', border: '3px solid #24292e', paddingBlock: 2 }}>{tvTip(u, by, t)}</div>
        {shown && u.results.hot && <div className="cute text-2xl pop shrink-0" key={u.round} style={shadow}>🏵 {t(`皇上翻了 ${nameOf(by, u.results.hot)} 的牌子！功绩 +${E.FAVOR.merit}`, `The Emperor turns ${nameOf(by, u.results.hot)}’s tablet! +${E.FAVOR.merit}`)}</div>}
        {u.event && (!shown || u.event === 'doctor') && <div className="text-lg truncate w-full shrink-0" style={shadow}>{eventText(u, by, t)}</div>}
        {u.bossPick && !shown && <div className="text-lg shrink-0" style={shadow}>{bossText(u, by, t)}</div>}
      </div>

      <div className="absolute tvpanel px-3 py-1 overflow-hidden" style={{ left: 945, width: 295, top: 112, height: 304 }}>
        <div className="cute text-xl text-center">🏆 {t('功绩榜', 'Merit board')}</div>
        {standings(u).map((p, i) => <div key={p} className="flex items-center gap-1 font-black leading-none" style={{ height: 33 }}>
          <span className="w-4 text-sm opacity-60">{i + 1}</span>
          <Avatar a={by[p]?.avatar} size={28} />
          <span className="flex-1 min-w-0 truncate text-base">{nameOf(by, p)}</span>
          <span className="text-xs opacity-60 whitespace-nowrap">{t(E.RANKS[u.rank[p]].zh, E.RANKS[u.rank[p]].en.split(' ').pop())}</span>
          <span className="w-8 text-right font-black text-xl">{u.merit[p]}</span>
        </div>)}
      </div>

      <div className="absolute flex gap-1" style={{ left: 40, width: 1200, top: 438, height: 278 }}>
        {E.RANKS.slice(0, E.EMPRESS).map((r, i) => {
          const here = u.order.filter((p) => u.rank[p] === i), crowd = here.length > 3
          return <div key={i} className="tvpanel flex-1 min-w-0 p-1 text-center overflow-hidden" style={{ marginTop: (E.TOP - i) * 4 }}>
            <div className="flex items-center gap-1 text-left">
              <Sprite name={`harem-${i}`} w={44} h={58} className="shrink-0" />
              <div className="flex-1 min-w-0 leading-tight">
                <div className="cute text-xl whitespace-nowrap">{t(r.zh, r.en.replace('Imperial Consort', 'Imperial').replace('Noble Consort', 'Noble C.'))}</div>
                <div className="text-sm font-black">{i === 0 ? t('起点', 'start') : t(`功绩 ${E.needAt(i, u.round, u.advanced)}`, `merit ${E.needAt(i, u.round, u.advanced)}`)}</div>
                <div className="text-xs opacity-60">{t(`每天 +${r.pay} 两`, `+${r.pay} a day`)}</div>
              </div>
            </div>
            {i === E.TOP && <div className="text-xs font-black whitespace-nowrap">{t(`👑 功绩 ${E.needAt(E.EMPRESS, u.round, u.advanced)} 可封后`, `👑 ${E.needAt(E.EMPRESS, u.round, u.advanced)} merit: throne`)}</div>}
            <div className="flex flex-wrap justify-center gap-x-0.5">{here.map((p) => <div key={p} className={`text-center ${moved[p] != null ? 'pop' : ''}`} style={{ width: crowd ? 50 : 52 }}>
              <Avatar a={by[p]?.avatar} size={crowd ? 30 : 38} />
              <div className={`font-black truncate ${crowd ? 'text-[10px]' : 'text-xs'}`}>{nameOf(by, p)}</div>
              <div className="text-xs leading-none" style={{ minHeight: 12 }}>{moved[p] === true ? '⬆️' : moved[p] === false ? '⬇️' : ''}{u.hot === p ? '🏵' : ''}{u.waiting[p] ? '⏳' : ''}{u.boss === p && u.phase === 'pick' ? '💼' : ''}</div>
            </div>)}</div>
          </div>
        })}
      </div>
    </>}

    {shown && u.results.hot && <div key={`favour-${u.round}`} aria-hidden className="absolute favour-show" style={{ left: 0, top: 0, width: 1280, height: 720, background: 'rgba(20,12,30,.6)', pointerEvents: 'none', perspective: 1200 }}>
      <div className="absolute favour-card" style={{ left: 450, top: 90, width: 380, height: 540 }}>
        <div className="favour-face rounded-[40px] flex flex-col items-center justify-center text-center" style={{ background: '#fff6dd', border: '10px solid #e0a62b', color: '#24292e' }}>
          <div className="cute text-4xl">🏵 {t('皇上翻牌子', 'The Emperor picks')}</div>
          <div className="flex items-end justify-center"><Avatar a={by[u.results.hot]?.avatar} size={170} /><Sprite name={`harem-${u.rank[u.results.hot]}`} w={110} h={170} /></div>
          <div className="cute text-5xl truncate max-w-full px-3">{nameOf(by, u.results.hot)}</div>
          <div className="cute text-3xl mt-3" style={{ color: '#b0413e' }}>{t(`功绩 +${E.FAVOR.merit}`, `Merit +${E.FAVOR.merit}`)}</div>
          <div className="cute text-3xl" style={{ color: '#b0413e' }}>{t(`赏银 +${E.FAVOR.silver} 两`, `+${E.FAVOR.silver} silver`)}</div>
        </div>
        <div className="favour-face rounded-[40px] flex flex-col items-center justify-start" style={{ background: '#c9a36a', border: '10px solid #6b4a24', transform: 'rotateY(180deg)' }}>
          <div className="w-full rounded-t-[28px]" style={{ height: 130, background: '#2f7d5b' }} />
          <div className="cute text-7xl mt-16 text-center" style={{ color: '#3b2610', writingMode: 'vertical-rl' }}>{t('翻牌子', '?')}</div>
        </div>
      </div>
      <div className="absolute w-full text-center text-4xl favour-petals" style={{ top: 30 }}>🌸 ✨ 🌺 ✨ 🌸</div>
    </div>}

    {u.phase === 'over' && <>
      <div className="absolute text-center cute pop" style={{ left: 40, width: 1200, top: 150, ...shadow }}>
        <div className="flex justify-center items-end">{u.winners.map((p) => <Avatar key={p} a={by[p]?.avatar} size={p === u.winner ? 150 : 100} />)}<Sprite name="harem-7" w={110} h={170} /></div>
        <div className="text-6xl mt-2">👑 {winText(u, by, t)}</div>
      </div>
      <div className="absolute overflow-hidden" style={{ left: 190, width: 900, top: 420, maxHeight: 290 }}><Truth u={u} by={by} t={t} tv /></div>
    </>}
  </>
}

// Spoken by the TV: [zh, en] for the moment the game has just reached, or null.
export function narrate(u, by = {}) {
  if (u.phase === 'pick') {
    const e = u.event && E.EVENTS[u.event]
    return e ? [`第${u.round}天。${e.zh}！`, `Day ${u.round}. ${e.en}!`] : [`第${u.round}天，请各位娘娘领差事。`, `Day ${u.round}. Ladies, choose your errands.`]
  }
  if (u.phase === 'plan') return ['各位娘娘，请暗中呈奏。', 'Now send your secret reports.']
  if (u.phase === 'reveal') {
    const done = u.results.tasks.filter((x) => x.team.length)
    const fails = done.filter((x) => !x.pass).length
    const who = by[u.results.hot]?.name
    const zhText = fails === 0 ? '差事全办成了。' : fails === done.length ? '差事全办砸了！' : `${fails}件差事办砸了。`
    const enText = fails === 0 ? 'Every errand is done.' : fails === done.length ? 'Every errand failed!' : `${fails} errand${fails > 1 ? 's' : ''} failed.`
    return [`${zhText}${who ? `皇上翻了${who}的牌子。` : ''}`, `${enText}${who ? ` The Emperor turns ${who}'s tablet.` : ''}`]
  }
  return null
}
