/** @jsxImportSource ../../emoji */
import { useEffect, useState } from 'react'
import { useT } from '../../i18n'
import { Avatar } from '../../components/art/Avatars'
import { Sprite } from '../../components/art/Art'
import * as E from './engine'
import { secs, byIdOf, Spectator, RulesBox, R, ActionDock, Hold } from '../ui'

export const id = 'court', icon = '🏯', zh = '金銮晨会', en = 'Morning Court', min = 4, max = 10
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

export const ROLE = {
  chancellor: ['📜', '宰相', 'Chancellor', '可密查一位官员昨天真实出了几点。', 'You may secretly check what an official really gave yesterday.'],
  eunuch: ['🏮', '太监', 'Eunuch', '每晚盯一位官员，看到 TA 点了哪座门。', 'Each night watch one official and see which gate they tap.'],
  civil: ['🖌️', '文臣', 'Scholar', '办国库、民心的差事多 1 点。', '+1 point on treasury and morale work.'],
  martial: ['⚔️', '武臣', 'General', '办军力的差事多 1 点。', '+1 point on army work.'],
}
export const STAT = { gold: ['💰', '国库', 'Treasury'], army: ['🛡️', '军力', 'Army'], heart: ['🏮', '民心', 'Morale'] }
export const GATE = { gold: ['🌾', '粮仓', 'Granary'], army: ['🧱', '北门', 'North Gate'], heart: ['🧺', '市集', 'Market'] }
const PHASE = { court: ['晨会', 'Morning court'], vote: ['表决', 'The vote'], task: ['办差', 'At work'], result: ['回奏', 'Reports'], night: ['入夜', 'Night'], news: ['夜报', 'Night report'], over: ['终局', 'The end'] }

const statName = (k, t) => t(STAT[k][1], STAT[k][2])
const gateName = (k, t) => t(GATE[k][1], GATE[k][2])
const roleName = (r, t) => t(ROLE[r][1], ROLE[r][2])
const cardName = (c, t) => t(E.CARDS[c].zh, E.CARDS[c].en)
const nameOf = (by, p) => by[p]?.name || '?'
const names = (by, list, t) => list.map((p) => nameOf(by, p)).join(t('、', ', '))
export const bulletinText = (k, t) => (k ? t(`急报 · ${E.BULLETINS[k][1]}：${E.BULLETINS[k][3]}`, `News · ${E.BULLETINS[k][2]}: ${E.BULLETINS[k][4]}`) : '')

export function claimText(c, by, t) {
  if (c.k === 'gave') return t(`「${E.CARDS[c.card].zh}」我出了 ${c.v} 点`, `I gave ${c.v} on “${E.CARDS[c.card].en}”`)
  if (c.k === 'guard') return t(`昨夜我守了${GATE[c.gate][1]}`, `I guarded the ${GATE[c.gate][2]}`)
  if (c.k === 'blame') return t(`我弹劾 ${nameOf(by, c.p)}！`, `I accuse ${nameOf(by, c.p)}!`)
  return t(`查得 ${nameOf(by, c.p)} 办「${E.CARDS[c.card].zh}」出了 ${c.v} 点`, `I checked: ${nameOf(by, c.p)} gave ${c.v} on “${E.CARDS[c.card].en}”`)
}
// nine or ten narrow cards on the TV have room for one short line per thing said
export function claimShort(c, by, t) {
  const icon = c.card && STAT[E.CARDS[c.card].stat][0]
  if (c.k === 'gave') return `${icon} ${t(`出 ${c.v} 点`, `gave ${c.v}`)}`
  if (c.k === 'guard') return `🔔 ${t('守', '')}${gateName(c.gate, t)}`
  if (c.k === 'blame') return `☝️ ${nameOf(by, c.p)}`
  return `📜 ${icon}${c.v} ${nameOf(by, c.p)}`
}
export function newsText(n, t) {
  if (!n) return ''
  if (n.kind === 'quiet') return t('昨夜平安，敌军未动。', 'A quiet night. The enemy did not move.')
  if (n.kind === 'guarded') return t(`敌军夜袭${GATE[n.gate][1]}，更夫守住了！`, `The enemy struck the ${GATE[n.gate][2]} and the watch held!`)
  return t(`${GATE[n.gate][1]}失守！${STAT[n.gate][1]} -1，敌军${n.worse ? ' +2' : '逼近'}。`, `The ${GATE[n.gate][2]} fell! ${STAT[n.gate][2]} -1 and the enemy ${n.worse ? 'rises by 2' : 'draws near'}.`)
}
export function whyText(u, by, t) {
  if (u.why === 'caught') return t(`朝堂定罪 ${nameOf(by, u.accused)}，果然是内奸！`, `The court convicted ${nameOf(by, u.accused)}, a true traitor!`)
  if (u.why === 'wrong') return t(`朝堂错判了 ${nameOf(by, u.accused)}，忠良蒙冤。`, `The court convicted ${nameOf(by, u.accused)}, who was loyal.`)
  if (u.why === 'collapse') return t('朝廷有一项耗尽，天下大乱。', 'The realm ran dry and fell into chaos.')
  if (u.why === 'invasion') return t('敌军兵临城下。', 'The enemy reached the walls.')
  return t('熬过了期限，朝廷稳住了！', 'The court held out. It stands!')
}
// who said a number that was not true, and what each traitor really did, for the post-game argument
export function recap(u) {
  const logs = [...(u.claimLog || [])]
  if (!logs.some((l) => l.day === u.day)) logs.push({ day: u.day, claims: u.claims })
  return (u.truth || []).map((d) => {
    const said = logs.find((l) => l.day === d.day + 1)?.claims || []
    const lies = said.filter((c) => c.k === 'gave' && d.given[c.pid]?.some((g) => g.k === c.task && g.v !== c.v)).map((c) => ({ pid: c.pid, said: c.v, was: d.given[c.pid].find((g) => g.k === c.task).v }))
    const sabotage = Object.entries(d.given).flatMap(([pid, list]) => list.filter((g) => g.sab).map((g) => ({ pid, card: g.card })))
    return { day: d.day, lies, sabotage, raid: d.raid, picks: d.picks }
  })
}

