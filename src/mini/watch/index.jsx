import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, Who, R, RulesBox, TVPanel, PhoneTabs, ActionDock } from '../ui'
import { say } from '../../utils/voiceModerator'
import { useT } from '../../i18n'
import * as E from './engine'
import { CARDS, KINDS, KIND_KEYS, MONSTERS, MONSTER_KEYS, TIERS, CAP, GOAL, BIG, BIG_GOAL, BIG_SHOP } from './engine'

export const id = 'watch', icon = '🏮', zh = '妖灵守夜人', en = 'Spirit Night Watch', min = 2, max = 10
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

// ---- art ----
const ART = { coin: '🪙', power: '⚡', merit: '✨', lanternboy: '🏮', dogguard: '🐕', monk: '🔔', archer: '🏹', drummer: '🥁', firedancer: '🔥', tigercub: '🐯', swordmaiden: '🗡️', shadowfox: '🦊', stoneimp: '🪨', riverghost: '👻' }
const PAINTED = true
export function Art({ k, size = 40 }) {
  if (PAINTED) return <img src={`${import.meta.env?.BASE_URL || './'}assets/${id}/${k}.webp`} alt="" aria-hidden draggable={false} style={{ width: size, height: size, maxWidth: 'none', objectFit: 'contain', display: 'inline-block', verticalAlign: 'middle', flexShrink: 0 }} />
  return <span aria-hidden className="inline-flex items-center justify-center" style={{ width: size, height: size, fontSize: size * 0.82, lineHeight: 1, verticalAlign: 'middle', flexShrink: 0 }}>{ART[k]}</span>
}

const INK = '#24292e'
const PAPER = { background: '#faf6ec', color: INK, border: `3px solid ${INK}`, textShadow: 'none' }
const RES = { c: { k: 'coin', zh: '铜钱', en: 'coins', bg: '#ffd96a', radius: '50%' }, p: { k: 'power', zh: '灵力', en: 'power', bg: '#b9dcff', radius: '4px' }, m: { k: 'merit', zh: '功德', en: 'merit', bg: '#ffc2b8', radius: '50% 4px' } }
const DUTY = '#ffefc4', RESERVE = '#dcebf3'

// "铜钱+2 灵力+1" in words
const words = (x, t) => ['c', 'p', 'm'].filter((r) => x[r]).map((r) => `${t(RES[r].zh, RES[r].en)}${x[r] > 0 ? '+' : '−'}${Math.abs(x[r])}`).join(' ') || t('无', 'nothing')
// the same as small icon amounts
function Amounts({ x, size = 14, sign = false, wrap = false }) {
  return <span className={`inline-flex items-center gap-x-1 ${wrap ? 'flex-wrap justify-center leading-none' : 'whitespace-nowrap'}`}>{['c', 'p', 'm'].filter((r) => x[r]).map((r) => <span key={r} className="inline-flex items-center font-black" style={{ color: sign && x[r] < 0 ? '#c0392b' : 'inherit' }}><Art k={RES[r].k} size={size} />{sign && x[r] > 0 ? '+' : ''}{x[r]}</span>)}{!x.c && !x.p && !x.m && <span className="opacity-50">—</span>}</span>
}
// a number in the colour and shape of its resource, for the tight post cells
const Chip = ({ r, n, small, h = 18 }) => <span className="inline-flex items-center justify-center font-black" style={{ minWidth: small ? 14 : 18, height: h, padding: small ? 0 : '0 2px', fontSize: h < 18 ? 12 : 14, lineHeight: 1, background: RES[r].bg, color: INK, border: `1.5px solid ${INK}`, borderRadius: RES[r].radius }}>{n}</span>
const Chips = ({ x, h }) => {
  const has = ['c', 'p', 'm'].filter((r) => x[r])
  return <span className="inline-flex" style={{ gap: has.length > 2 ? 0 : 1 }}>{has.map((r) => <Chip key={r} r={r} n={x[r]} small={has.length > 2} h={h} />)}</span>
}

const kindName = (cid, t) => { const c = CARDS[cid], k = KINDS[c.kind]; return c.start ? t(`见习${k.zh}`, `Rookie ${k.en}`) : t(k.zh, k.en) }
const monName = (k, t) => t(MONSTERS[k].zh, MONSTERS[k].en)
const postsText = (posts, t) => (posts.length < 2 ? t(`总和岗 ${posts[0]}`, `total post ${posts[0]}`) : posts[0] === posts[1] ? t(`单岗 ${posts[0]}（对子，算两次）`, `post ${posts[0]} twice (doubles)`) : t(`单岗 ${posts[0]} 和 ${posts[1]}`, `posts ${posts[0]} and ${posts[1]}`))
const reserveSum = (post) => post.r.reduce((a, cid) => { const g = CARDS[cid].r; return { c: a.c + g.c, p: a.p + g.p, m: a.m + g.m } }, { c: 0, p: 0, m: 0 })

const PIPS = { 1: [[20, 20]], 2: [[11, 11], [29, 29]], 3: [[11, 11], [20, 20], [29, 29]], 4: [[11, 11], [29, 11], [11, 29], [29, 29]], 5: [[11, 11], [29, 11], [20, 20], [11, 29], [29, 29]], 6: [[11, 10], [29, 10], [11, 20], [29, 20], [11, 30], [29, 30]] }
const Die = ({ n, size = 56 }) => <svg viewBox="0 0 40 40" width={size} height={size}><rect x="1.5" y="1.5" width="37" height="37" rx="9" fill="#fffdf5" stroke={INK} strokeWidth="2.6" />{PIPS[n].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={n === 1 ? 5.5 : 3.6} fill={n === 1 || n === 4 ? '#c8473a' : INK} />)}</svg>

