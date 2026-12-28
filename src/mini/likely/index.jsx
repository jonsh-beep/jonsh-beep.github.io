import { MORE_LIKELY } from '../../data/moreQuestions'
import { fresh } from '../fresh'
import { shuffle } from '../../poker/engine'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Scores, TVPanel, PlayerGrid, Spectator, RulesBox, R, Faces } from '../ui'
import { tx } from '../../data/english/prompts'

export const id = 'likely', icon = '👉', zh = '谁最可能', en = 'Most Likely To', min = 3, max = 12
export const defaults = { rounds: 12 }
export const QS = ['谁最可能睡过头迟到？', '谁最可能在 KTV 抢麦不放？', '谁最可能中彩票后消失？', '谁最可能把手机掉进马桶？', '谁最可能成为网红？', '谁最可能半夜偷吃冰箱里的东西？', '谁最可能忘记自己的生日？', '谁最可能在电影院哭得最大声？', '谁最可能和陌生人聊一个小时？', '谁最可能被骗去买保健品？', '谁最可能一个人去旅行？', '谁最可能把外卖点错地址？', '谁最可能最先结婚？', '谁最可能在海底捞跳舞？', '谁最可能花一整天打游戏？', '谁最可能在地铁上睡着坐过站？', '谁最可能养十只猫？', '谁最可能成为亿万富翁？', '谁最可能在婚礼上哭到停不下来？', '谁最可能为了省钱走十公里？', '谁最可能把微信发错群？', '谁最可能说「我马上到」但还在床上？', '谁最可能在吃火锅时把锅底烧干？', '谁最可能在荒岛上活得最久？', '谁最可能收藏一堆没用的东西？', '谁最可能和前任还是朋友？', '谁最可能吵架吵赢但事后后悔？', '谁最可能在公司年会上表演节目？', '谁最可能对着宠物说话说一整天？', '谁最可能深夜发朋友圈后又秒删？', '谁最可能在购物节剁手最多？', '谁最可能被外星人带走？', '谁最可能当上老板？', '谁最可能为了追星疯狂？', '谁最可能把厨房烧了？', '谁最可能在会议上睡着？', '谁最可能迷路迷到天黑？', '谁最可能把钥匙锁在屋里？', '谁最可能在一夜之间改变发型？', '谁最可能是最后一个回消息的人？', ...MORE_LIKELY.map((x) => x[0])]
const VOTE_MS = 30000, REVEAL_MS = 7000

export function create(ids, { rounds = 12 }, ctx) {
  const total = Math.min(rounds, QS.length)
  const st = { phase: 'vote', round: 0, rounds: total, order: ids.slice(), qs: fresh('likely', QS, total), votes: {}, scores: Object.fromEntries(ids.map((i) => [i, 0])), last: null, deadline: null }
  arm(st, VOTE_MS, ctx); return st
}
const arm = (st, ms, ctx) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
function reveal(st, ctx) {
  const count = Object.fromEntries(st.order.map((i) => [i, 0]))
  Object.values(st.votes).forEach((t) => { count[t]++ })
  const max = Math.max(0, ...Object.values(count))
  st.order.forEach((i) => { st.scores[i] += count[i] })
  st.last = { count, winners: max ? st.order.filter((i) => count[i] === max) : [], votes: { ...st.votes } }
  st.phase = 'reveal'; arm(st, REVEAL_MS, ctx)
}
function next(st, ctx) { if (st.round + 1 >= st.rounds) { st.phase = 'over'; arm(st, 0, ctx) } else { st.round++; st.phase = 'vote'; st.votes = {}; st.last = null; arm(st, VOTE_MS, ctx) } }
export function handle(st, pid, m, ctx) {
  if (m.a === 'next' && ctx.isHost) { if (st.phase === 'vote') reveal(st, ctx); else if (st.phase === 'reveal') next(st, ctx); return null }
  if (m.a === 'vote' && st.phase === 'vote') {
    if (!st.order.includes(pid) || !st.order.includes(m.target)) return 'bad vote'
    st.votes[pid] = m.target
    if (st.order.every((i) => st.votes[i])) reveal(st, ctx)
  }
  return null
}
export function onTimer(st, n, ctx) { if (st.phase === 'vote') reveal(st, ctx); else if (st.phase === 'reveal') next(st, ctx) }
export const pub = (st) => ({ phase: st.phase, round: st.round, rounds: st.rounds, order: st.order, scores: st.scores, deadline: st.deadline, question: st.phase === 'over' ? null : st.qs[st.round], voted: Object.keys(st.votes), last: st.last })
export const priv = (st, pid) => (st.order.includes(pid) ? { vote: st.votes[pid] || null } : null)