export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="目标 Goal">朝廷撑过 7 天（4 人局 8 天），或投票定罪抓到任何一名内奸就赢。国库、军力、民心任一归零，敌军满 3，或定错人，内奸赢。 / The court wins by lasting 7 days (8 with four) or convicting any traitor. The traitors win if a stat hits 0, the enemy meter reaches 3, or the court convicts the wrong person.</R>
    <R k="内奸 Traitors">4–5 人 1 名，6–8 人 2 名，9–10 人 3 名，彼此知道。 / 1 at 4–5 players, 2 at 6–8, 3 at 9–10. They know each other.</R>
    <R k="值日 Duty">没有皇帝。大家轮流值日：挑 2 张奏折（漏掉的那项 -1）、把所有官员派出去、点 2 名更夫。 / No emperor. Officials take turns on duty: pick 2 petitions (the third stat loses 1), send everyone, name 2 watchmen.</R>
    <R k="表决 Vote">全体投「准 / 驳」，过半驳回就换人重拟（每天一次）。同时可投下狱一天（第 2 天起）或定罪（第 3 天起，7–10 人第 4 天起）。投了什么全部公开。 / Everyone votes. A majority can turn the decree down (once a day), lock someone up (from day 2) or convict (from day 3; day 4 at 7–10). All votes are shown.</R>
    <R k="办差 Work">每人摸到 0–3 点（专长 +1）。总点数达到「人数 × 2」过关 +1，否则 -1。内奸可以「通敌」：摸到的点作废。 / Each draws 0–3 (+1 specialty). The team passes (+1) with 2 points per member, else -1. A traitor may throw the draw away.</R>
    <R k="回奏 Report">公布每件差事的总点数，不公布谁出了几点。 / Each task's total is read out, not who gave what.</R>
    <R k="夜 Night">各点一座门。当天有人通敌，内奸点的门遭袭；更夫守住就没事。内奸整局可栽赃一次。 / Everyone taps a gate. If anyone sabotaged today, a traitor’s gate is raided unless a watchman guards it. The traitors may frame someone once.</R>
  </RulesBox>
}

const Stats = ({ u, t, tv }) => (
  <div className={`grid grid-cols-4 ${tv ? 'gap-3' : 'gap-1'}`}>
    {E.STATS.map((s) => (
      <div key={s} className={`rounded-2xl bg-white/15 text-center font-black ${tv ? 'py-1 text-3xl' : 'py-0.5 text-sm'} ${u.stats[s] <= 1 ? 'text-rose-300 animate-pulse' : ''}`}>
        {STAT[s][0]} <span className={tv ? 'text-xl' : 'text-xs'}>{statName(s, t)}</span> {u.stats[s]}
      </div>
    ))}
    <div className={`rounded-2xl bg-white/15 text-center font-black ${tv ? 'py-1 text-3xl' : 'py-0.5 text-sm'} ${u.enemy >= E.ENEMY_MAX - 1 ? 'text-rose-300 animate-pulse' : ''}`}>
      ⚔️ <span className={tv ? 'text-xl' : 'text-xs'}>{t('敌军', 'Enemy')}</span> {u.enemy}/{E.ENEMY_MAX}
    </div>
  </div>
)

const Claim = ({ c, by, t, withName = true }) => (
  <div className="text-sm leading-snug">
    {withName && <b>{c.k === 'read' ? t('宰相说', 'Chancellor says') : nameOf(by, c.pid)}：</b>}{claimText(c, by, t)}
    {c.doubt && <span className="ml-1 rounded px-1 text-xs font-black" style={{ background: '#c8473a', color: '#fff' }}>{t('存疑', 'doubtful')}</span>}
  </div>
)

// the open ballots of one round
function Ballots({ v, by, t }) {
  const list = Object.entries(v.ballots)
  const no = list.filter(([, b]) => !b.ok).map(([p]) => p)
  const picks = (key, label) => {
    const lines = list.filter(([, b]) => b[key]).map(([p, b]) => `${nameOf(by, p)}→${nameOf(by, b[key])}`)
    return lines.length > 0 && <div>{label}：{lines.join(t('、', ', '))}</div>
  }
  return <div className="opacity-90">
    <div>🗳️ {t(`值日 ${nameOf(by, v.duty)}`, `On duty ${nameOf(by, v.duty)}`)} · {t('准', 'Yes')} {list.length - no.length} {t('驳', 'No')} {no.length}{no.length > 0 && `（${names(by, no, t)}）`}{v.rejected && <b> → {t('驳回重拟', 'turned down')}</b>}</div>
    {picks('jail', `⛓️ ${t('投下狱', 'Lock up')}`)}
    {picks('convict', `⚖️ ${t('投定罪', 'Convict')}`)}
    {v.jail && <div className="font-black">⛓️ {t(`${nameOf(by, v.jail)} 下狱一天`, `${nameOf(by, v.jail)} is locked up for the day`)}</div>}
  </div>
}

const Draft = ({ d, u, by, t }) => <>
  {d.tasks.map((c, k) => <div key={c}>{STAT[E.CARDS[c].stat][0]} {cardName(c, t)}：{names(by, d.teams[k], t)}（{t(`要 ${E.needFor(d.teams[k], c, u.bulletin)} 点`, `needs ${E.needFor(d.teams[k], c, u.bulletin)}`)}）</div>)}
  <div className="opacity-70">— {t('未批', 'Left aside')}：{cardName(d.ignored, t)}</div>
  <div>🔔 {t('更夫', 'Watch')}：{names(by, d.watch, t)}</div>
</>

