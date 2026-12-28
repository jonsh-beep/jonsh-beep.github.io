import { MORE_QUIPS } from '../../data/moreQuestions'
import { fresh } from '../fresh'
import { useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { shuffle } from '../../poker/engine'
import { secs, byIdOf, Scores, TVPanel, Spectator, RulesBox, R, Who, Faces } from '../ui'
import { tx } from '../../data/english/prompts'
import { word } from '../../data/english/words'

// prompts, the no-answer placeholder and computer players' quips follow the screen's language
const said = (t, s) => word(t, tx(t, s))
export const id = 'quiplash', icon = '🤣', zh = '脑洞吐槽王', en = 'Quip Battle', min = 3, max = 12
export const defaults = { rounds: 3 }
const WRITE_MS = 90000, VOTE_MS = 25000, REVEAL_MS = 7000
export const PROMPTS = ['老板最不想在年会上听到的一句话', '最烂的超能力', '外卖小哥打开门时最尴尬的画面', '妈妈给你的微信备注', '不适合出现在相亲自我介绍里的一句话', '火锅店里最让人崩溃的事', '一个永远卖不出去的产品', '外星人对地球人的第一印象', '最不该在电梯里说的话', '宠物心里的 OS', '考试时最不想看到的题目', '一个很烂的冰淇淋口味', '男朋友/女朋友说「没事」之后的真实想法', '健身房里最尴尬的瞬间', '一家倒闭的餐厅的名字', '最糟糕的结婚誓词', '在飞机上最不想听到的广播', '你的人生电影名字', '最没用的 APP', '用一句话形容周一早上', '圣诞老人辞职的真正原因', '手机电量 1% 时的心情', '最让人尴尬的家庭群消息', '最差的求职理由', '一个会让人立刻拉黑你的朋友圈文案', '超市促销广播里最离谱的话', '不应该出现在菜单上的菜名', '孙悟空取经路上最想吐槽的事', '最奇怪的快递内容', '会议上最让人想睡觉的一句话', '下辈子你想成为什么（别太正经）', '一个很糟糕的网名', '电影里最不真实的一幕', '婆婆/岳母最常说的一句话', '加班到凌晨的你对老板的内心独白', ...MORE_QUIPS.map((x) => x[0])]

export function create(ids, { rounds = 3 }, ctx) {
  const st = { phase: 'write', round: 1, rounds, order: shuffle(ids), scores: Object.fromEntries(ids.map((i) => [i, 0])), prompts: fresh('quiplash', PROMPTS, ids.length * rounds), pi: 0, mus: [], m: 0, last: null, deadline: null }
  startWrite(st, ctx); return st
}
const arm = (st, ms, ctx) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
function startWrite(st, ctx) {
  const n = st.order.length
  // a fresh private ring each round, sides shuffled, so nobody can work out who wrote which answer
  const ring = shuffle(st.order)
  st.mus = shuffle(ring.map((p, i) => { const [a, b] = shuffle([p, ring[(i + 1) % n]]); return { prompt: st.prompts[st.pi++ % st.prompts.length], a, b, ans: {}, votes: {} } }))
  st.m = 0; st.phase = 'write'; st.last = null; arm(st, WRITE_MS, ctx)
}
const mine = (st, pid) => st.mus.map((mu, i) => ({ i, mu })).filter(({ mu }) => mu.a === pid || mu.b === pid)
function allWritten(st) { return st.mus.every((mu) => mu.ans[mu.a] != null && mu.ans[mu.b] != null) }
function startVote(st, ctx) {
  st.mus.forEach((mu) => { [mu.a, mu.b].forEach((p) => { if (mu.ans[p] == null) mu.ans[p] = '（没写…）' }) })
  st.m = 0; st.phase = 'vote'; arm(st, VOTE_MS, ctx)
}
const voters = (st, mu) => st.order.filter((p) => p !== mu.a && p !== mu.b)
function reveal(st, ctx) {
  const mu = st.mus[st.m], vs = Object.values(mu.votes)
  const ca = vs.filter((v) => v === mu.a).length, cb = vs.filter((v) => v === mu.b).length
  const gain = { [mu.a]: ca * 100, [mu.b]: cb * 100 }
  if (vs.length >= 2 && ca === vs.length) gain[mu.a] += 300
  if (vs.length >= 2 && cb === vs.length) gain[mu.b] += 300
  st.scores[mu.a] += gain[mu.a]; st.scores[mu.b] += gain[mu.b]
  st.last = { gain, ca, cb }
  st.phase = 'reveal'; arm(st, REVEAL_MS, ctx)
}
function next(st, ctx) {
  if (st.m + 1 < st.mus.length) { st.m++; st.phase = 'vote'; st.last = null; arm(st, VOTE_MS, ctx) }
  else if (st.round < st.rounds) { st.round++; startWrite(st, ctx) }
  else { st.phase = 'over'; arm(st, 0, ctx) }
}
export function handle(st, pid, m, ctx) {
  if (m.a === 'next' && ctx.isHost) { if (st.phase === 'write') startVote(st, ctx); else if (st.phase === 'vote') reveal(st, ctx); else if (st.phase === 'reveal') next(st, ctx); return null }
  if (!st.order.includes(pid)) return null
  if (m.a === 'answer' && st.phase === 'write') {
    const mu = st.mus[m.i]; if (!mu || (mu.a !== pid && mu.b !== pid)) return 'not yours'
    const text = String(m.text || '').trim().slice(0, 60); if (!text) return 'write something'
    mu.ans[pid] = text
    if (allWritten(st)) startVote(st, ctx)
  }
  if (m.a === 'vote' && st.phase === 'vote') {
    const mu = st.mus[st.m], target = m.target === 'A' ? mu.a : m.target === 'B' ? mu.b : null
    if (!voters(st, mu).includes(pid) || !target) return 'cannot vote'
    mu.votes[pid] = target
    if (voters(st, mu).every((p) => mu.votes[p])) reveal(st, ctx)
  }
  return null
}
export function onTimer(st, n, ctx) { if (st.phase === 'write') startVote(st, ctx); else if (st.phase === 'vote') reveal(st, ctx); else if (st.phase === 'reveal') next(st, ctx) }
export function pub(st) {
  const mu = st.mus[st.m], showAuth = st.phase === 'reveal'
  return {
    phase: st.phase, round: st.round, rounds: st.rounds, order: st.order, scores: st.scores, deadline: st.deadline, m: st.m, total: st.mus.length,
    written: st.phase === 'write' ? st.order.filter((p) => mine(st, p).every(({ mu }) => mu.ans[p] != null)) : [],
    match: st.phase === 'vote' || st.phase === 'reveal' ? { prompt: mu.prompt, A: mu.ans[mu.a], B: mu.ans[mu.b], voted: Object.keys(mu.votes), voters: voters(st, mu), ...(showAuth ? { a: mu.a, b: mu.b, votes: mu.votes } : {}) } : null,
    last: st.phase === 'reveal' ? st.last : null,
  }
}
export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const mu = st.mus[st.m]
  return { tasks: st.phase === 'write' ? mine(st, pid).map(({ i, mu }) => ({ i, prompt: mu.prompt, done: mu.ans[pid] ?? null })) : [], canVote: (st.phase === 'vote') && voters(st, mu).includes(pid), voted: mu.votes[pid] ? (mu.votes[pid] === mu.a ? 'A' : 'B') : null, inMatch: mu.a === pid || mu.b === pid, side: mu.a === pid ? 'A' : mu.b === pid ? 'B' : null }
}