export function Settings({ settings, set }) {
  return <div><div className="font-bold">题数 / Questions</div><div className="flex gap-2">{[8, 12, 20, 30].map((n) => <button key={n} onClick={() => set({ rounds: n })} className={`flex-1 rounded-xl py-2 font-black ${settings.rounds === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}</button>)}</div></div>
}
export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="玩法 How">电视显示一个问题，如「谁最可能睡过头？」。大家在手机上投票给一位玩家（可以投自己）。 / The TV asks "who is most likely to…?" – vote for a player (yourself allowed).</R>
    <R k="揭晓 Reveal">得票最多的人是本题「冠军」，电视会显示每个人投给了谁！ / Most votes wins the round and the TV shows who voted for whom.</R>
    <R k="积分 Score">每得到一票 +1 分，最后得票总数最多的人获胜。 / One point per vote received.</R>
  </RulesBox>
}
export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  if (!m) return <Spectator t={t} />
  return (
    <div className="flex-1 flex flex-col p-3 gap-3 overflow-auto">
      <div className="flex"><div className="cute text-xl">{t('第', 'Q')}{u.round + 1}/{u.rounds}{t('题', '')}</div><div className="ml-auto font-black text-amber-300">⏱ {secs(u.deadline)}s</div></div>
      {u.question && <div className="rounded-3xl bg-white/10 p-4 cute text-2xl text-center">{tx(t, u.question)}</div>}
      {u.phase === 'vote' && <PlayerGrid players={pub.players} ids={u.order} picked={m.vote} onPick={(id) => send({ a: 'vote', target: id })} />}
      {u.phase === 'vote' && <div className="text-center opacity-70">{u.voted.length}/{u.order.length} {t('已投票（可改票）', 'voted (can change)')}</div>}
      {u.phase !== 'vote' && u.last && <div className="text-center cute text-2xl text-amber-300 pop">{t('得票', 'Votes')}: {u.last.count[me.pid]}</div>}
      <Scores order={u.order} scores={u.scores} players={pub.players} />
    </div>
  )
}
export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players)
  return <>
    <div className="absolute cute text-3xl" style={{ left: 40, top: 70 }}>👉 {t('第', 'Q')}{u.round + 1}/{u.rounds}{t('题', '')}</div>
    <div className="absolute cute text-3xl text-amber-300" style={{ left: 700, top: 70 }}>{u.phase === 'vote' ? `⏱ ${secs(u.deadline)}s` : ''}</div>
    {u.question && <div className="absolute cute text-6xl text-center leading-tight" style={{ left: 40, width: 860, top: 150 }}>{tx(t, u.question)}</div>}
    {u.phase === 'vote' && <div className="absolute flex flex-wrap gap-4 justify-center" style={{ left: 40, width: 860, top: 400 }}>{u.order.map((id) => <div key={id} className={`rounded-3xl px-4 py-3 text-center border-4 ${u.voted.includes(id) ? 'border-emerald-300 bg-emerald-300/20' : 'border-white/25 bg-white/10'}`}><div className="text-5xl"><Avatar a={by[id]?.avatar} size="1.3em" /></div><div className="font-bold">{by[id]?.name}</div><div>{u.voted.includes(id) ? '🗳️' : '🤔'}</div></div>)}</div>}
    {u.phase !== 'vote' && u.last && <div className="absolute flex flex-wrap gap-4 justify-center" style={{ left: 40, width: 860, top: 330 }}>{u.order.map((id) => <div key={id} className={`rounded-3xl px-4 py-3 text-center border-4 pop ${u.last.winners.includes(id) ? 'border-amber-300 bg-amber-300/25' : 'border-white/20 bg-white/10'}`}><div className="text-5xl"><Avatar a={by[id]?.avatar} size="1.3em" />{u.last.winners.includes(id) && '👑'}</div><div className="font-bold">{by[id]?.name}</div><div className="cute text-3xl">{u.last.count[id]}</div><div className="text-sm"><Faces ids={Object.entries(u.last.votes).filter(([, x]) => x === id).map(([p]) => p)} by={by} /></div></div>)}</div>}
    {u.phase === 'over' && <div className="absolute cute text-5xl text-amber-300 text-center pop" style={{ left: 40, width: 860, top: 200 }}>🎉 {t('游戏结束', 'Game over')}</div>}
    <TVPanel><Scores tv order={u.order} scores={u.scores} players={v.players} gain={u.last?.count} /></TVPanel>
  </>
}