// One day on one card: what the court did, what was said, and what only this phone knows about it.
function DayCard({ day, u, m, by, t }) {
  const now = day === u.day && u.phase !== 'over'
  const h = u.history.find((x) => x.day === day)
  const claims = day === u.day ? u.claims : h?.claims || []
  const rounds = u.voteLog.filter((v) => v.day === day)
  const checks = m.notes.filter((n) => n.day - 1 === day), seen = m.reports.filter((x) => x.day === day)
  const bulletin = h ? h.bulletin : day === u.day ? u.bulletin : null
  return <div className={`rounded-2xl p-2 text-sm ${now ? 'bg-white/20' : 'bg-white/10'}`}>
    <div className="font-black">{t(`第 ${day} 天`, `Day ${day}`)}{now && ` · ${t('今天', 'today')}`}</div>
    {bulletin && <div className="font-bold text-amber-300 flex items-center gap-1"><Sprite name={`court-${bulletin}`} w={30} h={28} className="shrink-0" /><span>{bulletinText(bulletin, t)}</span></div>}
    {now && u.phase === 'news' && <div className="font-black text-base">🌙 {newsText(u.news, t)}</div>}
    {now && u.phase === 'task' && !m.jobs.length && <div className="font-bold">{t(`百官办差中… ${u.done}/${u.officials.length - (u.jailed ? 1 : 0)}`, `The officials are at work… ${u.done}/${u.officials.length - (u.jailed ? 1 : 0)}`)}</div>}
    {now && u.phase === 'court' && <div>{t('今日奏折', 'Today’s petitions')}：{u.cards.map((c) => `${STAT[E.CARDS[c].stat][0]} ${cardName(c, t)}`).join('　')}</div>}
    {rounds.map((v, i) => <Ballots key={i} v={v} by={by} t={t} />)}
    {now && u.phase === 'task' && u.decree && <Draft d={u.decree} u={u} by={by} t={t} />}
    {h && <>
      {h.tasks.map((x, k) => <div key={k} className={now && u.phase === 'result' ? 'font-black text-base' : ''}>{x.pass ? '✅' : '❌'} {cardName(x.card, t)} · {t(`${x.total}/${x.need} 点`, `${x.total}/${x.need} pts`)}：{names(by, x.team, t)}</div>)}
      <div className="opacity-70">— {t('未批', 'Left aside')}：{cardName(h.ignored, t)}</div>
      <div className="opacity-70">🔔 {t('更夫', 'Watch')}：{names(by, h.watch, t)}</div>
      {h.night && !(now && u.phase === 'news') && <div>🌙 {newsText(h.night, t)}</div>}
      {h.caught && <div className="font-black">🕵️ {t('擒获密使：内奸在', 'Messenger caught: a traitor is among')} {h.caught.map((p) => nameOf(by, p)).join(t('、', ' & '))}</div>}
    </>}
    {claims.length > 0 && <div className="mt-1 border-t border-white/20 pt-1">{claims.map((c, i) => <Claim key={i} c={c} by={by} t={t} />)}</div>}
    {(checks.length > 0 || seen.length > 0) && <div className="mt-1 rounded-xl border-2 border-dashed border-amber-300/70 px-2 py-1">
      <div className="text-[11px] font-black opacity-70">🙈 {t('只有你看得到', 'Only you can see this')}</div>
      {checks.map((n, i) => <div key={i}>🔍 {t('密查', 'Checked')} {nameOf(by, n.p)}：{n.values.map((x) => `${cardName(x.card, t)} ${x.v}${t('点', ' pts')}`).join(' · ')}</div>)}
      {seen.map((x, i) => <div key={i}>🏮 {t('夜里盯着', 'Watched')} {nameOf(by, x.p)} → {x.gate ? gateName(x.gate, t) : t('没点', 'no gate')}</div>)}
    </div>}
  </div>
}

const TITLES = { merit: ['🏅', '首功', 'Most merit'], liar: ['🎭', '最会撒谎', 'Best liar'], wronged: ['🥀', '最冤', 'Most wronged'] }

// who threw a draw away on each petition, so three traitors take one line and not three
const byCard = (list) => Object.entries(list.reduce((m, s) => ({ ...m, [s.card]: [...(m[s.card] || []), s.pid] }), {}))

const Truth = ({ u, by, t, tv }) => (
  <div className={`rounded-2xl bg-white/15 ${tv ? (u.officials.length > 8 ? 'p-3 text-base leading-tight' : 'p-4 text-xl') : 'p-2 text-sm'}`}>
    <div className={`cute ${tv ? (u.officials.length > 8 ? 'text-2xl' : 'text-3xl') : 'text-lg'}`}>{t('内奸', u.traitors.length > 1 ? 'Traitors' : 'Traitor')}：{names(by, u.traitors, t)}</div>
    <div className="font-black">{Object.entries(TITLES).filter(([k]) => u.titles?.[k]).map(([k, x]) => <span key={k} className="mr-3">{x[0]} {t(x[1], x[2])} {nameOf(by, u.titles[k])}</span>)}</div>
    {recap(u).map((d) => (
      <div key={d.day} className="mt-1">
        <b>{t(`第 ${d.day} 天`, `Day ${d.day}`)}</b>
        {byCard(d.sabotage).map(([c, pids]) => <span key={c}> · {names(by, pids, t)} {t('通敌', 'sabotaged')}（{cardName(c, t)}）</span>)}
        {d.raid && <span> · {t('夜袭', 'raid on')} {gateName(d.raid, t)}</span>}
        {u.framed?.day === d.day && <span> · {t(`${nameOf(by, u.framed.p)} 被栽赃`, `${nameOf(by, u.framed.p)} was framed`)}</span>}
        {d.lies.map((l, i) => <span key={i}> · {nameOf(by, l.pid)} {t(`谎报 ${l.said}（实为 ${l.was}）`, `said ${l.said}, gave ${l.was}`)}</span>)}
        {!d.sabotage.length && !d.raid && !d.lies.length && <span> · {t('无事', 'nothing')}</span>}
      </div>
    ))}
  </div>
)

// ---------- the decree, written by whoever is on duty ----------
// Everything the whole table has seen of one official.
export function record(u, p) {
  const jobs = u.history.flatMap((h) => h.tasks.filter((x) => x.team.includes(p)))
  const said = [...u.history.flatMap((h) => h.claims || []), ...u.claims]
  const last = u.history.find((h) => h.day === u.day - 1)
  return {
    pass: jobs.filter((x) => x.pass).length, fail: jobs.filter((x) => !x.pass).length,
    doubts: said.filter((c) => c.pid === p && c.doubt).length,
    blamed: said.filter((c) => c.k === 'blame' && c.p === p).length,
    jailed: u.history.filter((h) => h.jailed === p).length,
    last: last?.tasks.filter((x) => x.team.includes(p)) || [],
    watched: !!last?.watch.includes(p),
    today: u.claims.filter((c) => c.pid === p),
    reads: said.filter((c) => c.k === 'read' && c.p === p),
  }
}

// the chance a team passes if nobody cheats: each draws 0 to 3, plus one for a specialist
export function passChance(plus, need) {
  let totals = [1]
  plus.forEach((extra) => {
    const next = Array(totals.length + 3 + extra).fill(0)
    totals.forEach((w, sum) => { for (let v = 0; v <= 3; v++) next[sum + v + extra] += w / 4 })
    totals = next
  })
  return Math.round(totals.reduce((n, w, sum) => (sum >= need ? n + w : n), 0) * 100)
}

function Record({ u, p, by, t }) {
  const r = record(u, p)
  return <div className="text-xs leading-snug">
    {r.last.length > 0 && <div>{t('昨天', 'Yesterday')}：{r.last.map((x) => `${x.pass ? '✅' : '❌'}${cardName(x.card, t)} ${x.total}/${x.need}`).join(' ')}{r.watched && ` · 🔔${t('当过更夫', 'was on watch')}`}</div>}
    <div>
      {r.pass + r.fail ? t(`办过的差：${r.pass} 成 ${r.fail} 败`, `Tasks: ${r.pass} passed, ${r.fail} failed`) : t('还没办过差', 'No tasks yet')}
      {r.doubts > 0 && <b style={{ color: '#c8473a' }}> · {t(`说过 ${r.doubts} 次对不上的话`, `${r.doubts} doubtful claims`)}</b>}
      {r.blamed > 0 && <b> · {t(`被弹劾 ${r.blamed} 次`, `accused ${r.blamed}×`)}</b>}
      {r.jailed > 0 && <b> · {t(`下过狱 ${r.jailed} 次`, `locked up ${r.jailed}×`)}</b>}
    </div>
    {r.today.map((c, i) => <div key={i}>💬 {t('今天说', 'Today')}：{claimText(c, by, t)}{c.doubt && <b style={{ color: '#c8473a' }}> {t('（存疑）', '(doubtful)')}</b>}</div>)}
    {r.reads.map((c, i) => <div key={i}>📜 {t('宰相说', 'Chancellor says')}：{claimText(c, by, t)}</div>)}
  </div>
}

