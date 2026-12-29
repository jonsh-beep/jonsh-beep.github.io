/** @jsxImportSource ../../emoji */
import { useEffect, useState } from 'react'
import { useT } from '../../i18n'
import { Avatar } from '../../components/art/Avatars'
import { Sprite } from '../../components/art/Art'
import * as E from './engine'
import { secs, byIdOf, Spectator, RulesBox, R, ActionDock, Hold } from '../ui'

export const id = 'harem', icon = '👑', zh = '凤位争夺战', en = 'Phoenix Throne', min = 3, max = 10
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

const PHASE = { pick: ['布差', 'Errands'], plan: ['筹谋', 'Scheming'], reveal: ['翻牌', 'Reveal'], over: ['终局', 'The end'] }
const DO = { work: ['🧵', '尽力办差', 'Work hard'], boast: ['✨', '借势邀功', 'Take credit'] }
const DIAGNOSIS = { joy: ['喜脉', 'With child'], gut: ['积食', 'Indigestion'] }
const KNOCK = { errand: ['差事办砸', 'errand failed'], card: ['中了宫斗牌', 'hit by a scheme'], contest: ['当众输了', 'lost a contest'], petition: ['联名废后', 'petition'] }
// where a change of favour or silver came from
const FROM = {
  errand: ['差事', 'errand'], arrived: ['暗功到账', 'secret reward'], letter: ['家书', 'letter'], help: ['帮一把', 'helping'], pearl: ['赏珍珠', 'pearls'], dance: ['献舞', 'dance'],
  tattle: ['被告黑状', 'tales told'], rift: ['被挑拨', 'discord'], contest: ['挑战', 'contest'], petition: ['联名', 'petition'], favour: ['翻牌子', 'the Emperor'], blow: ['废后之功', 'toppling her'], bite: ['被反咬', 'bitten back'],
  pay: ['日例', 'stipend'], full: ['存满了', 'purse full'], guess: ['猜脉', 'diagnosis'], snack: ['抢点心', 'snacks'], bet: ['押注', 'wager'],
}
const PAPER = { background: '#faf6ec', color: '#24292e', textShadow: 'none' }

const nameOf = (by, p) => by[p]?.name || '?'
const names = (by, list, t) => list.map((p) => nameOf(by, p)).join(t('、', ', '))
const rankName = (r, t) => t(E.RANKS[r].zh, E.RANKS[r].en)
const standings = (u) => [...u.order].sort((a, b) => u.rank[b] - u.rank[a] || u.merit[b] - u.merit[a])
const errandName = (c, t) => t(E.ERRANDS[c].zh, E.ERRANDS[c].en)
const card = (k, t) => `${E.CARDS[k].icon} ${t(E.CARDS[k].zh, E.CARDS[k].en)}`
const chip = (on) => `rounded-xl px-2 py-1 font-black text-sm border-2 ${on ? 'bg-amber-400 border-[#24292e]' : 'border-[#24292e]/30'} disabled:opacity-30`
const panel = 'rounded-2xl bg-white/10 p-2 text-sm'
const signed = (v) => (v > 0 ? `+${v}` : `−${-v}`)
const dots = (power, max) => '●'.repeat(Math.max(0, power)) + '○'.repeat(Math.max(0, max - power))

export function eventText(u, by, t, pictured) {
  if (!u.event) return ''
  const e = E.CARDS[u.event], d = u.eventData || {}
  let extra = ''
  if (u.event === 'letter' && d.p) extra = t(`（${nameOf(by, d.p)}）`, ` (${nameOf(by, d.p)})`)
  if (u.event === 'soup') extra = `（${nameOf(by, d.a)} ⇄ ${nameOf(by, d.b)}）`
  if (u.event === 'drunk') extra = d.names?.length ? `（${names(by, d.names, t)}）` : t('：昨夜无事', ': a quiet night')
  if (u.event === 'doctor' && d.answer) extra = t(`：是${DIAGNOSIS[d.answer][0]}！`, `: ${DIAGNOSIS[d.answer][1]}!`)
  return `${pictured ? '' : `${e.icon} `}${t(e.zh, e.en)}${extra} · ${t(e.tz, e.te)}`
}
const sealText = (u, by, t) => [
  u.seal?.confine && t(`⛓️ 皇后禁足 ${nameOf(by, u.seal.confine)}`, `⛓️ The Empress confines ${nameOf(by, u.seal.confine)}`),
  u.seal?.money && (u.seal.money.kind === 'reward' ? t(`💰 赏 ${nameOf(by, u.seal.money.p)}`, `💰 pays ${nameOf(by, u.seal.money.p)} double`) : t(`✂️ 扣 ${nameOf(by, u.seal.money.p)}`, `✂️ stops ${nameOf(by, u.seal.money.p)}’s pay`)),
].filter(Boolean).join('　')