// ---- rules ----
function Lists() {
  const { t } = useT()
  const head = (zhh, enh) => <div className="cute text-xl mt-2" style={{ color: '#fdeec4' }}>{t(zhh, enh)}</div>
  const line = (cid) => {
    const c = CARDS[cid]
    return <div key={cid} className="rounded-xl px-2 py-1 leading-snug" style={{ background: 'rgba(255,255,255,.75)' }}>
      <b>{kindName(cid, t)} · {t(`${c.post} 号岗`, `post ${c.post}`)}</b> {c.start ? t('开局自带', 'starting guard') : t(`雇价 铜钱 ${c.cost}（共 ${c.copies} 张）`, `costs ${c.cost} coins (${c.copies} in the deck)`)}
      <div>{t('值守', 'On duty')}: {words(c.w, t)}　{t('后备', 'Reserve')}: {words(c.r, t)}</div>
    </div>
  }
  return (
    <div className="flex flex-col gap-2 text-sm">
      {head('见习守夜人（开局 12 个岗位上的人）', 'Rookies (on all 12 posts at the start)')}
      <div className="rounded-2xl p-2" style={PAPER}>
        <div><Art k="lanternboy" size={20} /> <b>{t('见习提灯童子', 'Rookie Lantern Boy')}</b>{t('：守 1、3、5、7、9、11 号岗。值守 铜钱+1；退到后备后 铜钱+1。', ': posts 1, 3, 5, 7, 9, 11. On duty 1 coin; in reserve 1 coin.')}</div>
        <div><Art k="dogguard" size={20} /> <b>{t('见习护院犬', 'Rookie Guard Dog')}</b>{t('：守 2、4、6、8、10、12 号岗。值守 灵力+1；退到后备后 灵力+1。', ': posts 2, 4, 6, 8, 10, 12. On duty 1 power; in reserve 1 power.')}</div>
      </div>
      {head('可以雇的守夜人（全部）', 'Every guard you can hire')}
      {KIND_KEYS.map((k) => (
        <div key={k} className="rounded-2xl p-2 flex flex-col gap-1" style={PAPER}>
          <div className="font-black flex items-center gap-1"><Art k={k} size={26} />{t(KINDS[k].zh, KINDS[k].en)} <span className="font-bold opacity-70">· {t(KINDS[k].zhd, KINDS[k].end)}</span></div>
          {E.CARD_KEYS.filter((cid) => CARDS[cid].kind === k && !CARDS[cid].start).sort((a, b) => CARDS[a].post - CARDS[b].post).map(line)}
        </div>
      ))}
      {head('妖怪（全部）', 'Every monster')}
      {TIERS.map((tier, i) => (
        <div key={i} className="rounded-2xl p-2 flex flex-col gap-1" style={PAPER}>
          <div className="font-black">{t(tier.zh, tier.en)}<span className="font-bold opacity-70">{t(`（每种 ${tier.copies} 张，场上总有 1 只）`, ` (${tier.copies} of each, always 1 on the table)`)}</span></div>
          {MONSTER_KEYS.filter((k) => MONSTERS[k].tier === i).map((k) => (
            <div key={k} className="flex items-center gap-2 rounded-xl px-2 py-1" style={{ background: 'rgba(255,255,255,.75)' }}>
              <Art k={MONSTERS[k].kind} size={24} />
              <div className="leading-snug"><b>{monName(k, t)}</b>{t(`：花 灵力 ${MONSTERS[k].cost}，得 功德 ${MONSTERS[k].m}${MONSTERS[k].c ? `、铜钱 ${MONSTERS[k].c}` : ''}`, `: spend ${MONSTERS[k].cost} power, get ${MONSTERS[k].m} merit${MONSTERS[k].c ? ` and ${MONSTERS[k].c} coins` : ''}`)}</div>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

export function Rules({ big }) {
  return (
    <RulesBox big={big}>
      <R k="目标 Goal">{`功德最多的人获胜。有人到 ${GOAL} 功德（${BIG} 人起是 ${BIG_GOAL}），本轮打完（每人回合数一样）就结算。 / Most merit wins. Once anyone reaches ${GOAL} (${BIG_GOAL} with ${BIG} or more players), finish the round so everyone has had equal turns.`}</R>
      <R k="开局 Setup">每人 12 个岗位（1 到 12 号），每岗一名见习守夜人；铜钱 2 枚，先手多 1 枚。 / Everyone has posts 1–12, one rookie on each, and 2 coins; the first player gets 1 extra.</R>
      <R k="掷骰 Roll">轮到你就掷 2 颗骰子。这一掷，所有人都有收入。 / On your turn, roll 2 dice. Everybody earns from every roll.</R>
      <R k="选岗 Pick">每个人各自选：用两颗骰子的两个单岗，或用点数总和的那一个岗。对子时单岗算两次。所以 1 号岗只能靠单颗骰子，7 到 12 号岗只能靠总和。如果一边样样不比另一边少，会自动替你选。 / Each player picks the two single posts or the one total post. Doubles pay that single post twice. So post 1 needs a single die and posts 7–12 need the total. If one side is at least as good in everything, it is picked for you.</R>
      <R k="值守和后备 Duty and reserve">掷骰的人拿所选岗位「值守」守夜人的奖励；其他人拿这些岗位后面所有「后备」的奖励。什么都拿不到就领 1 铜钱。 / The roller gets the on-duty guard's reward; everyone else gets every reserve standing behind those posts. Get nothing and you receive 1 coin.</R>
      <R k="雇人 Hire">收完钱后，掷骰的人可以花铜钱雇 1 名守夜人（场上 6 张：3 张小号岗 1–6，3 张大号岗 7–12）。新人站到他的号码岗上值守，原来那位退到后面当后备，从此别人掷骰时给你收入。后备越叠越多。雇走后立刻补一张。 / Then the roller may hire 1 of the 6 guards (3 for posts 1–6, 3 for posts 7–12). The newcomer takes that post; the old guard steps behind as a reserve and pays you on other people's rolls. Reserves stack. The row refills at once.</R>
      <R k="降妖 Monsters">同一回合还可以花灵力打 1 只妖（场上 3 只），得功德，有的还给铜钱；打掉后补一只同档的。雇人和降妖顺序随意，也可以都不做。 / The same turn you may also spend power to beat 1 of 3 monsters for merit and sometimes coins; a new one of the same size takes its place. Either order, both optional.</R>
      <R k="换人 Turnover">这回合没雇人的话，场上等得最久的那张守夜人离开，换一张新的。 / If nobody was hired this turn, the longest-waiting guard leaves the row and a new one arrives.</R>
      <R k="结束 End">{`最多 ${CAP} 轮。功德相同时，依次比：打过的妖更多、铜钱加灵力更多、座次靠后。 / At most ${CAP} rounds. Ties go to more monsters beaten, then more coins plus power, then the later seat.`}</R>
      <R k="大桌 Big tables">{`${BIG} 人起买东西限时缩短到 ${BIG_SHOP / 1000} 秒。 / With ${BIG} or more players the shopping clock is ${BIG_SHOP / 1000}s.`}</R>
      <R k="超时 Timeouts">掷骰和选岗超时会自动掷、自动选较好的一边；买东西超时会自动打得过的最强妖（不花铜钱）并结束回合。 / If time runs out the dice roll and the better pick is taken; when shopping, the best monster you can beat is beaten (no coins are spent) and the turn ends.</R>
      {big ? <R k="完整名单 Full list">每名守夜人和每只妖的价格与奖励，在手机上点「规则」查看。 / Every guard and monster is listed in Rules on your phone.</R> : <Lists />}
    </RulesBox>
  )
}

// ---- shared pieces ----
// what one history row was for
function reason(f, t) {
  if (f.k === 'watch') return t(`值守 ${postsText(f.posts, t)}`, `On duty, ${postsText(f.posts, t)}`)
  if (f.k === 'reserve') return t(`后备 ${postsText(f.posts, t)}`, `Reserve, ${postsText(f.posts, t)}`)
  if (f.k === 'alms') return t(`保底（${postsText(f.posts, t)}没收入）`, `Consolation (${postsText(f.posts, t)} paid nothing)`)
  if (f.k === 'hire') return t(`雇下 ${kindName(f.card, t)}（${CARDS[f.card].post} 号岗）`, `Hired ${kindName(f.card, t)} (post ${CARDS[f.card].post})`)
  return t(`降服 ${monName(f.mon, t)}`, `Beat ${monName(f.mon, t)}`)
}
const rowAmounts = (f) => ({ c: f.c, p: f.p, m: f.m })
const recent = (u) => [...u.ledger].reverse().filter((e) => e.rows.length)

// ---- phone ----
function MyHistory({ u, me, by, t }) {
  const rows = recent(u).flatMap((e) => [...e.rows].reverse().filter((f) => f.who === me).map((f) => ({ e, f })))
  return (
    <div className="rounded-2xl p-2 text-sm shrink-0" style={PAPER}>
      <div className="font-black">📒 {t('我的收支（最近 3 轮）', 'My gains and spends, last 3 rounds')}</div>
      <div>
        {rows.map(({ e, f }, i) => (
          <div key={i} className="py-0.5 leading-snug" style={{ borderTop: '1px solid rgba(36,41,46,.15)' }}>
            <span className="opacity-60">{t(`第${e.round}轮 · ${by[e.by]?.name}掷${e.dice ? ` ${e.dice[0]}+${e.dice[1]}` : ''}`, `R${e.round} · ${by[e.by]?.name} rolled${e.dice ? ` ${e.dice[0]}+${e.dice[1]}` : ''}`)}</span>
            <div className="flex justify-between gap-2"><span>{reason(f, t)}</span><b className="text-right">{words(rowAmounts(f), t)}</b></div>
          </div>
        ))}
        {!rows.length && <div className="opacity-60">{t('还没有收支', 'Nothing yet')}</div>}
      </div>
    </div>
  )
}

function GuardOption({ cid, u, me, t, can, turn, send }) {
  const c = CARDS[cid], post = u.posts[me][c.post - 1], short = c.cost - u.coins[me]
  return (
    <div className="rounded-2xl p-1.5 leading-tight shrink-0" style={{ ...PAPER, opacity: turn && !can ? 0.65 : 1 }}>
      <div className="flex items-center gap-2"><Art k={c.kind} size={28} /><div className="flex-1 font-black text-sm">{kindName(cid, t)} <span className="whitespace-nowrap opacity-70">· {t(`${c.post} 号岗`, `post ${c.post}`)}</span></div><div className="font-black whitespace-nowrap"><Art k="coin" size={18} />{c.cost}</div></div>
      <div className="flex gap-1 mt-1 text-xs">
        <div className="flex-1 rounded-lg px-1" style={{ background: DUTY }}>{t(`值守（你掷到）：${words(c.w, t)}`, `On duty (your roll): ${words(c.w, t)}`)}</div>
        <div className="flex-1 rounded-lg px-1" style={{ background: RESERVE }}>{t(`后备（别人掷到）：${words(c.r, t)}`, `Reserve (others' roll): ${words(c.r, t)}`)}</div>
      </div>
      <div className="text-[11px] mt-0.5 opacity-75">{t(`雇下后，现在的${kindName(post.g, t)}退到后备（${words(CARDS[post.g].r, t)}）`, `Your ${kindName(post.g, t)} moves to reserve (${words(CARDS[post.g].r, t)})`)}</div>
      {turn && <button disabled={!can} onClick={() => send({ a: 'hire', k: cid })} className="btn bg-emerald-500 w-full !py-1 mt-1 !text-sm">{can ? t(`花 ${c.cost} 铜钱雇下`, `Hire for ${c.cost} coins`) : u.did.hire ? t('本回合已雇过人', 'Already hired this turn') : t(`还差 ${short} 铜钱`, `${short} more coins needed`)}</button>}
    </div>
  )
}

function MonsterOption({ k, u, me, t, can, turn, send }) {
  const m = MONSTERS[k], short = m.cost - u.power[me]
  return (
    <div className="rounded-2xl p-1.5 leading-tight shrink-0" style={{ ...PAPER, opacity: turn && !can ? 0.65 : 1 }}>
      <div className="flex items-center gap-2"><Art k={m.kind} size={30} /><div className="flex-1"><div className="font-black text-sm">{monName(k, t)} <span className="text-xs opacity-60">{t(TIERS[m.tier].zh, TIERS[m.tier].en)}</span></div>
        <div className="text-xs">{t(`花 灵力 ${m.cost}，得 功德 ${m.m}${m.c ? `、铜钱 ${m.c}` : ''}`, `Spend ${m.cost} power: ${m.m} merit${m.c ? ` and ${m.c} coins` : ''}`)}</div></div></div>
      {turn && <button disabled={!can} onClick={() => send({ a: 'slay', k })} className="btn bg-amber-400 w-full !py-1 mt-1 !text-sm">{can ? t(`花 ${m.cost} 灵力降服它`, `Spend ${m.cost} power to beat it`) : u.did.slay ? t('本回合已降过妖', 'Already beat one this turn') : t(`还差 ${short} 灵力`, `${short} more power needed`)}</button>}
    </div>
  )
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [tab, setTab] = useState('hire')
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), pid = me.pid, mine = m.mine
  const shopping = mine && u.phase === 'shop'
  const opts = u.phase === 'pick' ? E.options(u, pid) : null
  const myPay = u.pay?.[pid]
  const used = u.pay && u.phase !== 'roll' ? u.pay[pid]?.posts || [] : []
  const pickButton = (v) => {
    const x = opts[v], on = m.picked === v
    return (
      <button key={v} onClick={() => send({ a: 'pick', v })} className="rounded-2xl p-2 text-left leading-tight" style={{ ...PAPER, background: on ? '#ffe39a' : '#fff', borderWidth: on ? 5 : 3 }}>
        <div className="font-black">{t('用', 'Use ')}{postsText(x.posts, t)}{on && ' ✅'} → {x.alms ? t('保底 铜钱+1', '1 consolation coin') : words(x, t)}</div>
        <div className="text-xs opacity-70">{x.posts.map((n) => `${n}: ${mine ? kindName(u.posts[pid][n - 1].g, t) : u.posts[pid][n - 1].r.map((cid) => kindName(cid, t)).join('、') || t('无后备', 'no reserve')}`).join('　')}</div>
      </button>
    )
  }
  const dice = u.dice && <div key={u.rollNo} className="flex justify-center items-center gap-3 die-toss">{u.dice.map((d, i) => <Die key={i} n={d} size={36} />)}<b className="text-2xl">= {u.dice[0] + u.dice[1]}</b></div>
  // what this player can do right now pops up at the bottom
  const actions = opts && m.choose ? <ActionDock key={`pick${u.rollNo}`}>
    <div className="font-black text-center leading-tight">{t(`选一边收钱（你拿${mine ? '值守' : '后备'}奖励）`, `Choose one (you collect ${mine ? 'on-duty' : 'reserve'} rewards)`)}</div>
    {dice}
    {pickButton('pair')}{pickButton('sum')}
  </ActionDock>
    : mine && u.phase === 'roll' ? <ActionDock key="roll">
      <div className="cute text-lg text-center leading-tight">{t('轮到你了！', 'Your turn!')}</div>
      <button onClick={() => send({ a: 'roll' })} className="btn bg-rose-500 !py-4">🎲🎲 {t('掷骰子（所有人都有收入）', 'Roll (everyone earns)')}</button>
    </ActionDock>
      : shopping ? <ActionDock key="shop">
        <button onClick={() => send({ a: 'done' })} className="btn bg-white !py-2 !text-base">{t('结束我的回合（不再买）', 'End my turn')}</button>
      </ActionDock>
        : null
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="shrink-0 px-2 py-1.5 flex justify-between items-center gap-1 font-black text-white" style={{ background: '#1d4d52', boxShadow: '0 4px 8px rgba(0,0,0,.3)' }}>
        {[['coin', u.coins[pid], t('铜钱', 'Coins')], ['power', u.power[pid], t('灵力', 'Power')], ['merit', `${u.merit[pid]}/${u.goal}`, t('功德', 'Merit')]].map(([k, v, label]) => (
          <span key={k} className="flex-1 rounded-2xl py-0.5 text-center leading-none" style={{ background: '#ffe39a', color: INK, border: `2px solid ${INK}`, textShadow: 'none' }}>
            <span className="text-xs">{label} </span><span className="text-lg whitespace-nowrap"><Art k={k} size={16} />{v}</span>
          </span>
        ))}
        <span className="text-amber-300 text-sm whitespace-nowrap w-11 text-right">{u.deadline && u.phase !== 'over' ? `⏱${secs(u.deadline)}` : ''}</span>
      </div>
      <div className="flex-1 min-h-0 overflow-auto p-2 flex flex-col gap-2">
        {u.phase === 'over'
          ? <div className="rounded-2xl p-3 text-center cute text-2xl pop shrink-0" style={PAPER}>🏆 <Who p={by[u.winner]} /> {t(`以 ${u.merit[u.winner]} 功德获胜！`, `wins with ${u.merit[u.winner]} merit!`)}</div>
          : !mine && <div className="text-center text-sm font-black opacity-90">{t('现在是', 'Turn:')} <Who p={by[u.turn]} /> · {t(`第 ${u.round} 轮`, `round ${u.round}`)}</div>}
        {u.lastRound && u.phase !== 'over' && <div className="rounded-2xl p-1.5 text-center font-black text-sm shrink-0" style={{ ...PAPER, background: '#ffc2b8' }}>{t('最后一轮！本轮打完就结算。', 'Last round! The game ends after it.')}</div>}

        {!(opts && m.choose) && dice}
        {opts && !m.choose && <div className="text-center text-sm font-black">{E.obvious(u, pid) ? t('亮着的一边样样不比另一边差，已自动替你选。', 'The lit side is at least as good in everything, so it was picked for you.') : t('已定好，等其他人…', 'Locked in. Waiting for the others…')}</div>}
        {myPay && u.phase !== 'roll' && <div className="rounded-2xl p-1.5 text-center leading-tight text-sm shrink-0" style={{ ...PAPER, background: '#e3f4e8' }}>
          <span className="font-black">{t('这一掷你得到', 'This roll you got')} {words(myPay, t)}</span> · {reason({ k: myPay.alms ? 'alms' : u.turn === pid ? 'watch' : 'reserve', posts: myPay.posts }, t)}
        </div>}

        <PhoneTabs value={tab} onChange={setTab} tabs={[['hire', t('🏮 雇人', '🏮 Hire')], ['slay', t('👻 降妖', '👻 Hunt')], ['posts', t('🛡️ 岗位', '🛡️ Posts')], ['log', t('📒 记录', '📒 Log')]]} />

        {tab === 'hire' && <>
          <div className="font-black text-sm">{shopping ? t('雇守夜人（本回合最多 1 名）', 'Hire a guard (1 per turn)') : t('可雇的守夜人（轮到你才能雇）', 'Guards for hire (on your turn)')}</div>
          {[...u.row.low, ...u.row.high].map((cid, i) => <GuardOption key={cid + i} cid={cid} u={u} me={pid} t={t} turn={shopping} can={shopping && m.hireable.includes(cid)} send={send} />)}
        </>}
        {tab === 'slay' && <>
          <div className="font-black text-sm">{shopping ? t('降妖（本回合最多 1 只）', 'Beat a monster (1 per turn)') : t('场上的妖怪', 'Monsters on the table')}</div>
          {u.monsters.map((k) => <MonsterOption key={k} k={k} u={u} me={pid} t={t} turn={shopping} can={shopping && m.slayable.includes(k)} send={send} />)}
        </>}
        {tab === 'posts' && <div className="grid grid-cols-2 gap-1 shrink-0">
          {u.posts[pid].map((post, i) => (
            <div key={i} className="rounded-xl p-1.5 text-xs leading-snug" style={{ ...PAPER, borderWidth: used.includes(i + 1) ? 4 : 2, borderColor: used.includes(i + 1) ? '#e07b00' : INK }}>
              <div className="flex items-center gap-1 font-black text-sm"><span className="rounded-md px-1" style={{ background: INK, color: '#fff' }}>{i + 1}</span><Art k={CARDS[post.g].kind} size={20} /><span>{kindName(post.g, t)}</span></div>
              <div>{t('值守', 'Duty')}: {words(CARDS[post.g].w, t)}</div>
              <div className="opacity-75">{post.r.length ? `${t(`后备 ${post.r.length} 人`, `Reserve ${post.r.length}`)}: ${words(reserveSum(post), t)}` : t('后备：还没有', 'Reserve: none')}</div>
            </div>
          ))}
        </div>}
        {tab === 'log' && <>
          <div className="rounded-2xl p-2 text-sm shrink-0" style={PAPER}>
            {u.order.map((p) => <div key={p} className="flex justify-between gap-2"><span className="truncate"><Who p={by[p]} /></span><b className="whitespace-nowrap">{t('功德', 'Merit')} {u.merit[p]} · {t('铜钱', 'Coins')} {u.coins[p]} · {t('灵力', 'Power')} {u.power[p]}</b></div>)}
          </div>
          <MyHistory u={u} me={pid} by={by} t={t} />
        </>}
      </div>
      {actions}
    </div>
  )
}

// ---- TV ----
function useCalls(u, name) {
  const last = useRef(u.events.at(-1)?.seq || 0)
  useEffect(() => {
    const zhT = (a) => a, enT = (_, b) => b
    for (const e of u.events) {
      if (e.seq <= last.current) continue
      last.current = e.seq
      const who = e.pid ? name(e.pid) : ''
      if (e.k === 'roll') say(`${who}掷出${e.dice[0]}和${e.dice[1]}`, `${who} rolls ${e.dice[0]} and ${e.dice[1]}`)
      else if (e.k === 'hire') say(`${who}雇下${kindName(e.card, zhT)}守${CARDS[e.card].post}号岗`, `${who} hires a ${kindName(e.card, enT)} for post ${CARDS[e.card].post}`, { priority: 1 })
      else if (e.k === 'slay') say(`${who}降服了${monName(e.mon, zhT)}，功德加${MONSTERS[e.mon].m}`, `${who} beats the ${monName(e.mon, enT)}, plus ${MONSTERS[e.mon].m} merit`, { priority: 1 })
      else if (e.k === 'last') say(`${who}功德圆满，最后一轮！`, `${who} reached the goal. Last round!`, { priority: 2 })
      else if (e.k === 'win') say(`${who}当上了守夜总管！`, `${who} is the new Night Warden!`, { priority: 2 })
    }
  }, [u.events, name])
}

const LEFT = 16, WIDE = 902, TOP = 66, ROWS_TOP = 400, ROWS_H = 312
// seven or more players: shorter cards on top, taller space for the boards
const BIG_MID = 204, BIG_HEAD = 304, BIG_ROWS_TOP = 322, BIG_ROWS_H = 390, NAME_THIN = 150

function GuardCard({ cid, u, t, short = false }) {
  const c = CARDS[cid], can = u.phase === 'shop' && !u.did.hire && u.coins[u.turn] >= c.cost
  const art = <Art k={c.kind} size={short ? 40 : 58} />
  const kind = <div className={`font-black ${short ? 'text-sm leading-tight' : 'text-base whitespace-nowrap'}`}>{t(KINDS[c.kind].zh, KINDS[c.kind].en)}</div>
  return (
    <div className="no-outline rounded-2xl flex flex-col items-center justify-between text-center leading-tight px-1 py-1" style={{ ...PAPER, width: 145, height: short ? 134 : 174, background: c.post <= 6 ? '#fdf1d0' : '#f3e2f4', borderColor: can ? '#e07b00' : INK, boxShadow: can ? '0 0 10px 3px #f6c667' : '0 3px 0 rgba(36,41,46,.35)' }}>
      <div className="flex justify-between items-center w-full font-black text-base"><span className="rounded-md px-1.5" style={{ background: INK, color: '#fff' }}>{t(`${c.post}号岗`, `Post ${c.post}`)}</span><span className="whitespace-nowrap"><Art k="coin" size={18} />{c.cost}</span></div>
      {short ? <div className="flex items-center justify-center gap-1">{art}{kind}</div> : <>{art}{kind}</>}
      <div className="w-full rounded-lg text-sm font-black flex justify-center items-center gap-1" style={{ background: DUTY, height: 22 }}>{t('值守', 'Duty')} <Amounts x={c.w} /></div>
      <div className="w-full rounded-lg text-sm font-black flex justify-center items-center gap-1" style={{ background: RESERVE, height: 22 }}>{t('后备', 'Spare')} <Amounts x={c.r} /></div>
    </div>
  )
}

function MonsterCard({ k, u, t, short = false }) {
  const m = MONSTERS[k], can = u.phase === 'shop' && !u.did.slay && u.power[u.turn] >= m.cost
  return (
    <div className="no-outline rounded-2xl flex flex-col items-center justify-between text-center leading-tight p-1" style={{ ...PAPER, width: 138, height: short ? 98 : 144, background: '#e5eee0', borderColor: can ? '#e07b00' : INK, boxShadow: can ? '0 0 10px 3px #f6c667' : '0 3px 0 rgba(36,41,46,.35)' }}>
      {short ? <>
        <div className="font-black text-sm whitespace-nowrap">{t(m.zh, m.en)}</div>
        <div className="flex items-center justify-center gap-2 font-black text-base"><Art k={m.kind} size={36} /><span className="whitespace-nowrap"><Art k="power" size={18} />{m.cost}</span></div>
      </> : <>
        <div className="flex justify-between w-full font-black text-sm"><span className="opacity-60">{t(TIERS[m.tier].zh, TIERS[m.tier].en)}</span><span className="whitespace-nowrap"><Art k="power" size={16} />{m.cost}</span></div>
        <Art k={m.kind} size={52} />
        <div className="font-black text-sm whitespace-nowrap">{t(m.zh, m.en)}</div>
      </>}
      <div className="text-sm font-black flex gap-1 items-center justify-center">{t('得', 'Gain')} <Amounts x={{ c: m.c, p: 0, m: m.m }} size={16} sign /></div>
    </div>
  )
}

// one player's watch: the guard on every post, and under it what that post would pay them this turn
function Board({ p, u, by, t, h }) {
  const active = u.turn === p && u.phase !== 'over'
  const paid = u.pay?.[p], fresh = paid && u.phase !== 'roll'
  const thin = u.order.length >= BIG
  const chip = thin && h < 40 ? 15 : 18
  const art = thin ? Math.min(28, h - 6 - chip) : Math.min(28, Math.max(18, h - 30))
  return (
    <div className="no-outline rounded-2xl flex items-center gap-1 px-1" style={{ ...PAPER, width: WIDE, height: h, borderColor: active ? '#e07b00' : INK, borderWidth: active && !thin ? 4 : 2, background: active ? '#fff3cf' : '#faf6ec' }}>
      <div className="flex items-center gap-1 shrink-0" style={{ width: thin ? NAME_THIN : 164 }}>
        <Avatar a={by[p]?.avatar} size={Math.min(44, h - 8)} />
        <div className={`flex-1 min-w-0 ${thin ? 'leading-none' : 'leading-tight'}`}>
          <div className={`font-black truncate ${thin ? 'text-sm' : 'text-base'}`} style={thin ? { lineHeight: '17px' } : undefined}>{by[p]?.name}</div>
          <div className={`flex gap-1 font-black whitespace-nowrap ${thin ? 'text-xs' : 'text-sm'}`}>{[['coin', u.coins[p]], ['power', u.power[p]], ['merit', u.merit[p]]].map(([k, v]) => <span key={k} className="inline-flex items-center"><Art k={k} size={14} />{v}</span>)}</div>
        </div>
      </div>
      {u.posts[p].map((post, i) => {
        const hit = fresh ? paid.posts.filter((n) => n === i + 1).length : 0
        const x = active ? CARDS[post.g].w : reserveSum(post)
        return (
          <div key={i} className="relative rounded-lg flex flex-col items-center justify-center shrink-0 overflow-hidden" style={{ width: 49, height: thin ? h - 4 : h - 8, background: hit ? '#ffd166' : active ? DUTY : post.r.length ? RESERVE : '#efe9da', border: `${thin && !hit ? 1 : 2}px solid ${hit ? '#e07b00' : 'rgba(36,41,46,.35)'}`, boxShadow: hit ? '0 0 8px 2px #f6a93a' : 'none' }}>
            <div className="flex items-center font-black text-sm leading-none">{!thin && <span>{i + 1}</span>}<Art k={CARDS[post.g].kind} size={hit && thin ? art - 2 : art} /></div>
            <div className="flex items-center justify-center leading-none" style={{ minHeight: chip }}><Chips x={x} h={chip} /></div>
            {hit > 1 && <b className="absolute top-0 right-0 rounded-bl px-0.5 text-sm leading-none" style={{ background: INK, color: '#fff' }}>×2</b>}
          </div>
        )
      })}
      <div className={`flex-1 min-w-0 text-center leading-tight ${thin ? 'text-sm' : ''}`}>
        {u.phase === 'pick' ? <span className="font-black text-sm">{u.decided.includes(p) ? t('✅ 已定', '✅ Ready') : t('🤔 在选', '🤔 Picking')}</span>
          : paid ? <div style={{ opacity: fresh ? 1 : 0.5 }}><Amounts x={paid} size={thin ? 13 : 15} sign wrap />{h >= 56 && <div className="text-sm">{paid.alms ? t('保底', 'alms') : t(`岗 ${paid.posts.join('+')}`, `post ${paid.posts.join('+')}`)}</div>}</div>
            : null}
      </div>
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), n = u.order.length
  useCalls(u, name)
  const big = n >= BIG, rowGap = big ? 2 : 3
  const rowH = Math.min(big ? 52 : 92, Math.floor(((big ? BIG_ROWS_H : ROWS_H) - (n - 1) * rowGap) / n))
  const rolled = u.phase !== 'roll' && u.dice ? [u.dice[0], u.dice[1], u.dice[0] + u.dice[1]] : []
  // the last things that happened this turn, newest last
  const news = [...u.events].reverse().filter((e) => ['hire', 'slay', 'last', 'leave'].includes(e.k)).slice(0, 2).reverse()
  const newsLine = (e) => e.k === 'hire' ? t(`${name(e.pid)} 雇下${kindName(e.card, t)}守 ${CARDS[e.card].post} 号岗`, `${name(e.pid)} hired ${kindName(e.card, t)} for post ${CARDS[e.card].post}`)
    : e.k === 'slay' ? t(`${name(e.pid)} 降服${monName(e.mon, t)}，功德+${MONSTERS[e.mon].m}`, `${name(e.pid)} beat ${monName(e.mon, t)}, +${MONSTERS[e.mon].m} merit`)
      : e.k === 'last' ? t(`${name(e.pid)} 达到目标，最后一轮！`, `${name(e.pid)} hit the goal: last round!`)
        : t(`${kindName(e.card, t)}等不到人，走了`, `${kindName(e.card, t)} left the row`)
  return (
    <>
      <div className="absolute flex justify-between" style={{ left: LEFT, top: TOP, width: WIDE }}>
        {[...u.row.low, ...u.row.high].map((cid, i) => <GuardCard key={cid + i} cid={cid} u={u} t={t} short={big} />)}
      </div>

      <div className="absolute flex justify-between" style={{ left: LEFT, top: big ? BIG_MID : 248, width: 430 }}>
        {u.monsters.map((k, i) => <MonsterCard key={k + i} k={k} u={u} t={t} short={big} />)}
      </div>

      <div className="absolute flex flex-col items-center justify-center text-center leading-tight rounded-2xl px-2" style={{ left: 458, top: big ? BIG_MID : 248, width: WIDE + LEFT - 458, height: big ? 98 : 144, background: '#24365a', color: '#fff', border: '3px solid #f4c95d' }}>
        {u.phase === 'over' ? <div className={`cute pop ${big ? 'text-3xl' : 'text-4xl'}`}>🏆 {name(u.winner)} {t('获胜！', 'wins!')}<div className="text-2xl mt-1">{t(`功德 ${u.merit[u.winner]}`, `${u.merit[u.winner]} merit`)}</div></div> : <>
          <div className="cute text-xl whitespace-nowrap">{u.lastRound ? t('最后一轮 · ', 'Last round · ') : ''}{t('轮到', 'Turn:')} {name(u.turn)} ⏱ {secs(u.deadline)}</div>
          {u.phase !== 'roll' && u.dice ? <>
            <div key={u.rollNo} className="die-toss flex items-center gap-2">{u.dice.map((d, i) => <Die key={i} n={d} size={big ? 32 : 46} />)}<span className={`cute ml-2 ${big ? 'text-xl' : 'text-2xl'}`}>{t(`单岗 ${u.dice[0]}、${u.dice[1]}　或　总和 ${u.dice[0] + u.dice[1]}`, `${u.dice[0]} & ${u.dice[1]}  or  ${u.dice[0] + u.dice[1]}`)}</span></div>
            {!(big && u.phase === 'shop' && news.length) && <div className={`font-black text-amber-300 ${big ? 'text-sm' : 'text-base'}`}>{u.phase === 'pick' ? t('大家在手机上选岗位！', 'Everyone: pick your posts!') : t(`${name(u.turn)} 正在雇人 / 降妖…`, `${name(u.turn)} is hiring and hunting…`)}</div>}
          </> : <div className={`cute ${big ? 'text-2xl' : 'text-4xl py-2'}`}>🎲 {t('掷骰子！', 'Roll!')}</div>}
          {u.phase !== 'pick' && (big ? news.slice(-1) : news).map((e) => <div key={e.seq} className="text-sm truncate max-w-full">{newsLine(e)}</div>)}
        </>}
      </div>

      {big && <div className="absolute flex gap-1" style={{ left: LEFT + 6 + NAME_THIN + 4, top: BIG_HEAD }}>
        {Array.from({ length: 12 }, (_, i) => <b key={i} className="no-outline text-center text-sm rounded" style={{ width: 49, height: 16, lineHeight: '16px', background: rolled.includes(i + 1) ? '#ffd166' : '#24292e', color: rolled.includes(i + 1) ? INK : '#fff', textShadow: 'none' }}>{i + 1}</b>)}
      </div>}

      <div className="absolute flex flex-col" style={{ left: LEFT, top: big ? BIG_ROWS_TOP : ROWS_TOP, gap: rowGap }}>
        {u.order.map((p) => <Board key={p} p={p} u={u} by={by} t={t} h={rowH} />)}
      </div>

      <TVPanel tall>
        <div className="cute text-2xl">🏮 {t('妖灵守夜人', 'Spirit Night Watch')}</div>
        <div className="text-sm mb-1">{t(`第 ${u.round} 轮 · 先到 ${u.goal} 功德进入最后一轮`, `Round ${u.round} · ${u.goal} merit starts the last round`)}</div>
        <div className={big ? 'grid grid-cols-2 gap-x-3' : ''}>
          {[...u.order].sort((a, b) => u.merit[b] - u.merit[a]).map((p) => <div key={p} className={`flex items-center min-w-0 leading-7 ${big ? 'gap-1 text-base' : 'gap-2 text-lg'}`}><Avatar a={by[p]?.avatar} size={big ? 24 : 26} /><b className="flex-1 truncate">{by[p]?.name}</b><b className="whitespace-nowrap">{big ? <><Art k="merit" size={14} />{u.merit[p]}</> : <>{t('功德', 'Merit')} {u.merit[p]}</>}</b></div>)}
        </div>
        <div className="flex items-center gap-1 text-sm my-1 flex-wrap">{Object.entries(RES).map(([r, x]) => <span key={r} className="inline-flex items-center gap-0.5"><Chip r={r} n="1" />{t(x.zh, x.en)}</span>)}</div>
        <div className="text-sm leading-snug mb-1">{t('下排数字：掷骰人看值守，其他人看后备', 'Row numbers: roller sees duty, others see reserves')}</div>
        <div className="font-black text-base">{t('刚刚的收支', 'Latest gains and spends')}</div>
        <div className="flex flex-col gap-1">
          {recent(u).slice(0, big ? 2 : n > 4 ? 3 : 4).map((e) => (
            <div key={`${e.round}-${e.by}`} className="text-sm leading-5" style={{ borderTop: '1px solid rgba(36,41,46,.18)' }}>
              <b className="opacity-70">{t(`第${e.round}轮`, `R${e.round}`)} {by[e.by]?.name}{e.dice && ` 🎲${e.dice[0]}+${e.dice[1]}`}</b>
              {e.rows.filter((f) => f.k === 'hire' || f.k === 'slay').map((f, i) => <div key={i}>{reason(f, t)} <Amounts x={rowAmounts(f)} sign /></div>)}
              <div className="flex flex-wrap gap-x-2">{e.rows.filter((f) => f.k !== 'hire' && f.k !== 'slay').map((f) => <span key={f.who} className="inline-flex items-center gap-0.5"><Avatar a={by[f.who]?.avatar} size={16} /><Amounts x={rowAmounts(f)} sign /></span>)}</div>
            </div>
          ))}
          {!recent(u).length && <div className="opacity-60">—</div>}
        </div>
      </TVPanel>
    </>
  )
}