const chip = (on) => `rounded-xl px-2 py-1 font-black text-sm border-2 ${on ? 'bg-amber-400 border-[#24292e]' : 'border-[#24292e]/30'} disabled:opacity-30`
const skillOf = (u, p, t) => E.STATS.filter((s) => E.bonus(u.roles[p], s)).map((s) => statName(s, t)).join(t('、', ', '))
const Official = ({ u, p, by, t }) => <div className="flex items-center gap-1">
  <Avatar a={by[p]?.avatar} size="1.8em" />
  <span className="flex-1 min-w-0 text-sm font-black">{nameOf(by, p)} · {roleName(u.roles[p], t)}{skillOf(u, p, t) && <span className="font-bold opacity-70">（{skillOf(u, p, t)} +1）</span>}</span>
</div>

function Decree({ u, by, send, t }) {
  const [tasks, setTasks] = useState([])
  const [teams, setTeams] = useState([[], []])
  const [watch, setWatch] = useState([])
  const count = E.watchFor(u.bulletin)
  const pickTask = (c) => setTasks(tasks.includes(c) ? tasks.filter((x) => x !== c) : [...tasks, c].slice(-2))
  const assign = (p, k) => setTeams(teams.map((team, i) => (i === k ? (team.includes(p) ? team.filter((x) => x !== p) : [...team, p]) : team.filter((x) => x !== p))))
  const guard = (p) => setWatch(watch.includes(p) ? watch.filter((x) => x !== p) : [...watch, p].slice(-count))
  const chosen = u.cards.filter((c) => tasks.includes(c))
  const why = E.checkDecree(u, { tasks: chosen, teams, watch })
  const chance = (team, c) => passChance(team.map((p) => E.bonus(u.roles[p], E.CARDS[c].stat)), E.needFor(team, c, u.bulletin))
  return <>
    <div className="cute text-lg text-center">📌 {t('今天你值日，请拟旨', 'You are on duty: write the decree')}</div>
    <div className="text-xs text-center font-bold opacity-70">⏳ {u.rejected ? t('上一道被驳回了，这一道直接生效（仍可投下狱、定罪）', 'The last one was turned down: yours will stand') : t('不计时，可以先听大家说完', 'No clock: hear the table first')}</div>
    <div className="font-black">{t('① 挑 2 张奏折', '① Pick 2 petitions')}</div>
    <div className="text-xs opacity-70">{t('办成该项 +1，办砸 -1；没批的那一张 -1。任何一项到 0 就输。', 'Pass +1, fail -1, and the one left aside -1. Any stat at 0 loses.')}</div>
    <div className="grid grid-cols-3 gap-1">{u.cards.map((c) => {
      const s = E.CARDS[c].stat, low = u.stats[s] <= 1
      return <button key={c} onClick={() => pickTask(c)} className={chip(tasks.includes(c))}>
        <div className="text-xl">{STAT[s][0]}</div>
        <div>{cardName(c, t)}</div>
        <div className="text-[11px]" style={low ? { color: '#c8473a' } : { opacity: 0.7 }}>{statName(s, t)} {t(`现在 ${u.stats[s]}`, `now ${u.stats[s]}`)}{low && ' ⚠️'}</div>
        <div className="text-[11px] opacity-70">{t('专长', 'Best')}：{s === 'army' ? roleName('martial', t) : roleName('civil', t)}</div>
      </button>
    })}</div>
    {chosen.length === 2 && <>
      <div className="font-black">{t('② 派官员（每份至少 2 人，自己也要去）', '② Send everyone, yourself too (2 or more each)')}</div>
      {u.officials.map((p) => (
        <div key={p} className="rounded-xl border-2 border-[#24292e]/20 p-1.5 flex flex-col gap-1">
          <Official u={u} p={p} by={by} t={t} />
          <Record u={u} p={p} by={by} t={t} />
          <div className="grid grid-cols-2 gap-1">{[0, 1].map((k) => <button key={k} onClick={() => assign(p, k)} className={chip(teams[k].includes(p))}>{STAT[E.CARDS[chosen[k]].stat][0]} {cardName(chosen[k], t)}{E.bonus(u.roles[p], E.CARDS[chosen[k]].stat) ? ' +1' : ''}</button>)}</div>
        </div>
      ))}
      <div className="rounded-xl bg-[#24292e]/10 p-1.5 text-xs font-bold">
        {chosen.map((c, k) => <div key={c}>{STAT[E.CARDS[c].stat][0]} {cardName(c, t)}：{teams[k].length
          ? t(`${teams[k].length} 人，要 ${E.needFor(teams[k], c, u.bulletin)} 点 · 都尽力约 ${chance(teams[k], c)}% 办成`, `${teams[k].length} sent, needs ${E.needFor(teams[k], c, u.bulletin)} · about ${chance(teams[k], c)}% if all are honest`)
          : t('还没派人', 'nobody yet')}</div>)}
      </div>
      <div className="font-black">{t(`③ 点 ${count} 名更夫`, `③ Name ${count} night watch${count > 1 ? 'men' : 'man'}`)}</div>
      <div className="text-xs opacity-70">{t('当天有人通敌，夜里敌军就打内奸点的那座门。忠臣更夫点中同一座门就守得住。', 'If anyone sabotaged today, the enemy raids the gate a traitor taps. A loyal watchman on that gate holds it.')}</div>
      <div className="flex flex-wrap gap-1">{u.officials.map((p) => <button key={p} onClick={() => guard(p)} className={chip(watch.includes(p))}>🔔 {nameOf(by, p)}</button>)}</div>
    </>}
    <button disabled={typeof why === 'string'} onClick={() => send({ a: 'decree', tasks: chosen, teams, watch })} className="btn bg-emerald-500">📜 {t('拟好了，交付表决', 'Put it to the vote')}</button>
    {typeof why === 'string' && <div className="text-xs text-center opacity-70">{why.split(' / ')[t(0, 1)]}</div>}
  </>
}