export function Settings({ settings, set }) {
  const s = { ...E.defaults, ...settings }
  const Btn = ({ on, onClick, children }) => <button onClick={onClick} className={`flex-1 rounded-xl py-2 px-1 font-black text-sm ${on ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{children}</button>
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">版本 / Edition</div>
      <div className="flex gap-2"><Btn on={s.edition === 'simple'} onClick={() => set({ edition: 'simple' })}>精简版<br />Simple<br /><span className="text-xs">约 20 天 · 30 张牌</span></Btn><Btn on={s.edition === 'advanced'} onClick={() => set({ edition: 'advanced' })}>高级版<br />Advanced<br /><span className="text-xs">约 30 天 · 52 张牌</span></Btn></div>
      <div className="text-xs opacity-70">9–10 人用两副牌 / Two decks at 9–10 players</div>
    </div>
  )
}

export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="目标 Goal">爬到皇后，再守住 {E.REIGN} 天，升为太后就赢。 / Climb to Empress, hold for {E.REIGN} days, become Dowager and win.</R>
    <R k="每天 Round">选一项宫务；再暗中办差（尽力出点数，或邀功只出 1 点但赚更多）＋最多出 1 张牌。 / Pick an errand, then in secret work it (give your draw, or take credit and give 1) and play at most one card.</R>
    <R k="恩宠 Favour">办成涨恩宠，办砸扣恩宠；够了升一级，不够降一级。每天皇上翻一人的牌子 +{E.FAVOR.merit}。 / Pass gains favour, failure costs it; rise or fall a rank. Each day the Emperor favours one: +{E.FAVOR.merit}.</R>
    <R k="废后 Topple">有人封后，全场对她：办砸她的差事、宫斗牌、挑战、联名。她的凤威掉光就废为贵妃。 / Once there is an Empress, everyone can knock her: sink her errand, scheme, challenge or petition. With no standing left she falls.</R>
  </RulesBox>
}

// ---------- cards ----------
function Card({ k, t, w = 64, on, dim, onClick }) {
  const c = E.CARDS[k], kind = E.KINDS[c.kind]
  return (
    <button onClick={onClick} className="shrink-0 flex flex-col items-center justify-between rounded-xl px-0.5 py-1 font-black leading-none" style={{ width: w, height: w * 1.36, ...PAPER, border: `3px solid ${on ? '#24292e' : kind[2]}`, boxShadow: on ? '0 0 0 3px #e0a62b' : '0 2px 4px rgba(0,0,0,.3)', background: on ? '#ffe39a' : '#fffaf0', opacity: dim ? 0.55 : 1 }}>
      <span className="text-[10px]" style={{ color: kind[2] }}>{t(kind[0], kind[1])}</span>
      <Sprite name={`phx-${k}`} w={w * 0.8} h={w * 0.68} />
      <span className="text-center" style={{ fontSize: Math.max(10, w * 0.17) }}>{t(c.zh, c.en)}</span>
    </button>
  )
}
const CardLine = ({ k, t }) => <div className="text-xs font-bold text-center">{card(k, t)}：{t(E.CARDS[k].tz, E.CARDS[k].te)}</div>

// ---------- one plain sentence per step: what to do now, and what it leads to ----------
export function phoneTip(u, m, pid, t) {
  if (u.phase === 'pick') {
    if (u.empress === pid && !u.seal?.confine) return [t('👉 动用凤印：禁足一人', '👉 Use your seal: confine someone'), t('她今天不能出牌、不能联名', 'She cannot play a card or sign today')]
    if (u.event === 'doctor' && !m.guess) return [t('👉 先猜太医的诊断', '👉 Guess the diagnosis first'), t(`猜中得 ${E.GUESS_PAY} 两，再选差事`, `A right guess pays ${E.GUESS_PAY}, then pick an errand`)]
    if (m.seat == null) return [t('👉 点一件差事', '👉 Tap an errand'), u.round === 1 ? t(`目标：当上皇后，守住 ${E.REIGN} 天`, `Goal: become Empress and last ${E.REIGN} days`) : t(`和别人同组恩宠多；一个人办成只 +${E.GAIN.solo}`, `Company pays; alone, a pass earns only ${E.GAIN.solo}`)]
    return [t('✔ 选好了，等其他人', '✔ Chosen. Waiting for the others'), t('想换差事还可以点', 'You can still switch')]
  }
  if (u.phase === 'plan') {
    const task = u.tasks[m.seat]
    if (!task) return null
    if (m.act) return [t('✔ 已呈奏，等翻牌', '✔ Sent. Wait for the reveal'), t(`这差事的点数加起来够 ${task.need} 点就办成`, `The errand passes at ${task.need} points`)]
    return [t('👉 办差 + 一张牌', '👉 Your errand, then a card'), t(`全组够 ${task.need} 点就办成。最后长按呈奏`, `The errand passes at ${task.need}. Then hold to send`)]
  }
  return null
}
export function tvTip(u, by, t) {
  if (u.phase === 'pick') {
    if (u.round === 1) return t(`📱 手机上选差事。当上皇后、守住 ${E.REIGN} 天就赢！`, `📱 Pick an errand. Become Empress and last ${E.REIGN} days!`)
    if (u.empress && !u.seal?.confine) return t(`⛓️ 皇后 ${nameOf(by, u.empress)} 决定禁足谁`, `⛓️ Empress ${nameOf(by, u.empress)} chooses whom to confine`)
    return t('📱 手机上选一件差事', '📱 Pick an errand on your phone')
  }
  if (u.phase === 'plan') return u.empress ? t(`🤫 办差、出牌；要不要联名废后？`, '🤫 Work, play a card, and sign the petition?') : t('🤫 手机上暗中办差、出牌', '🤫 In secret: your errand and a card')
  if (u.phase === 'reveal') return t('👀 办成涨恩宠，办砸扣恩宠', '👀 Pass gains favour, fail loses it')
  return ''
}

// ---------- phone ----------
// Always on screen: the favour she has and what the next rank asks for.
function Progress({ u, m, pid, t }) {
  const rank = u.rank[pid]
  const purse = <div className="shrink-0 rounded-lg border-2 border-[#24292e]/30 px-2 leading-tight">
    <div className="text-sm font-black whitespace-nowrap">💰 <span className="text-lg">{m.silver}</span></div>
    <div className="text-[11px] font-bold opacity-70">🎴 {t(`手牌 ${m.hand.length}`, `${m.hand.length} cards`)}</div>
  </div>
  const tile = 'flex-1 min-w-0 rounded-lg border-2 border-[#24292e]/30 px-1 leading-tight'
  if (rank === E.EMPRESS) return <div className="flex gap-1 items-stretch">
    <div className={tile}><div className="text-sm font-black">👑 {t('凤威', 'Standing')} <span className="text-lg">{dots(u.power, E.powerFor(u.order.length, u.advanced))}</span></div><div className="text-[11px] font-bold opacity-70">{t('掉光就废后', 'lose it all and you fall')}</div></div>
    <div className={tile}><div className="text-sm font-black">{t('守后', 'Reign')} <span className="text-lg">{u.reign}/{E.REIGN}</span></div><div className="text-[11px] font-bold opacity-70">{t('满了就成太后', 'then you are Dowager')}</div></div>
    {purse}
  </div>
  const changed = u.phase === 'reveal' && m.was != null && m.was !== m.merit
  const next = rankName(Math.min(rank + 1, E.DOWAGER), t), left = Math.max(0, (m.next ?? 0) - m.merit)
  return <div className="flex gap-1 items-stretch">
    <div className={tile}>
      <div className="text-sm font-black">{t('恩宠', 'Favour')} {changed && <span className="opacity-60">{m.was}→</span>}<span className="text-lg">{m.merit}</span></div>
      <div className="text-[11px] font-bold opacity-70">{m.hold > 0 ? t(`低于 ${m.hold} 降级`, `below ${m.hold} you fall`) : t('起点', 'starting rank')}</div>
    </div>
    <div className={tile}>
      <div className="text-sm font-black">{t(`升${next}要`, `${next} needs`)} <span className="text-lg">{m.next}</span></div>
      <div className="text-[11px] font-bold opacity-70">{left ? t(`还差 ${left}`, `${left} to go`) : rank === E.TOP && u.empress ? t('够了！等后位空出来', 'Enough: waiting for the throne') : t('够了！不扣分就升', 'Enough: lose nothing to rise')}</div>
    </div>
    {purse}
  </div>
}

function Seal({ u, me, by, send, t }) {
  const [kind, setKind] = useState('dock')
  const others = u.order.filter((p) => p !== me.pid)
  return <>
    <div className="font-black">⛓️ {t('凤印：今天禁足谁？', 'Your seal: whom do you confine?')}</div>
    <div className="grid grid-cols-3 gap-1">{others.map((p) => <button key={p} disabled={p === u.lastConfined} onClick={() => send({ a: 'confine', p })} className={chip(u.seal?.confine === p)}>{nameOf(by, p)}</button>)}</div>
    <div className="flex items-center gap-1 text-sm font-black"><span className="flex-1">{t('日例（可不选）', 'A stipend (optional)')}</span>
      <button onClick={() => setKind('dock')} className={chip(kind === 'dock')}>✂️ {t('扣', 'Stop')}</button>
      <button onClick={() => setKind('reward')} className={chip(kind === 'reward')}>💰 {t('赏', 'Double')}</button>
    </div>
    <div className="grid grid-cols-3 gap-1">{others.map((p) => <button key={p} onClick={() => send({ a: 'money', p, kind })} className={chip(u.seal?.money?.p === p)}>{nameOf(by, p)}</button>)}</div>
  </>
}

// what silver can do today: each of these once a day
function Spend({ u, m, me, send, t }) {
  if (u.confined === me.pid) return null
  const high = u.rank[me.pid] >= E.TOP
  const buy = (icon, label, price, done, off, msg) => <button disabled={done || off || m.silver < price} onClick={() => send(msg)} className={`rounded-xl px-1 py-1 font-black text-xs leading-tight border-2 ${done ? 'border-emerald-500 bg-emerald-100' : 'border-[#24292e]/30 disabled:opacity-30'}`}>
    {icon} {label}<br />{done ? t('✔ 已买', '✔ Done') : t(`${price} 两`, `${price} silver`)}
  </button>
  return <>
    <div className="font-black text-sm">💰 {t('花银两（每样一天一次）', 'Spend silver (each once a day)')}</div>
    <div className="shrink-0 grid grid-cols-3 gap-1">
      {buy('🎴', t('加抽一张', 'Extra card'), E.BUY, m.bought, m.hand.length >= E.HAND, { a: 'buy' })}
      {buy('🧵', t(`办差 +${E.TIPS.push.add} 点`, `Errand +${E.TIPS.push.add}`), E.TIPS.push.price, m.tips.push, high, { a: 'tip', kind: 'push' })}
      {buy('🏵', t(`翻牌子签 +${E.TIPS.lots.add}`, `Lots +${E.TIPS.lots.add}`), E.TIPS.lots.price, m.tips.lots, high || u.hot === me.pid, { a: 'tip', kind: 'lots' })}
    </div>
    {high && <div className="text-[11px] font-bold opacity-60 text-center">{t(`${rankName(E.TOP, t)}以上只能加抽`, `From ${rankName(E.TOP, t)} up, only the extra card`)}</div>}
  </>
}

function Invite({ u, m, me, by, send, t }) {
  const [open, setOpen] = useState(false)
  if (u.rank[me.pid] < E.PIN || m.invited || (u.advanced ? m.friends.length >= 2 : m.sworn || m.friends.length > 0)) return null
  const list = u.order.filter((p) => p !== me.pid && u.rank[p] <= u.rank[me.pid] && !m.friends.includes(p))
  return <>
    <button onClick={() => setOpen(!open)} className="rounded-xl py-1 font-black text-sm border-2 border-[#24292e]/30">{u.advanced ? t('🕯️ 邀人入暗党', '🕯️ Recruit to your faction') : t('🎀 结金兰（一辈子一次）', '🎀 Swear sisterhood (once)')}</button>
    {open && <div className="grid grid-cols-3 gap-1">{list.map((p) => <button key={p} onClick={() => { send({ a: 'invite', p }); setOpen(false) }} className={chip(false)}>{nameOf(by, p)}</button>)}</div>}
  </>
}

function Pick({ u, m, me, by, send, t }) {
  return <>
    {u.empress === me.pid && <Seal u={u} me={me} by={by} send={send} t={t} />}
    {u.event === 'doctor' && !m.guess && <>
      <div className="font-black">🩺 {t('太医诊脉，你猜？', 'What will the physician find?')}</div>
      <div className="grid grid-cols-2 gap-1">{Object.entries(DIAGNOSIS).map(([g, [z, e]]) => <button key={g} onClick={() => send({ a: 'guess', g })} className={chip(false)}>{t(z, e)}</button>)}</div>
    </>}
    <div className="font-black">{t('选一项宫务', 'Choose an errand')}</div>
    <div className="grid gap-1">{u.tasks.map((x, k) => {
      const full = x.team.length >= u.slots && m.seat !== k
      return <button key={x.card} disabled={full} onClick={() => send({ a: 'seat', k })} className={`${chip(m.seat === k)} text-left`}>
        {E.ERRANDS[x.card].icon} {errandName(x.card, t)}{u.advanced ? ` · ${t(E.TIERS[x.tier].zh, E.TIERS[x.tier].en)}` : ''} <span className="opacity-60">{x.team.length}/{u.slots}</span>
        {x.team.length > 0 && <span className="ml-1 text-xs">{names(by, x.team, t)}{u.empress && x.team.includes(u.empress) ? ' 👑' : ''}</span>}
      </button>
    })}</div>
    <Hand m={m} t={t} />
    <Spend u={u} m={m} me={me} send={send} t={t} />
    <Invite u={u} m={m} me={me} by={by} send={send} t={t} />
  </>
}

// her cards, to read while there is nothing to play yet
function Hand({ m, t }) {
  const [open, setOpen] = useState(null)
  const held = m.hand.find((c) => c.u === open)
  if (!m.hand.length) return null
  return <>
    <div className="font-black text-sm">🎴 {t('手牌（点一下看用途）', 'Your cards (tap to read)')}</div>
    <div className="shrink-0 flex gap-1 overflow-x-auto py-1 px-1">{m.hand.map((c) => <Card key={c.u} k={c.k} t={t} w={58} on={open === c.u} onClick={() => setOpen(open === c.u ? null : c.u)} />)}</div>
    {held && <CardLine k={held.k} t={t} />}
  </>
}

// Lots in the Emperor's draw: one, one more if her errand passes, more with the right card.
function Odds({ u, pid, k, tipped, t }) {
  if (u.hot === pid) return <div className="text-center text-xs font-black leading-tight">🏵 {t('你昨天刚得宠，今天不进抽签', 'Favoured last day: not in today’s draw')}</div>
  const lots = 2 + (k === 'dress' ? E.FAVOR.dress : 0) + (k === 'pillow' ? E.FAVOR.pillow : 0) + (tipped ? E.TIPS.lots.add : 0)
  const percent = Math.round((lots / (lots + 2 * (u.order.length - 1 - (u.hot ? 1 : 0)))) * 100)
  return <div className="text-center text-xs font-black leading-tight">🏵 {t(`翻牌子机会约 ${percent}%`, `Favour about ${percent}%`)}</div>
}

function Plan({ u, m, me, by, send, t }) {
  const [how, setHow] = useState('work')
  const [pick, setPick] = useState(null) // { u, errand?, p?, win? }
  const [sign, setSign] = useState(false)
  const task = u.tasks[m.seat]
  const confined = u.confined === me.pid
  const canSign = u.empress && u.empress !== me.pid && !confined
  if (m.act) return <>
    <div className="font-black text-center">✔ {t('已呈奏', 'Sent')}：{DO[m.act.do][0]} {t(DO[m.act.do][1], DO[m.act.do][2])}{m.act.card && ` ＋ ${card(m.act.card.k, t)}`}{m.act.sign && ` ＋ 📜${t('联名', 'signed')}`}</div>
    <Odds u={u} pid={me.pid} k={m.act.card?.k} tipped={m.tips.lots} t={t} />
  </>
  const solo = task.team.length < 2
  const extra = m.tips.push ? E.TIPS.push.add : 0
  const held = pick && m.hand.find((c) => c.u === pick.u)
  const info = held && E.CARDS[held.k]
  const usable = held && !info.auto && !confined && !(held.k === 'dress' && u.hot === me.pid)
  const errands = usable && info.target === 'errand' ? u.tasks.map((x, k) => ({ ...x, k })).filter((x) => x.team.length
    && (held.k === 'trip' ? x.team.some((p) => p !== me.pid && u.rank[p] >= E.PIN) : x.k !== m.seat)) : []
  const women = usable && info.target === 'player' ? u.order.filter((p) => p !== me.pid && (info.kind !== 'scheme' || u.rank[p] >= E.PIN)) : []
  const ready = !usable || !info.target || (info.target === 'errand' ? pick.errand != null && (held.k !== 'bet' || pick.win != null) : pick.p != null)
  const chosen = usable && ready ? { u: held.u, errand: pick.errand, p: pick.p, win: pick.win } : null
  const submit = () => send({ a: 'act', do: solo ? 'work' : how, card: chosen, sign: canSign && sign })
  const set = (x) => setPick({ ...pick, ...x })
  return <>
    <div className="text-center leading-tight">
      <div className="font-black text-sm">{E.ERRANDS[task.card].icon} {errandName(task.card, t)} · {t(`要 ${task.need} 点`, `needs ${task.need}`)} <span className="font-bold opacity-60">（{names(by, task.team, t)}）</span></div>
      <div className="cute text-2xl">{t(`你摸到 ${m.draw} 点`, `You drew ${m.draw}`)}{extra > 0 && ` +${extra}`}</div>
      {confined && <div className="font-black text-sm" style={{ color: '#c8473a' }}>⛓️ {t('你被禁足：不能出牌、联名、花银两', 'Confined: no card, signature or spending')}</div>}
    </div>
    <div className="font-black text-sm">① {t('办差', 'Your errand')}</div>
    <div className="grid grid-cols-2 gap-1">
      <button onClick={() => setHow('work')} className={chip(solo || how === 'work')}>🧵 {t(`尽力办差（出 ${m.draw + extra} 点）`, `Work hard (give ${m.draw + extra})`)}</button>
      <button onClick={() => setHow('boast')} disabled={solo} className={chip(!solo && how === 'boast')}>✨ {t(`邀功（出 ${1 + extra} 点，恩宠多）`, `Credit (give ${1 + extra}, earn more)`)}</button>
    </div>
    <div className="font-black text-sm">② {t('出一张牌（可以不出）', 'Play a card (optional)')}</div>
    {m.hand.length === 0 && <div className="text-xs text-center opacity-70">{t('手里没有牌', 'No cards in hand')}</div>}
    <div className="shrink-0 flex gap-1 overflow-x-auto py-1 px-1">{m.hand.map((c) => <Card key={c.u} k={c.k} t={t} on={pick?.u === c.u} dim={E.CARDS[c.k].auto || confined} onClick={() => setPick(pick?.u === c.u ? null : { u: c.u })} />)}</div>
    {held && <div className="rounded-xl border-2 border-dashed border-[#24292e] p-1 flex flex-col gap-1">
      <CardLine k={held.k} t={t} />
      {info.auto && <div className="text-xs text-center opacity-70">{t('这张不用打出，需要时自己生效', 'No need to play it: it works by itself')}</div>}
      {errands.map((x) => <div key={x.card} className="flex items-center gap-1">
        <span className="flex-1 min-w-0 text-xs font-bold">{E.ERRANDS[x.card].icon} {errandName(x.card, t)}<span className="opacity-60"> {names(by, x.team, t)}{u.empress && x.team.includes(u.empress) ? ' 👑' : ''}</span></span>
        {held.k === 'bet'
          ? [true, false].map((win) => <button key={String(win)} onClick={() => set({ errand: x.k, win })} className={chip(pick.errand === x.k && pick.win === win)}>{win ? t('押成', 'Pass') : t('押败', 'Fail')}</button>)
          : <button onClick={() => set({ errand: x.k })} className={chip(pick.errand === x.k)}>{t('选这项', 'This one')}</button>}
      </div>)}
      {usable && info.target === 'errand' && !errands.length && <div className="text-xs text-center opacity-70">{t('现在没有可以下手的差事', 'No errand to use it on')}</div>}
      {usable && info.target === 'player' && <div className="grid grid-cols-3 gap-1">{women.map((p) => <button key={p} onClick={() => set({ p })} className={chip(pick.p === p)}>{u.empress === p ? '👑 ' : ''}{nameOf(by, p)}</button>)}</div>}
      {usable && info.target === 'player' && !women.length && <div className="text-xs text-center opacity-70">{t('嫔位以下受保护，现在没有目标', 'Below Concubine is protected: no target yet')}</div>}
    </div>}
    <Spend u={u} m={m} me={me} send={send} t={t} />
    {canSign && <>
      <div className="font-black text-sm">③ 📜 {t(`联名废后？要 ${E.petitionNeed(u.order.length)} 人签才成`, `Sign against the Empress? Needs ${E.petitionNeed(u.order.length)}`)}</div>
      <div className="grid grid-cols-2 gap-1">
        <button onClick={() => setSign(false)} className={chip(!sign)}>{t('不签', 'No')}</button>
        <button onClick={() => setSign(true)} className={chip(sign)}>{t(`签（成 +${E.SIGN}，败 −${E.SIGN}）`, `Sign (+${E.SIGN} or −${E.SIGN})`)}</button>
      </div>
    </>}
    <Invite u={u} m={m} me={me} by={by} send={send} t={t} />
    <Odds u={u} pid={me.pid} k={chosen ? held.k : null} tipped={m.tips.lots} t={t} />
    {ready
      ? <Hold onDone={submit} className="bg-emerald-500 !py-2 !px-2 !text-base leading-tight">{t('长按呈奏：', 'Hold to send: ')}{t(DO[solo ? 'work' : how][1], DO[solo ? 'work' : how][2])}{chosen ? ` ＋ ${card(held.k, t)}${chosen.p != null ? `（${nameOf(by, chosen.p)}）` : ''}` : ''}{canSign && sign ? ` ＋ ${t('联名', 'sign')}` : ''}</Hold>
      : <button disabled className="btn bg-slate-500 !py-2 !text-base">{info.target === 'errand' ? t('先选一项差事', 'Choose an errand first') : t('先选一个人', 'Choose someone first')}</button>}
  </>
}

const split = (obj, t) => Object.entries(obj || {}).map(([k, v]) => `${t(FROM[k][0], FROM[k][1])} ${signed(v)}`).join(t('，', ', '))
const total = (obj) => Object.values(obj || {}).reduce((a, b) => a + b, 0)

// how her favour and silver moved that day, piece by piece
function Outcome({ n, t }) {
  const mates = n.sum - n.v - n.helps + n.shots
  const sum = total(n.parts)
  return <>
    <div>{t('你：', 'You: ')}{n.pass ? t('✅ 办成', '✅ passed') : t('❌ 办砸', '❌ failed')}{n.mates === 0 && n.pass ? t(`（一个人，只 +${E.GAIN.solo}）`, ` (alone: only +${E.GAIN.solo})`) : ''}
      {n.move === true && <b> · ⬆️ {t(`升为${rankName(n.rank, t)}`, `rose to ${rankName(n.rank, t)}`)}</b>}
      {n.move === false && <b> · ⬇️ {t(`降为${rankName(n.rank, t)}`, `fell to ${rankName(n.rank, t)}`)}</b>}</div>
    <div>🎲 {t(`你出了 ${n.v} 点（${DO[n.did][1]}）`, `You gave ${n.v} (${DO[n.did][2]})`)}{n.mates > 0 && t(`，同组其他人 ${mates}`, `, the others ${mates}`)}{n.helps > 0 && t(`，有人帮 +${n.helps}`, `, help +${n.helps}`)}{n.shots > 0 && <b>{t(`，🏹 有人使绊子 −${n.shots}`, `, 🏹 sabotage −${n.shots}`)}</b>}{t(`，一共 ${n.sum}，要 ${n.need} 点`, `: ${n.sum} of ${n.need}`)}</div>
    <div>{t(`恩宠 ${n.from} → ${n.to}`, `Favour ${n.from} → ${n.to}`)}{sum !== 0 && <span className="opacity-80">（{split(n.parts, t)}{n.from + sum > n.to ? t('，到顶了', ', capped') : ''}）</span>}</div>
    <div>💰 {signed(total(n.coins) || 0)}<span className="opacity-80">（{split(n.coins, t)}）</span>{n.owed > 0 ? t(` · 暗功 +${n.owed} 第二天到账`, ` · +${n.owed} favour arrives tomorrow`) : ''}</div>
    {n.lots === 0
      ? <div>🏵 {t('昨天刚得宠，今天不进抽签', 'Favoured the day before: not in the draw')}</div>
      : <div>🏵 {t(`翻牌子签 ${n.lots} 支／全场 ${n.total} 支`, `${n.lots} of ${n.total} lots`)}{n.hot ? t('，抽中了！', ', drawn!') : t('，没抽中', ', not drawn')}</div>}
    {n.doctor && <div>🩺 {n.doctor.said ? <>{t(`你猜${DIAGNOSIS[n.doctor.said][0]}`, `You guessed ${DIAGNOSIS[n.doctor.said][1]}`)}：<b>{n.doctor.said === n.doctor.answer ? t('✅ 猜对了', '✅ right') : t(`❌ 是${DIAGNOSIS[n.doctor.answer][0]}`, `❌ it was ${DIAGNOSIS[n.doctor.answer][1]}`)}</b></> : t('这次没猜脉', 'No guess this time')}</div>}
  </>
}

// one line for each thing only she knows
function secret(x, by, t) {
  const who = x.p && nameOf(by, x.p)
  if (x.k === 'card') return `${t('你出了', 'You played')} ${card(x.card, t)}${x.p ? ` → ${who}` : ''}${x.errand ? ` → ${errandName(x.errand, t)}` : ''}${x.card === 'bet' ? (x.win ? t(' 押成', ' to pass') : t(' 押败', ' to fail')) : ''}`
  if (x.k === 'tip') return x.what === 'push' ? t(`打点内务府：办差 +${E.TIPS.push.add} 点（−${x.price} 两）`, `Tipped the household: errand +${E.TIPS.push.add} (−${x.price})`) : t(`打赏敬事房：翻牌子签 +${E.TIPS.lots.add}（−${x.price} 两）`, `Tipped the chamber: lots +${E.TIPS.lots.add} (−${x.price})`)
  if (x.k === 'buy') return t(`加抽到 ${card(x.card, t)}（−${E.BUY} 两）`, `Drew ${card(x.card, t)} (−${E.BUY})`)
  if (x.k === 'warded') return t(`${card(x.with, t)} 替你挡下了 ${card(x.card, t)}`, `${card(x.with, t)} blocked a ${card(x.card, t)}`)
  if (x.k === 'blocked') return t(`你的 ${card(x.card, t)} 被 ${card(x.with, t)} 挡住了`, `Your ${card(x.card, t)} was blocked by ${card(x.with, t)}`)
  if (x.k === 'robbed') return t(`有人偷走了你的 ${card(x.card, t)}`, `Someone stole your ${card(x.card, t)}`)
  if (x.k === 'took') return t(`你从 ${who} 手里偷到 ${card(x.card, t)}`, `You took ${card(x.card, t)} from ${who}`)
  if (x.k === 'burnt') return t(`走水烧掉了你的 ${card(x.card, t)}`, `The fire took your ${card(x.card, t)}`)
  if (x.k === 'torn') return t('有人挑拨，你的结盟散了', 'Discord broke your alliance')
  if (x.k === 'saved') return t('🏅 免死金牌救了你', '🏅 Your golden pardon saved you')
  if (x.k === 'spy') return t(`👂 ${who}：${DO[x.do][1]}，出了 ${x.v} 点，${x.card ? `出了「${E.CARDS[x.card].zh}」` : '没出牌'}`, `👂 ${who}: ${DO[x.do][2]}, gave ${x.v}, ${x.card ? `played ${E.CARDS[x.card].en}` : 'no card'}`)
  if (x.k === 'invite') return `${t(`你邀了 ${who}`, `You invited ${who}`)}${x.joined === true ? t('，对方答应了', ', accepted') : x.joined === false ? t('，没结成', ', turned down') : t('，等回复', ', waiting')}`
  return `🤝 ${t(`${who} 邀你结盟：`, `${who} invited you: `)}${x.joined ? t('你答应了', 'you accepted') : x.yes ? t('没结成', 'it did not take') : t('你婉拒了', 'you declined')}`
}

// what the whole table saw of the Empress and the open fights
function Public({ r, by, t }) {
  return <>
    {r.schemes > 0 && <div>🏹 {t(`暗中出手 ${r.schemes} 次`, `${r.schemes} schemes in the dark`)}</div>}
    {r.contests?.map((c, i) => <div key={i}>⚔️ {card(c.card, t)}：{nameOf(by, c.a)} {c.av} : {c.bv} {nameOf(by, c.b)}{c.winner ? t(` → ${nameOf(by, c.winner)} 胜`, ` → ${nameOf(by, c.winner)}`) : t(' → 平手', ' → a draw')}</div>)}
    {r.petition && r.petition.count > 0 && <div>📜 {r.petition.carried ? t(`联名废后成了（${r.petition.count}/${r.petition.need} 人）`, `The petition carried (${r.petition.count}/${r.petition.need})`) : t(`联名没成（${r.petition.count}/${r.petition.need}）：${names(by, r.petition.signers, t)}`, `The petition failed (${r.petition.count}/${r.petition.need}): ${names(by, r.petition.signers, t)}`)}</div>}
    {r.throne && <div>👑 {r.throne.knocks.length ? t(`皇后挨了 ${r.throne.knocks.length} 下（${r.throne.knocks.map((k) => KNOCK[k][0]).join('、')}）`, `The Empress took ${r.throne.knocks.length} blows (${r.throne.knocks.map((k) => KNOCK[k][1]).join(', ')})`) : t('皇后毫发无伤', 'The Empress is untouched')}{r.throne.knocks.length > 0 && r.throne.knocks.length < r.throne.need ? t(`，要 ${r.throne.need} 下才伤凤威`, `; ${r.throne.need} are needed to hurt her`) : ''}{r.throne.saved ? t('，免死金牌救了她', '; her pardon saved her') : ''}</div>}
    {r.dethroned && <div className="font-black">💥 {t(`${nameOf(by, r.dethroned.p)} 被废！`, `${nameOf(by, r.dethroned.p)} is dethroned!`)}</div>}
    {r.crowned && <div className="font-black">👑 {t(`${nameOf(by, r.crowned)} 封后！`, `${nameOf(by, r.crowned)} is crowned!`)}</div>}
  </>
}

// One card a day: what the table saw, then what only she knows.
function RoundCard({ u, r, notes, by, t }) {
  const mine = notes.filter((n) => n.round === r.round)
  const n = mine.find((x) => x.k === 'result')
  return <div className={`${panel} font-bold`}>
    <div className="font-black">{t(`第 ${r.round} 天`, `Day ${r.round}`)}{r.live && t('（今天）', ' (now)')}</div>
    {r.event && <div className="text-xs opacity-80">{eventText(r, by, t)}</div>}
    {r.seal && <div className="text-xs opacity-80">{sealText(r, by, t)}</div>}
    {r.tasks.map((x) => <div key={x.card}>{E.ERRANDS[x.card].icon} {errandName(x.card, t)}{u.advanced ? ` · ${t(E.TIERS[x.tier].zh, E.TIERS[x.tier].en)}` : ''}：{names(by, x.team, t) || t('还没人', 'nobody yet')}
      {!r.live && x.team.length > 0 && <span className="whitespace-nowrap"> {x.pass ? '✅' : '❌'} {x.total}/{x.need}</span>}</div>)}
    {r.hot && <div>🏵 {t(`翻牌子：${nameOf(by, r.hot)}`, `The Emperor picked ${nameOf(by, r.hot)}`)}</div>}
    {!r.live && <Public r={r} by={by} t={t} />}
    {mine.length > 0 && <div className="mt-1 rounded-lg border-2 border-[#e07b00] px-2 py-1">
      {n && <Outcome n={n} t={t} />}
      {mine.filter((x) => x.k !== 'result').map((x, i) => <div key={i} className="opacity-80">{secret(x, by, t)}</div>)}
    </div>}
  </div>
}

function History({ u, notes, by, t }) {
  const live = u.phase === 'pick' || u.phase === 'plan'
  const rounds = [...u.log].reverse()
  if (live) rounds.unshift({ round: u.round, live: true, event: u.event, eventData: u.eventData, seal: u.seal, tasks: u.tasks })
  return rounds.map((r) => <RoundCard key={r.round} u={u} r={r} notes={notes} by={by} t={t} />)
}

// who played what, told at the end
function Truth({ u, by, t, tv }) {
  const days = (u.truth || []).map((r) => {
    const lines = u.order.flatMap((p) => {
      const a = r.acts[p], out = []
      if (a.card && (!tv || E.CARDS[a.card.k].kind === 'scheme')) out.push(`${nameOf(by, p)} ${card(a.card.k, t)}${a.card.p ? `→${nameOf(by, a.card.p)}` : ''}`)
      if (a.sign) out.push(`${nameOf(by, p)} 📜`)
      return out
    })
    return { round: r.round, lines }
  }).filter((d) => d.lines.length)
  return <div className={`rounded-2xl bg-white/15 ${tv ? (u.order.length > 8 ? 'p-3 text-sm' : 'p-3 text-base') : 'p-2 text-sm'}`}>
    <div className="font-black">🤫 {t('暗中做过的事', 'What was done in the dark')}</div>
    {(tv ? days.slice(-8) : days).map((d) => <div key={d.round} className={tv ? 'truncate' : ''}><b>{t(`第 ${d.round} 天`, `Day ${d.round}`)}</b>：{d.lines.join(t('，', ', '))}</div>)}
  </div>
}

const winText = (u, by, t) => (u.rank[u.winner] === E.DOWAGER
  ? t(`${nameOf(by, u.winner)} 成为太后！`, `${nameOf(by, u.winner)} is now the Empress Dowager!`)
  : t(`${nameOf(by, u.winner)} 胜出！（到了最后一天）`, `${nameOf(by, u.winner)} wins on the last day!`))

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [peek, setPeek] = useState(false)
  const [, tick] = useState(0)
  useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(i) }, []) // the countdown
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players)
  const tip = phoneTip(u, m, me.pid, t)
  const secretive = m.friends.length > 0 || m.owed > 0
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
          {peek && secretive && <div className="text-sm">
            {m.owed > 0 && <div>{t(`暗功 +${m.owed} 明天到账`, `+${m.owed} favour arrives next day`)}</div>}
            {m.friends.length > 0 && <div>🤝 {names(by, m.friends, t)}{m.friendActs.map((x) => ` · ${nameOf(by, x.p)} ${DO[x.do][0]}${x.card ? E.CARDS[x.card].icon : ''}`)}</div>}
          </div>}
        </button>}
        <div className="text-center text-sm font-black">{t(`第 ${u.round} 天`, `Day ${u.round}`)} · {t(...PHASE[u.phase])} · {rankName(u.rank[me.pid], t)}{secretive ? ' 🙈' : ''} {u.deadline ? <span className="text-amber-300">⏱ {secs(u.deadline)}s</span> : null}</div>
        {u.empress && u.phase !== 'over' && u.empress !== me.pid && <div className="rounded-xl text-center text-sm font-black py-0.5" style={{ background: '#c8473a', color: '#fff' }}>👑 {nameOf(by, u.empress)} · {t('凤威', 'standing')} {dots(u.power, E.powerFor(u.order.length, u.advanced))} · {t(`守后 ${u.reign}/${E.REIGN} 天`, `${u.reign}/${E.REIGN} days`)}</div>}
        {tip && <div aria-live="polite" className="flex items-center gap-2 rounded-2xl px-2 py-1 text-center" style={{ background: '#ffe39a', color: '#24292e', border: '2px solid #24292e', textShadow: 'none' }}>
          <Sprite name={`harem-${Math.min(u.rank[me.pid], E.EMPRESS)}`} w={38} h={56} className="shrink-0" />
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
        <div className={`${panel} flex flex-wrap justify-center gap-x-3`}>{standings(u).map((p) => <span key={p} className="whitespace-nowrap"><Avatar a={by[p]?.avatar} size="1.3em" /> {nameOf(by, p)} <b>{rankName(u.rank[p], t)}</b> {u.merit[p]} 🎴{u.cards[p]}{u.confined === p ? ' ⛓️' : ''}</span>)}</div>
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
  const r = shown ? u.results : null
  const lines = []
  if (r?.dethroned) lines.push(t(`💥 ${nameOf(by, r.dethroned.p)} 被废！`, `💥 ${nameOf(by, r.dethroned.p)} is dethroned!`))
  if (r?.crowned) lines.push(t(`👑 ${nameOf(by, r.crowned)} 封后！全场对她`, `👑 ${nameOf(by, r.crowned)} is crowned: all against her`))
  if (r?.throne && !r.dethroned) lines.push(r.throne.knocks.length >= r.throne.need ? t(`👑 皇后凤威受损，剩 ${r.throne.power}`, `👑 The Empress is hurt: ${r.throne.power} left`) : t('👑 皇后今天稳住了', '👑 The Empress stands'))
  if (r?.petition?.count) lines.push(r.petition.carried ? t(`📜 联名成了（${r.petition.count} 人）`, `📜 The petition carried (${r.petition.count})`) : t(`📜 联名没成：${names(by, r.petition.signers, t)}`, `📜 Petition failed: ${names(by, r.petition.signers, t)}`))
  r?.contests.forEach((c) => lines.push(`${card(c.card, t)} ${nameOf(by, c.a)} ${c.av}:${c.bv} ${nameOf(by, c.b)}${c.winner ? ` → ${nameOf(by, c.winner)}` : ''}`))
  if (r?.schemes) lines.push(t(`🏹 暗中出手 ${r.schemes} 次`, `🏹 ${r.schemes} schemes`))
  const packed = u.order.length > 8
  return <>
    {u.empress && u.phase !== 'over' && <div aria-hidden className="absolute" style={{ left: 0, top: 0, width: 1280, height: 720, boxShadow: 'inset 0 0 90px 24px rgba(200,40,40,.65)', pointerEvents: 'none' }} />}
    <div className="absolute cute text-3xl" style={{ left: 40, top: 66, ...shadow }}>👑 {t(`第 ${u.round} 天`, `Day ${u.round}`)} · {t(...PHASE[u.phase])}{u.empress ? t(' · 凤位大战', ' · Battle for the throne') : u.round > E.paceOf(u.advanced).overtime ? t(' · 加时', ' · overtime') : ''}</div>
    <div className="absolute cute text-3xl" style={{ left: 700, top: 66, ...shadow }}>{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}{u.phase === 'plan' ? ` · ${u.done}/${u.order.length}` : ''}</div>

    {u.phase !== 'over' && <>
      <div className="absolute flex gap-4 justify-center" style={{ left: 40, top: 112, width: 890 }}>
        {u.tasks.map((x, k) => {
          const res = shown && u.results.tasks[k]
          return <div key={x.card} className="tvpanel p-2 text-center" style={{ width: u.tasks.length > 2 ? 286 : 389, height: 184 }}>
            <div className={`cute whitespace-nowrap ${t('text-2xl', 'text-base')}`}>{E.ERRANDS[x.card].icon} {errandName(x.card, t)}</div>
            {u.advanced && <div className="text-base opacity-70">{t(E.TIERS[x.tier].zh, E.TIERS[x.tier].en)}</div>}
            <div className="flex justify-center gap-1 mt-1" style={{ minHeight: 56 }}>{x.team.map((p) => <div key={p} className="text-center" style={{ width: x.team.length > 3 ? 62 : 70 }}><Avatar a={by[p]?.avatar} size={40} /><div className="text-xs font-black truncate">{u.empress === p ? '👑' : ''}{nameOf(by, p)}</div></div>)}</div>
            {res && res.team.length > 0
              ? <div className={`cute text-4xl pop ${res.pass ? 'text-emerald-300' : 'text-rose-300'}`}>{res.pass ? t('办成！', 'DONE') : t('办砸！', 'FAILED')} <span className="text-2xl">{res.total}/{res.need}</span></div>
              : <div className="cute text-2xl">{x.team.length ? t(`要 ${x.need} 点`, `needs ${x.need}`) : t(`${u.slots} 个名额`, `${u.slots} places`)}</div>}
          </div>
        })}
      </div>

      <div className="absolute flex flex-col items-center overflow-hidden text-center font-black leading-tight" style={{ left: 40, width: 890, top: 302, height: 128 }}>
        <div className={`rounded-full px-5 cute whitespace-nowrap shrink-0 ${t('text-3xl', 'text-xl')}`} style={{ background: '#ffe39a', color: '#24292e', border: '3px solid #24292e', paddingBlock: 2 }}>{tvTip(u, by, t)}</div>
        {r?.hot && <div className="cute text-2xl pop shrink-0" key={u.round} style={shadow}>🏵 {t(`皇上翻了 ${nameOf(by, r.hot)} 的牌子！恩宠 +${E.FAVOR.merit}`, `The Emperor turns ${nameOf(by, r.hot)}’s tablet! +${E.FAVOR.merit}`)}</div>}
        {lines.length > 0 && <div className="text-lg w-full shrink-0" style={shadow}>{lines.slice(0, 5).join('　')}</div>}
        {u.event && (!shown || u.event === 'doctor') && <div className="text-lg truncate w-full shrink-0" style={shadow}><Sprite name={`phx-${u.event}`} w={34} h={28} className="inline-block align-middle mr-1" />{eventText(u, by, t, true)}</div>}
        {u.seal && !shown && <div className="text-lg shrink-0" style={shadow}>{sealText(u, by, t)}</div>}
      </div>

      <div className="absolute tvpanel px-3 py-1 overflow-hidden" style={{ left: 945, width: 295, top: 112, height: 304 }}>
        <div className={`cute text-center ${packed ? 'text-lg leading-none' : 'text-xl'}`}>🏆 {t('恩宠榜', 'Favour board')}</div>
        {standings(u).map((p, i) => <div key={p} className="flex items-center gap-1 font-black leading-none" style={{ height: packed ? 26 : 33 }}>
          <span className="w-4 text-sm opacity-60">{i + 1}</span>
          <Avatar a={by[p]?.avatar} size={packed ? 24 : 28} />
          <span className="flex-1 min-w-0 truncate text-base">{nameOf(by, p)}</span>
          <span className="text-xs opacity-60 whitespace-nowrap">{t(E.RANKS[u.rank[p]].zh, E.RANKS[u.rank[p]].en.split(' ').pop())}</span>
          <span className="w-8 text-right font-black text-xl">{u.merit[p]}</span>
        </div>)}
      </div>

      <div className="absolute flex gap-1" style={{ left: 40, width: 1200, top: 438, height: 278 }}>
        {E.RANKS.slice(0, E.DOWAGER).map((rank, i) => {
          const here = u.order.filter((p) => u.rank[p] === i), crowd = here.length > 3, top = i === E.EMPRESS
          const jam = here.length > 6 // three to a row, or the last ones fall off the bottom
          return <div key={i} className="tvpanel flex-1 min-w-0 p-1 text-center overflow-hidden" style={{ marginTop: (E.EMPRESS - i) * 4, ...(top && u.empress && { boxShadow: '0 0 0 4px #e0a62b' }) }}>
            <div className="flex items-center gap-1 text-left">
              <Sprite name={`harem-${i}`} w={36} h={52} className="shrink-0" />
              <div className="flex-1 min-w-0 leading-tight">
                <div className="cute text-lg whitespace-nowrap">{t(rank.zh, rank.en.replace('Imperial Consort', 'Imperial').replace('Noble Consort', 'Noble C.'))}</div>
                <div className="text-xs font-black">{i === 0 ? t('起点', 'start') : top ? t(`守 ${E.REIGN} 天`, `${E.REIGN} days`) : t(`恩宠 ${E.needAt(i, u.round, u.advanced)}`, `favour ${E.needAt(i, u.round, u.advanced)}`)}</div>
              </div>
            </div>
            {i === E.TOP && <div className="text-xs font-black whitespace-nowrap">{t(`👑 ${E.needAt(E.EMPRESS, u.round, u.advanced)} 可封后`, `👑 ${E.needAt(E.EMPRESS, u.round, u.advanced)}: throne`)}</div>}
            {top && u.empress && <div className="cute text-xl text-rose-300">{dots(u.power, E.powerFor(u.order.length, u.advanced))}<div className="text-sm">{t(`${u.reign}/${E.REIGN} 天`, `${u.reign}/${E.REIGN}`)}</div></div>}
            <div className="flex flex-wrap justify-center gap-x-0.5">{here.map((p) => {
              const marks = `${moved[p] === true ? '⬆️' : moved[p] === false ? '⬇️' : ''}${u.hot === p ? '🏵' : ''}${u.confined === p ? '⛓️' : ''}`
              return <div key={p} className={`relative text-center ${moved[p] != null ? 'pop' : ''}`} style={{ width: jam ? 42 : crowd ? 44 : 52 }}>
                <Avatar a={by[p]?.avatar} size={jam ? 28 : crowd ? 30 : 38} style={jam ? { display: 'block', margin: '0 auto' } : undefined} />
                <div className={`font-black truncate ${jam ? 'text-[10px] leading-tight' : crowd ? 'text-[10px]' : 'text-xs'}`}>{nameOf(by, p)}</div>
                {jam
                  ? marks && <div className="absolute top-0 right-0 text-[10px] leading-none">{marks}</div>
                  : <div className="text-xs leading-none" style={{ minHeight: 12 }}>{marks}</div>}
              </div>
            })}</div>
          </div>
        })}
      </div>
    </>}

    {shown && u.results.hot && <div key={`favour-${u.round}`} aria-hidden className="absolute favour-show" style={{ left: 0, top: 0, width: 1280, height: 720, background: 'rgba(20,12,30,.6)', pointerEvents: 'none', perspective: 1200 }}>
      <div className="absolute favour-card" style={{ left: 450, top: 90, width: 380, height: 540 }}>
        <div className="favour-face rounded-[40px] flex flex-col items-center justify-center text-center" style={{ background: '#fff6dd', border: '10px solid #e0a62b', color: '#24292e' }}>
          <div className="cute text-4xl">🏵 {t('皇上翻牌子', 'The Emperor picks')}</div>
          <div className="flex items-end justify-center"><Avatar a={by[u.results.hot]?.avatar} size={170} /><Sprite name={`harem-${Math.min(u.rank[u.results.hot], E.DOWAGER)}`} w={110} h={170} /></div>
          <div className="cute text-5xl truncate max-w-full px-3">{nameOf(by, u.results.hot)}</div>
          <div className="cute text-3xl mt-3" style={{ color: '#b0413e' }}>{t(`恩宠 +${E.FAVOR.merit}`, `Favour +${E.FAVOR.merit}`)}</div>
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
        <div className="flex justify-center items-end">{u.winners.map((p) => <Avatar key={p} a={by[p]?.avatar} size={150} />)}<Sprite name={`harem-${u.rank[u.winner] === E.DOWAGER ? E.DOWAGER : E.EMPRESS}`} w={110} h={170} /></div>
        <div className="text-6xl mt-2">👑 {winText(u, by, t)}</div>
      </div>
      <div className="absolute overflow-hidden" style={{ left: packed ? 40 : 190, width: packed ? 1200 : 900, top: 420, maxHeight: 290 }}><Truth u={u} by={by} t={t} tv /></div>
    </>}
  </>
}

// Spoken by the TV: [zh, en] for the moment the game has just reached, or null.
export function narrate(u, by = {}) {
  if (u.phase === 'pick') {
    const e = u.event && E.CARDS[u.event]
    if (e) return [`第${u.round}天。${e.zh}！`, `Day ${u.round}. ${e.en}!`]
    if (u.empress) return [`第${u.round}天。全场对皇后！`, `Day ${u.round}. Everyone against the Empress!`]
    return [`第${u.round}天，请各位娘娘领差事。`, `Day ${u.round}. Ladies, choose your errands.`]
  }
  if (u.phase === 'plan') return ['各位娘娘，请暗中呈奏。', 'Now send your secret reports.']
  if (u.phase === 'reveal') {
    const r = u.results
    if (r.dethroned) { const who = by[r.dethroned.p]?.name || ''; return [`皇后${who}被废了！`, `Empress ${who} is dethroned!`] }
    if (r.crowned) { const who = by[r.crowned]?.name || ''; return [`${who}封后了！全场小心。`, `${who} is crowned Empress!`] }
    const done = r.tasks.filter((x) => x.team.length)
    const fails = done.filter((x) => !x.pass).length
    const who = by[r.hot]?.name
    const zhText = fails === 0 ? '差事全办成了。' : fails === done.length ? '差事全办砸了！' : `${fails}件差事办砸了。`
    const enText = fails === 0 ? 'Every errand is done.' : fails === done.length ? 'Every errand failed!' : `${fails} errand${fails > 1 ? 's' : ''} failed.`
    return [`${zhText}${who ? `皇上翻了${who}的牌子。` : ''}`, `${enText}${who ? ` The Emperor turns ${who}'s tablet.` : ''}`]
  }
  return null
}