export function Settings({ settings, set }) {
  return <div><div className="font-bold">轮数 / Rounds</div><div className="flex gap-2">{[2, 3, 4, 5].map((n) => <button key={n} onClick={() => set({ rounds: n })} className={`flex-1 rounded-xl py-2 font-black ${settings.rounds === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}</button>)}</div></div>
}
export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="写答案 Write">每人会收到 2 道搞笑题目，在手机上写下你最好笑的答案。 / You get 2 funny prompts – write your funniest answer to each.</R>
    <R k="对决 Duel">电视每次把两位玩家的答案匿名放在一起对决，<b>其他人</b>投票选更好笑的那个。 / The TV pits two anonymous answers head to head; everyone else votes.</R>
    <R k="得分 Score">每票 +100。如果全票通过（至少 2 票），额外 +300 「爆笑奖」！ / +100 per vote, +300 bonus for a unanimous win.</R>
  </RulesBox>
}
export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [txt, setTxt] = useState({})
  const writing = pub.mg.phase === 'write' ? pub.mg.round : 0
  const [typedIn, setTypedIn] = useState(writing)
  if (typedIn !== writing) { setTypedIn(writing); setTxt({}) }
  if (!m) return <Spectator t={t} />
  const mu = u.match
  return (
    <div className="flex-1 flex flex-col p-3 gap-3 overflow-auto">
      <div className="flex"><div className="cute text-xl">🤣 {u.phase === 'write' ? t('写答案', 'Write') : `${u.m + 1}/${u.total}`}</div><div className="ml-auto font-black text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</div></div>
      {u.phase === 'write' && m.tasks.map((tk) => (
        <div key={tk.i} className="rounded-3xl bg-white/10 p-3 flex flex-col gap-2">
          <div className="cute text-xl">{tx(t, tk.prompt)}</div>
          {tk.done != null ? <div className="text-emerald-300 font-black">✅ 「{said(t, tk.done)}」</div> : <>
            <input value={txt[tk.i] || ''} onChange={(e) => setTxt({ ...txt, [tk.i]: e.target.value })} maxLength={t(40, 60)} placeholder={t('你的答案…', 'Your answer…')} className="rounded-xl bg-black/30 px-3 py-3 text-lg" />
            <button disabled={!(txt[tk.i] || '').trim()} onClick={() => send({ a: 'answer', i: tk.i, text: txt[tk.i] })} className="btn bg-emerald-500 !py-2">{t('提交', 'Submit')}</button></>}
        </div>))}
      {u.phase === 'write' && <div className="text-center opacity-70">{u.written.length}/{u.order.length} {t('已完成', 'done')}</div>}
      {mu && <div className="rounded-3xl bg-white/10 p-3 cute text-xl text-center">{tx(t, mu.prompt)}</div>}
      {u.phase === 'vote' && (m.canVote
        ? <div className="flex flex-col gap-2">{['A', 'B'].map((k, i) => <button key={k} onClick={() => send({ a: 'vote', target: i === 0 ? 'A' : 'B' })} className={`rounded-2xl p-4 text-xl font-black text-left border-4 ${m.voted === (i === 0 ? 'A' : 'B') ? 'bg-amber-400 text-[#35165f] border-white' : 'bg-white/15 border-transparent'}`}>{k}. {said(t, i === 0 ? mu.A : mu.B)}</button>)}</div>
        : <div className="text-center py-6 cute text-2xl">{m.inMatch ? t('🎤 这是你的对决！等待投票…', 'Your duel! Waiting for votes…') : t('等待…', 'Waiting…')}</div>)}
      {u.phase === 'reveal' && mu && <div className="flex flex-col gap-2 pop">{[['A', mu.A, mu.a, u.last.ca], ['B', mu.B, mu.b, u.last.cb]].map(([k, txt2, who, c]) => <div key={k} className="rounded-2xl bg-white/10 p-3"><div className="text-lg">{said(t, txt2)}</div><div className="text-sm opacity-80"><Who p={pub.players.find((p) => p.id === who)} /> · {c} 🗳 · +{u.last.gain[who]}</div></div>)}</div>}
      <Scores order={u.order} scores={u.scores} players={pub.players} />
    </div>
  )
}
export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), mu = u.match
  return <>
    <div className="absolute cute text-3xl" style={{ left: 40, top: 70 }}>🤣 {u.phase === 'write' ? t('写答案中…', 'Writing…') : `${t('对决', 'Duel')} ${u.m + 1}/${u.total}`} · {t('第', 'Round ')}{u.round}/{u.rounds}</div>
    <div className="absolute cute text-3xl text-amber-300" style={{ left: 700, top: 70 }}>{u.deadline && u.phase !== 'reveal' ? `⏱ ${secs(u.deadline)}s` : ''}</div>
    {u.phase === 'write' && <div className="absolute flex flex-wrap gap-4 justify-center" style={{ left: 40, width: 860, top: 200 }}>{u.order.map((id) => <div key={id} className={`rounded-3xl px-4 py-3 text-center border-4 ${u.written.includes(id) ? 'border-emerald-300 bg-emerald-300/20' : 'border-white/25 bg-white/10'}`}><div className="text-5xl"><Avatar a={by[id]?.avatar} size="1.3em" /></div><div className="font-bold">{by[id]?.name}</div><div>{u.written.includes(id) ? '✍️✅' : '🤔'}</div></div>)}</div>}
    {mu && <div className="absolute cute text-4xl text-center leading-tight" style={{ left: 40, width: 860, top: 130 }}>{tx(t, mu.prompt)}</div>}
    {mu && <div className="absolute grid grid-cols-2 gap-6" style={{ left: 40, width: 860, top: 270 }}>
      {[['A', mu.A, mu.a, u.last?.ca], ['B', mu.B, mu.b, u.last?.cb]].map(([k, text, who, c]) => (
        <div key={k} className={`rounded-3xl p-5 border-4 min-h-[220px] pop ${u.phase === 'reveal' && c > (k === 'A' ? u.last.cb : u.last.ca) ? 'bg-amber-300/25 border-amber-300' : 'bg-white/15 border-white/30'}`}>
          <div className="cute text-3xl leading-snug">{said(t, text)}</div>
          {u.phase === 'reveal' && <div className="mt-4 text-xl"><Avatar a={by[who]?.avatar} size="1.3em" /> {name(who)} · <b className="text-amber-300">{c} 🗳</b> {u.last.gain[who] >= 400 && <span className="text-emerald-300">🔥 +{u.last.gain[who]}</span>}<div className="text-sm opacity-80"><Faces ids={Object.entries(mu.votes).filter(([, x]) => x === who).map(([p]) => p)} by={by} /></div></div>}
        </div>))}
    </div>}
    {u.phase === 'vote' && mu && <div className="absolute text-center cute text-3xl opacity-80" style={{ left: 40, width: 860, top: 560 }}>🗳️ {mu.voted.length}/{mu.voters.length} {t('已投票', 'voted')}</div>}
    {u.phase === 'over' && <div className="absolute cute text-5xl text-amber-300 text-center pop" style={{ left: 40, width: 860, top: 250 }}>🎉 {t('游戏结束', 'Game over')}</div>}
    <TVPanel><Scores tv order={u.order} scores={u.scores} players={v.players} gain={u.last?.gain} /></TVPanel>
  </>
}