// ---------- the open vote ----------
function Vote({ u, m, me, by, send, t }) {
  const mine = m.ballot
  const [ok, setOk] = useState(mine ? mine.ok : true)
  const [jail, setJail] = useState(mine?.jail || null)
  const [convict, setConvict] = useState(mine?.convict || null)
  const [change, setChange] = useState(false)
  const [records, setRecords] = useState(false)
  const own = u.duty === me.pid, locked = own || u.rejected
  const others = u.officials.filter((p) => p !== me.pid)
  const open = E.accuseDay(u.officials.length)
  const need = E.majority(u.officials.length)
  const pick = (value, set, p) => set(value === p ? null : p)
  if (mine && !change) return <>
    <div className="cute text-lg text-center">✔ {t(`已投票，等大家 ${u.voted.length}/${u.officials.length}`, `Voted. Waiting ${u.voted.length}/${u.officials.length}`)}</div>
    <div className="text-sm text-center">{mine.ok ? t('准', 'Yes') : t('驳', 'No')}{mine.jail && ` · ⛓️ ${nameOf(by, mine.jail)}`}{mine.convict && ` · ⚖️ ${nameOf(by, mine.convict)}`}</div>
    <button onClick={() => setChange(true)} className="btn bg-slate-500">{t('改票', 'Change my vote')}</button>
  </>
  return <>
    <div className="cute text-lg text-center">🗳️ {t(`表决（${need} 票过半）`, `Vote (${need} is a majority)`)}</div>
    <div className="rounded-xl bg-[#24292e]/10 p-1.5 text-sm font-bold"><div>📌 {t('值日', 'On duty')}：{nameOf(by, u.duty)}</div><Draft d={u.draft} u={u} by={by} t={t} /></div>
    {locked
      ? <div className="text-xs text-center font-bold opacity-70">{own ? t('你拟的旨，自动算「准」', 'Your own decree counts as yes') : t('今天已经驳过一次，这道直接生效', 'Already turned down once today: this one stands')}</div>
      : <div className="grid grid-cols-2 gap-1">
        <button onClick={() => setOk(true)} className={chip(ok)}>✅ {t('准', 'Yes')}</button>
        <button onClick={() => setOk(false)} className={chip(!ok)}>❌ {t('驳（换人重拟）', 'No (redraft)')}</button>
      </div>}
    <div className="font-black text-sm">⛓️ {t('下狱一天（可不选）', 'Lock up for a day (optional)')}</div>
    {u.day >= E.JAIL_DAY
      ? <div className="flex flex-wrap gap-1">{others.map((p) => <button key={p} disabled={p === u.lastJailed} onClick={() => pick(jail, setJail, p)} className={chip(jail === p)}>{nameOf(by, p)}</button>)}</div>
      : <div className="text-xs opacity-70">{t(`第 ${E.JAIL_DAY} 天起`, `From day ${E.JAIL_DAY}`)}</div>}
    <div className="font-black text-sm">⚖️ {t('定罪（可不选；过半立刻开牌，全局一次）', 'Convict (optional; a majority ends the game)')}</div>
    {u.day >= open
      ? <div className="flex flex-wrap gap-1">{others.map((p) => <button key={p} onClick={() => pick(convict, setConvict, p)} className={chip(convict === p)}>{nameOf(by, p)}</button>)}</div>
      : <div className="text-xs opacity-70">{t(`第 ${open} 天起`, `From day ${open}`)}</div>}
    <button onClick={() => setRecords(!records)} className="rounded-xl py-1 font-black text-sm border-2 border-[#24292e]/30">📋 {records ? t('收起记录', 'Hide records') : t('看各人记录', 'See everyone’s record')}</button>
    {records && u.officials.map((p) => <div key={p} className="rounded-xl border-2 border-[#24292e]/20 p-1.5"><Official u={u} p={p} by={by} t={t} /><Record u={u} p={p} by={by} t={t} /></div>)}
    <Hold onDone={() => { send({ a: 'vote', ok: locked || ok, jail, convict }); setChange(false) }} className={convict ? 'bg-rose-600' : 'bg-emerald-500'} ms={convict ? 1200 : 700}>{convict ? t(`长按投票：定罪 ${nameOf(by, convict)}`, `Hold: convict ${nameOf(by, convict)}`) : t('长按投票', 'Hold to vote')}</Hold>
  </>
}

// ---------- what an official can do in the morning ----------
function Speak({ u, m, me, by, send, t }) {
  const [open, setOpen] = useState(null)
  const last = u.history.find((h) => h.day === u.day - 1)
  const guarded = last?.watch.includes(me.pid)
  const small = 'rounded-xl px-3 py-1.5 font-black text-sm border-2 border-[#24292e]'
  const toggle = (k) => setOpen(open === k ? null : k)
  const unread = m.notes.map((n, i) => ({ ...n, i })).filter((n) => n.day === u.day && !n.read)
  return <>
    {m.gave.map((g) => (
      <div key={g.k} className="flex items-center gap-1 flex-wrap">
        <span className="text-sm font-bold flex-1">{t('昨天', 'Yesterday')}「{cardName(g.card, t)}」{t('我出了', 'I gave')}</span>
        {Array.from({ length: 4 + E.bonus(u.roles[me.pid], E.CARDS[g.card].stat) }, (_, v) => <button key={v} onClick={() => send({ a: 'say', k: 'gave', task: g.k, v })} className={`${small} ${u.claims.some((c) => c.pid === me.pid && c.k === 'gave' && c.task === g.k && c.v === v) ? 'bg-amber-400' : ''}`}>{v}</button>)}
      </div>
    ))}
    <div className="flex gap-1 flex-wrap">
      {guarded && <button onClick={() => toggle('guard')} className={small}>🔔 {t('我守了…', 'I guarded…')}</button>}
      <button onClick={() => toggle('blame')} className={small}>☝️ {t('弹劾…', 'Accuse…')}</button>
      {m.role === 'chancellor' && u.day >= E.CHECK_DAY && m.checks > 0 && <button onClick={() => toggle('check')} className={small}>🔍 {t(`密查（剩 ${m.checks}）`, `Check (${m.checks} left)`)}</button>}
    </div>
    {open === 'guard' && <div className="grid grid-cols-3 gap-1">{E.STATS.map((g) => <button key={g} onClick={() => { send({ a: 'say', k: 'guard', gate: g }); setOpen(null) }} className={small}>{GATE[g][0]} {gateName(g, t)}</button>)}</div>}
    {(open === 'blame' || open === 'check') && <div className="grid grid-cols-2 gap-1">{u.officials.filter((p) => p !== me.pid).map((p) => <button key={p} onClick={() => { send(open === 'blame' ? { a: 'say', k: 'blame', p } : { a: 'check', p }); setOpen(null) }} className={small}>{nameOf(by, p)} · {roleName(u.roles[p], t)}</button>)}</div>}
    {unread.map((n) => n.values.map((line) => (
      <div key={`${n.i}-${line.task}`} className="rounded-xl border-2 border-dashed border-[#24292e] p-2">
        <div className="text-sm font-bold">🤫 {t(`${nameOf(by, n.p)} 办「${E.CARDS[line.card].zh}」实际出了 ${line.v} 点。要当众说出来吗？（可以改数字）`, `${nameOf(by, n.p)} really gave ${line.v} on “${E.CARDS[line.card].en}”. Announce it? You may change the number.`)}</div>
        <div className="flex gap-1 mt-1">{[0, 1, 2, 3, 4].map((v) => <button key={v} onClick={() => send({ a: 'read', i: n.i, task: line.task, v })} className={`${small} ${v === line.v ? 'bg-amber-400' : ''}`}>{v}</button>)}</div>
      </div>
    )))}
  </>
}

function Work({ m, send, t }) {
  return m.jobs.map((j) => (
    <div key={j.k} className="rounded-xl border-2 border-[#24292e] p-2 text-center">
      <div className="font-black">{STAT[E.CARDS[j.card].stat][0]} {cardName(j.card, t)}</div>
      <div className="cute text-3xl">{j.base}{j.plus ? <span className="text-xl"> + {j.plus} {t('专长', 'skill')}</span> : ''} {j.plus ? `= ${j.base + j.plus}` : ''} {t('点', 'pts')}</div>
      {j.sab === null
        ? <div className={`grid gap-2 mt-1 ${m.traitor ? 'grid-cols-2' : ''}`}>
          <Hold onDone={() => send({ a: 'work', k: j.k, sab: false })} className="bg-emerald-500">{t('长按：尽力', 'Hold: do my best')}</Hold>
          {m.traitor && <Hold onDone={() => send({ a: 'work', k: j.k, sab: true })} className="bg-rose-600">{t(`长按：通敌（只出 ${j.plus}）`, `Hold: sabotage (gives ${j.plus})`)}</Hold>}
        </div>
        : <div className="font-black opacity-70">✔ {t('已呈奏', 'Report sent')}</div>}
    </div>
  ))
}

function Night({ u, m, me, by, send, t }) {
  const jailed = u.jailed === me.pid
  const workers = (u.decree?.teams.flat() || []).filter((p) => p !== me.pid)
  return <>
    {m.traitor && !m.framed && workers.length > 0 && <div className="rounded-xl border-2 border-dashed border-[#c8473a] p-1.5">
      <div className="text-xs font-black">🎭 {t('栽赃（整局一次，可不用）：让宰相密查到 TA 今天出 0', 'Frame (once a game): the Chancellor will read their work today as 0')}</div>
      <div className="flex flex-wrap gap-1 mt-1">{workers.map((p) => <button key={p} onClick={() => send({ a: 'frame', p })} className="rounded-xl px-2 py-1 font-black text-sm border-2 border-[#24292e]">{nameOf(by, p)}</button>)}</div>
    </div>}
    {m.framed?.day === u.day && <div className="text-xs font-black">🎭 {t(`已栽赃 ${nameOf(by, m.framed.p)}`, `${nameOf(by, m.framed.p)} is framed`)}</div>}
    {jailed ? <div className="cute text-lg text-center">⛓️ {t('你在天牢里，今晚不能点门', 'You are locked up: no gate tonight')}</div> : <>
      {m.role === 'eunuch' && <>
        <div className="font-black">🏮 {t('今晚盯谁？', 'Whom do you watch tonight?')}</div>
        <div className="grid grid-cols-2 gap-1">{u.officials.filter((p) => p !== me.pid).map((p) => <button key={p} onClick={() => send({ a: 'spy', p })} className={`rounded-xl py-1.5 font-black text-sm border-2 border-[#24292e] ${m.spy === p ? 'bg-amber-400' : ''}`}>{nameOf(by, p)}</button>)}</div>
      </>}
      <div className="font-black">🌙 {t('点一座城门', 'Tap a city gate')}</div>
      <div className="grid grid-cols-3 gap-2">{E.STATS.map((g) => <button key={g} onClick={() => send({ a: 'gate', gate: g })} className={`btn ${m.gate === g ? 'bg-amber-400' : 'bg-sky-600'}`}><div className="text-2xl">{GATE[g][0]}</div>{gateName(g, t)}<div className="text-[11px]">{statName(g, t)}</div></button>)}</div>
      <div className="text-xs opacity-70">{u.decree.watch.includes(me.pid) && !m.traitor ? t('你今晚是更夫：点的门由你守。', 'You are on watch: the gate you tap is guarded.') : t('人人都要点，别让人看出身份。', 'Everyone taps, so nobody stands out.')}</div>
    </>}
    {m.traitor && <div className="text-xs font-black" style={{ color: '#c8473a' }}>{t('你是内奸：今天若有人通敌，你点的门就是敌军目标。', 'Traitor: if anyone sabotaged today, your gate is the enemy’s target.')}{m.mateGates.map((x) => ` · ${t('同党', 'Ally')} ${nameOf(by, x.p)}: ${x.gate ? gateName(x.gate, t) : '…'}`)}</div>}
  </>
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [peek, setPeek] = useState(false)
  const [, tick] = useState(0)
  useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(i) }, []) // the countdown
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), r = ROLE[m.role]
  const hold = { onPointerDown: () => setPeek(true), onPointerUp: () => setPeek(false), onPointerLeave: () => setPeek(false), onPointerCancel: () => setPeek(false), onContextMenu: (e) => e.preventDefault() }
  // newest day first, today on top
  const days = [...new Set([u.day, ...u.history.map((h) => h.day)])].sort((a, b) => b - a)
  const morning = u.phase === 'court' || u.phase === 'vote'
  // the decree and the ballot are long and unhurried, so they sit in the page itself and not in the pop-up box
  const drafting = u.phase === 'court' && u.duty === me.pid
  const jailed = u.jailed === me.pid

  let actions = null
  if (morning) actions = <Speak key={u.day} u={u} m={m} me={me} by={by} send={send} t={t} />
  else if (u.phase === 'task' && m.jobs.length) actions = <Work m={m} send={send} t={t} />
  else if (u.phase === 'task' && jailed) actions = <div className="cute text-lg text-center">⛓️ {t('你在天牢里，今天不能办差', 'You are locked up: no work today')}</div>
  else if (u.phase === 'night') actions = <Night u={u} m={m} me={me} by={by} send={send} t={t} />
  const paper = { background: '#faf6ec', color: '#24292e', textShadow: 'none', border: '3px solid #e07b00' }

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="shrink-0 flex flex-col gap-1 px-3 pt-2">
        {/* the office is public and always shown; only loyal or traitor hides behind the press */}
        <div className="flex items-stretch gap-1">
          <div className="flex-1 min-w-0 rounded-2xl bg-white/15 px-2 py-1 flex items-center gap-2">
            <Sprite name={`court-${m.role}`} w={40} h={56} className="shrink-0 block" />
            <div className="min-w-0"><div className="cute text-lg leading-tight">{r[0]} {t(`你是${r[1]}`, `You are the ${r[2]}`)}</div><div className="text-[11px] leading-tight">{t(r[3], r[4])}</div></div>
          </div>
          <button {...hold} className="shrink-0 w-24 rounded-2xl bg-white/15 border-2 border-dashed border-white/40 px-1 font-black text-sm leading-tight touch-none select-none">
            {peek
              ? <span className={m.traitor ? 'text-rose-300' : ''}>{m.traitor ? <>🗡️ {t('内奸', 'TRAITOR')}</> : <>🛡️ {t('忠臣', 'Loyal')}</>}{m.mates.length > 0 && <span className="block text-[11px]">{t('同党', 'Ally')} {names(by, m.mates, t)}</span>}</span>
              : <>🙈<br />{t('按住看暗身份', 'Hold for your secret side')}</>}
          </button>
        </div>
        <div className="text-center text-sm font-black">{t(`第 ${u.day}/${E.daysFor(u.officials.length)} 天`, `Day ${u.day}/${E.daysFor(u.officials.length)}`)} · {t(...PHASE[u.phase])} {u.phase !== 'over' && `· 📌 ${nameOf(by, u.duty)}`} {u.deadline ? <span className="text-amber-300">⏱ {secs(u.deadline)}s</span> : null}</div>
        <Stats u={u} t={t} />
      </div>

      <div className="flex-1 min-h-0 overflow-auto px-3 py-2 flex flex-col gap-2">
        {u.phase === 'over' && <>
          <div className="rounded-2xl bg-amber-400/20 border-4 border-amber-400 p-3 text-center pop"><div className="cute text-2xl text-amber-300">{u.winner === 'court' ? t('朝廷胜！🎉', 'The court wins! 🎉') : t('内奸胜！🗡️', u.traitors.length > 1 ? 'The traitors win! 🗡️' : 'The traitor wins! 🗡️')}</div><div className="text-sm">{whyText(u, by, t)}</div></div>
          <Truth u={u} by={by} t={t} />
        </>}
        {drafting && <div className="rounded-2xl p-2 flex flex-col gap-2 shrink-0" style={paper}><Decree key={`${u.day}-${u.rejected}`} u={u} by={by} send={send} t={t} /></div>}
        {u.phase === 'vote' && u.draft && <div className="rounded-2xl p-2 flex flex-col gap-2 shrink-0" style={paper}><Vote key={`${u.day}-${u.rejected}`} u={u} m={m} me={me} by={by} send={send} t={t} /></div>}
        {u.phase === 'court' && !drafting && <div className="rounded-2xl bg-white/15 p-2 text-center font-black">📌 {t(`等 ${nameOf(by, u.duty)} 拟旨，趁现在喊话`, `${nameOf(by, u.duty)} is writing the decree. Speak up now`)}</div>}
        {u.clue && u.phase !== 'over' && <div className="rounded-2xl bg-white/15 p-2 text-center font-black">🕵️ {t('内奸在', 'A traitor is among')} {u.clue.map((p) => nameOf(by, p)).join(t('、', ' & '))}</div>}
        {days.map((day) => <DayCard key={day} day={day} u={u} m={m} by={by} t={t} />)}
        <div className="rounded-2xl bg-white/10 p-2 text-sm">{u.order.map((p) => <div key={p}><Avatar a={by[p]?.avatar} size="1.3em" /> {nameOf(by, p)} · {roleName(u.roles[p], t)}{u.duty === p && u.phase !== 'over' ? ' 📌' : ''}{u.jailed === p && u.phase !== 'over' ? ' ⛓️' : ''}</div>)}</div>
      </div>
      {actions && <ActionDock>{actions}</ActionDock>}
    </div>
  )
}

export function TV({ v, t }) {
  const u = v.mg, by = byIdOf(v.players)
  const shadow = { color: '#fff', textShadow: '0 2px 0 #24292e, 0 0 6px #24292e' }
  const plan = u.phase === 'vote' ? u.draft : u.decree
  const chosen = plan?.tasks || []
  const cards = u.phase === 'court' || !plan ? u.cards : [...chosen, plan.ignored]
  const results = u.phase === 'result' || u.phase === 'news' ? u.results?.tasks : null
  const night = u.phase === 'night' || u.phase === 'news'
  const width = Math.min(180, Math.floor(1200 / u.officials.length) - 8)
  // the last ballot opened today stays on the officials' cards, so everyone can see who voted how
  const round = [...u.voteLog].reverse().find((x) => x.day === u.day)
  const up = u.officials.length - (u.jailed ? 1 : 0)
  const packed = u.officials.length > 8
  return <>
    <div className="absolute cute text-3xl" style={{ left: 40, top: 66, ...shadow }}>🏯 {t(`第 ${u.day}/${E.daysFor(u.officials.length)} 天`, `Day ${u.day}/${E.daysFor(u.officials.length)}`)} · {t(...PHASE[u.phase])}</div>
    <div className="absolute cute text-3xl" style={{ left: 520, top: 66, ...shadow }}>{u.deadline ? `⏱ ${secs(u.deadline)}s` : u.phase === 'vote' ? `🗳️ ${u.voted.length}/${u.officials.length}` : ''}</div>
    {u.phase !== 'over' && <div className="absolute cute text-2xl" style={{ right: 40, top: 70, ...shadow }}>📌 {t('值日', 'On duty')} {nameOf(by, u.duty)}</div>}
    <div className="absolute" style={{ left: 40, top: 112, width: 1200 }}><Stats u={u} t={t} tv /></div>

    {u.phase !== 'over' && !night && <div className="absolute flex gap-4 justify-center" style={{ left: 40, top: 184, width: 1200 }}>
      {cards.map((c) => {
        const k = chosen.indexOf(c), aside = plan && u.phase !== 'court' && k < 0, res = results?.[k], sent = u.phase !== 'court' && k >= 0
        return <div key={c} className={`tvpanel p-3 text-center ${aside ? 'opacity-60' : ''}`} style={{ width: 384, height: 236 }}>
          <div className="text-5xl">{STAT[E.CARDS[c].stat][0]}</div>
          <div className="cute text-3xl">{cardName(c, t)}</div>
          <div className="text-lg opacity-70">{statName(E.CARDS[c].stat, t)}</div>
          {u.phase === 'court' && <div className="mt-2 text-base">{t('漏批则', 'If left aside')} {statName(E.CARDS[c].stat, t)} -1</div>}
          {aside && <div className="cute text-2xl text-rose-300 mt-1">{t('未批 -1', 'Left aside -1')}</div>}
          {sent && <div className="mt-1 flex justify-center gap-1">{plan.teams[k].map((p) => <Avatar key={p} a={by[p]?.avatar} size={40} />)}</div>}
          {sent && !res && <div className="text-base">{t(`需 ${E.needFor(plan.teams[k], c, u.bulletin)} 点`, `needs ${E.needFor(plan.teams[k], c, u.bulletin)}`)}</div>}
          {res && <div className={`cute text-3xl pop ${res.pass ? 'text-emerald-300' : 'text-rose-300'}`}>{res.total}/{res.need} · {res.pass ? t('办成', 'DONE') : t('办砸', 'FAILED')}</div>}
        </div>
      })}
    </div>}

    {night && <>
      <div className="absolute flex gap-4 justify-center" style={{ left: 40, top: 184, width: 1200 }}>
        {E.STATS.map((g) => {
          const hit = u.phase === 'news' && u.news?.gate === g, fell = hit && u.news.kind === 'raid'
          return <div key={g} className={`tvpanel p-3 text-center ${hit ? 'pop' : ''}`} style={{ width: 300, height: 170 }}>
            <div className="text-6xl">{hit ? (fell ? '🔥' : '🔔') : GATE[g][0]}</div><div className="cute text-3xl">{gateName(g, t)}</div>
            <div className={`text-lg ${fell ? 'text-rose-300' : ''}`}>{hit ? (fell ? t('失守', 'fallen') : t('守住了', 'held')) : statName(g, t)}</div>
          </div>
        })}
      </div>
      <div className="absolute text-center cute text-3xl" style={{ left: 40, width: 1200, top: 370, ...shadow }}>
        {u.phase === 'night' ? `🌙 ${t('百官点门中', 'The officials choose a gate')} ${u.picked}/${up}` : newsText(u.news, t)}
      </div>
    </>}

    {u.phase !== 'over' && <div className={`absolute text-center cute ${packed && u.clue ? 'text-xl' : 'text-2xl'}`} style={{ left: 40, width: 1200, top: 428, ...shadow }}>
      {[u.clue && `🕵️ ${t('内奸在', 'A traitor is among')} ${u.clue.map((p) => nameOf(by, p)).join(t('、', ' & '))}`,
        u.phase === 'court' && u.rejected && t('❌ 上一道旨被驳回，换人重拟', '❌ The last decree was turned down'),
        bulletinText(u.bulletin, t)].filter(Boolean).join('　')}
      {u.bulletin && <Sprite name={`court-${u.bulletin}`} w={38} h={34} className="inline-block align-middle ml-2" />}
    </div>}

    {u.phase !== 'over' && <div className="absolute flex gap-2 justify-center items-stretch" style={{ left: 40, width: 1200, top: 470 }}>
      {u.officials.map((p) => {
        const b = u.phase !== 'vote' && !night ? round?.ballots[p] : null
        return <div key={p} className={`tvpanel py-2 px-1 text-center ${u.duty === p ? 'ring-4 ring-amber-300' : ''} ${u.jailed === p ? 'opacity-50' : ''}`} style={{ width, height: 232, overflow: 'hidden' }}>
          <div className="flex justify-center items-end"><Avatar a={by[p]?.avatar} size={52} /><Sprite name={`court-${u.roles[p]}`} w={44} h={60} /></div>
          <div className="font-black truncate">{u.duty === p ? '📌' : ''}{u.jailed === p ? '⛓️' : ''}{nameOf(by, p)}</div>
          <div className={packed ? 'text-xs whitespace-nowrap' : 'text-sm'}>{ROLE[u.roles[p]][0]} {roleName(u.roles[p], t)}{plan?.watch.includes(p) ? ' 🔔' : ''}</div>
          {u.phase === 'vote' && u.voted.includes(p) && <div className="cute text-lg text-emerald-300">✔ {t('已投', 'voted')}</div>}
          {b && <div className="text-xs font-black leading-tight">
            <span className={b.ok ? 'text-emerald-300' : 'text-rose-300'}>{b.ok ? t('准', 'Yes') : t('驳', 'No')}</span>
            {b.jail && <div className="truncate">⛓️→{nameOf(by, b.jail)}</div>}
            {b.convict && <div className="truncate">⚖️→{nameOf(by, b.convict)}</div>}
          </div>}
          {u.claims.filter((c) => c.pid === p).slice(-3).map((c, i) => <div key={i} className={`text-xs leading-tight mt-1 ${packed ? 'truncate' : ''}`}>{packed ? claimShort(c, by, t) : claimText(c, by, t)}{c.doubt && <b className="text-rose-300"> {packed ? '?!' : t('存疑', '?!')}</b>}</div>)}
        </div>
      })}
    </div>}

    {u.phase === 'over' && <>
      <div className="absolute text-center cute pop" style={{ left: 40, width: 1200, top: 180, ...shadow }}>
        <div className="text-6xl">{u.winner === 'court' ? t('🎉 朝廷胜！', '🎉 The court wins!') : t('🗡️ 内奸胜！', u.traitors.length > 1 ? '🗡️ The traitors win!' : '🗡️ The traitor wins!')}</div>
        <div className="text-2xl mt-1">{whyText(u, by, t)}</div>
      </div>
      <div className="absolute overflow-hidden" style={{ left: packed ? 40 : 190, width: packed ? 1200 : 900, top: 290, maxHeight: packed ? 425 : 410 }}><Truth u={u} by={by} t={t} tv /></div>
    </>}
  </>
}

// Spoken by the TV: [zh, en] for the moment the game has just reached, or null.
export function narrate(u) {
  const both = (f) => [f((zhText) => zhText), f((zhText, enText) => enText)]
  const news = u.bulletin ? E.BULLETINS[u.bulletin] : null
  if (u.phase === 'court') return u.rejected ? ['旨意被驳回，换人重拟。', 'The decree is turned down. The next official writes another.'] : [`第${u.day}天，晨会开始。${news ? `急报，${news[1]}！` : ''}`, `Day ${u.day}. The morning court is in session.${news ? ` Urgent news: ${news[2]}!` : ''}`]
  if (u.phase === 'vote') return ['请各位大人表决。', 'Officials, cast your votes.']
  if (u.phase === 'task' && u.jailed) return ['有人被打入天牢！', 'Someone is locked up!']
  if (u.phase === 'result') return u.results.tasks.every((x) => x.pass) ? ['两件差事都办成了。', 'Both tasks are done.'] : u.results.tasks.some((x) => x.pass) ? ['一件办成，一件办砸了。', 'One done, one failed.'] : ['两件差事都办砸了！', 'Both tasks failed!']
  if (u.phase === 'night') return ['天黑了，各位大人请点城门。', 'Night falls. Officials, choose a gate.']
  if (u.phase === 'news') return both((tr) => newsText(u.news, tr))
  return null
}
