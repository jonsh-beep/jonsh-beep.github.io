import { Faces } from '../ui'
import { useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import * as E from './engine'
import { WORD_EN } from '../../data/english/words'
import { FACT_EN } from '../../data/english/trivia'
import { FACTS } from '../../data/triviaFacts'

// each screen shows the question and answers in its own language; nobody can type the truth
// as a lie, so the option that matches the answer is the truth
const asked = (t, q) => t(q, FACT_EN[q]?.[0] ?? q)
const shown = (t, q, text) => t(text, (FACTS.find((f) => f[0] === q)?.[1] === text ? FACT_EN[q]?.[1] : WORD_EN[text]) ?? text)
const LETTERS = 'ABCDEFGHIJK' // ten lies and the truth
// with nine or ten players each answer stays on one line: the font shrinks as the text grows
const oneLine = (s) => Math.max(13, Math.min(22, Math.floor(360 / [...String(s)].reduce((n, c) => n + (c > '\u2e7f' ? 1 : 0.55), 0))))
export const id = 'trivia', icon = '🤥', zh = '瞎编大王', en = 'Bluff Trivia', min = 3, max = 10
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

export function Settings({ settings, set }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">题数 / Questions</div>
      <div className="flex gap-2">{[5, 8, 12, 20].map((n) => <button key={n} onClick={() => set({ rounds: n })} className={`flex-1 rounded-xl py-2 font-black ${settings.rounds === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}</button>)}</div>
    </div>
  )
}

export function Rules({ big }) {
  const cls = big ? 'text-2xl gap-4' : 'text-base gap-3'
  return (
    <div className={`flex flex-col ${cls}`}>
      <div><b className="text-amber-300">目标 Goal</b>：骗过朋友，也别被朋友骗！ / Fool your friends – and don't get fooled.</div>
      <div><b className="text-amber-300">写谎话 Lie</b>：电视显示一个真实冷知识，但关键词被挖空。在手机上写一个<b>最像真的假答案</b>。 / A real fact appears with a blank. Type your most believable fake answer.</div>
      <div><b className="text-amber-300">投票 Vote</b>：所有答案（含真答案）混在一起，选出你认为真的那个。不能投自己的。 / All answers are mixed with the real one – pick the truth. You can't vote for your own.</div>
      <div><b className="text-amber-300">得分 Scoring</b>：选中真答案 +1000；每个被你的谎话骗到的朋友 +500。 / +1000 for the truth, +500 for each friend who falls for your lie.</div>
    </div>
  )
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [text, setText] = useState('')
  const [k0, setK0] = useState(u?.round)
  if (k0 !== u?.round) { setK0(u?.round); setText('') }
  if (!m) return <div className="flex-1 flex items-center justify-center opacity-70 p-6 text-center">{t('这局你是围观群众～', 'Spectating this game.')}</div>
  const left = u.deadline ? Math.max(0, Math.ceil((u.deadline - Date.now()) / 1000)) : 0
  const byId = Object.fromEntries(pub.players.map((p) => [p.id, p]))
  return (
    <div className="flex-1 flex flex-col p-3 gap-3 overflow-auto">
      <div className="flex items-center"><div className="cute text-xl">{t('第', 'Q')}{u.round + 1}/{u.rounds}{t('题', '')}</div><div className="ml-auto font-black text-amber-300">⏱ {left}s</div></div>
      {u.question && <div className="rounded-3xl bg-white/10 p-3 cute text-2xl text-center">{asked(t, u.question)}</div>}
      {u.phase === 'write' && (m.lie
        ? <div className="rounded-2xl bg-emerald-400/20 p-4 text-center"><div className="text-4xl">✅</div><div className="cute text-xl">{t('你的谎话', 'Your lie')}：「{shown(t, u.question, m.lie)}」</div><div className="opacity-70 mt-1">{u.written.length}/{u.order.length} {t('已提交', 'done')}</div></div>
        : <>
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={t(20, 30)} placeholder={t('写一个像真的假答案', 'Write a believable lie')} className="rounded-2xl bg-white/15 px-4 py-4 text-xl" />
            <button disabled={!text.trim()} onClick={() => send({ a: 'lie', text })} className="btn bg-emerald-500">{t('提交谎话 🤥', 'Submit lie 🤥')}</button>
          </>)}
      {u.phase === 'vote' && (
        <>
          <div className="font-bold">🕵️ {t('哪个是真的？', 'Which one is true?')} ({u.voted.length}/{u.order.length})</div>
          <div className="flex flex-col gap-2">
            {u.options.map((o) => {
              const own = m.own.includes(o.id), picked = m.voted === o.id
              return <button key={o.id} disabled={own || m.voted != null} onClick={() => send({ a: 'vote', id: o.id })} className={`rounded-2xl px-4 py-3 text-xl font-black border-4 text-left ${picked ? 'bg-amber-400 text-[#35165f] border-white' : own ? 'bg-white/5 border-transparent opacity-50' : 'bg-white/15 border-transparent'}`}>{shown(t, u.question, o.text)}{own && <span className="text-sm font-normal"> {t('（你的）', '(yours)')}</span>}</button>
            })}
          </div>
        </>
      )}
      {(u.phase === 'reveal' || u.phase === 'over') && u.last && <div className="text-center cute text-3xl text-amber-300 pop">+{u.last.gain[me.pid]}</div>}
      <div className="rounded-2xl bg-white/10 p-2 mt-auto">
        <div className="font-bold text-sm mb-1">🏆 {t('积分', 'Scores')}</div>
        {[...u.order].sort((a, b) => u.scores[b] - u.scores[a]).map((id) => <div key={id} className="flex text-sm"><span><Avatar a={byId[id]?.avatar} size="1.3em" /> {byId[id]?.name}</span><span className="ml-auto font-black">{u.scores[id]}</span></div>)}
      </div>
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg
  const byId = Object.fromEntries(v.players.map((p) => [p.id, p]))
  const left = u.deadline ? Math.max(0, Math.ceil((u.deadline - Date.now()) / 1000)) : 0
  const voters = (oid) => (u.votes ? <Faces ids={Object.entries(u.votes).filter(([, o]) => o === oid).map(([p]) => p)} by={byId} /> : null)
  const many = u.order.length > 8 // nine or ten players: a tighter screen
  const byWho = (o) => (o.truth ? <b className="text-emerald-200">✅ {t('真答案！', 'THE TRUTH!')}</b> : <span>🤥 {o.authors.map((a) => <span key={a} className="mr-2"><Avatar a={byId[a]?.avatar} size="1.3em" />{name(a)}</span>)}</span>)
  const look = (o) => (u.phase === 'reveal' ? (o.truth ? 'bg-emerald-400/40 border-emerald-300' : 'bg-white/10 border-white/20 opacity-80') : 'bg-white/15 border-white/30')
  return (
    <>
      <div className="absolute cute text-3xl" style={{ left: 40, top: 70, textShadow: '0 2px 0 #24292e, 0 0 6px #24292e' }}>🤥 {t('第', 'Q')}{u.round + 1}/{u.rounds}{t('题', '')}</div>
      <div className="absolute cute text-3xl text-amber-300" style={{ left: 700, top: 70 }}>{u.phase !== 'reveal' && u.phase !== 'over' ? `⏱ ${left}s` : ''}</div>
      {u.question && !(many && u.options) && <div className="absolute cute text-4xl text-center leading-tight tvpanel rounded-2xl px-4 py-2" style={{ left: 170, width: 640, top: 105 }}>{asked(t, u.question)}</div>}
      {u.phase === 'write' && (
        <div className="absolute flex flex-wrap gap-4 justify-center" style={{ left: 40, width: 860, top: 380 }}>
          {u.order.map((id) => <div key={id} className={`rounded-3xl py-3 text-center border-4 ${many ? 'w-[156px] px-1' : 'px-4'} ${u.written.includes(id) ? 'border-emerald-300 bg-emerald-300/20' : 'border-white/25 bg-white/10'}`}><div className="text-5xl"><Avatar a={byId[id]?.avatar} size="1.3em" /></div><div className={`font-bold ${many ? 'truncate' : ''}`}>{byId[id]?.name}</div><div>{u.written.includes(id) ? '✍️✅' : '🤔'}</div></div>)}
        </div>
      )}
      {u.options && !many && (
        <div className="absolute grid grid-cols-2 gap-4" style={{ left: 40, width: 860, top: 300 }}>
          {u.options.map((o, i) => (
            <div key={o.id} className={`rounded-3xl px-5 py-4 border-4 pop ${look(o)}`}>
              <div className="cute text-3xl">{LETTERS[i]}. {shown(t, u.question, o.text)}</div>
              {u.phase === 'reveal' && <div className="mt-1 text-lg">{byWho(o)} <span className="float-right text-2xl">{voters(o.id)}</span></div>}
            </div>
          ))}
        </div>
      )}
      {u.options && many && (
        <div className="absolute flex flex-col gap-2" style={{ left: 40, width: 860, top: 105, bottom: 10 }}>
          {u.question && <div className="cute text-3xl text-center leading-tight tvpanel rounded-2xl px-4 py-2">{asked(t, u.question)}</div>}
          <div className="grid grid-cols-2 gap-2">
            {u.options.map((o, i) => (
              <div key={o.id} className={`rounded-2xl px-3 py-1 border-4 pop min-w-0 ${look(o)}`}>
                <div className="cute leading-8 truncate" style={{ fontSize: oneLine(shown(t, u.question, o.text)) }}>{LETTERS[i]}. {shown(t, u.question, o.text)}</div>
                {u.phase === 'reveal' && <div className="flex items-center gap-2 text-base leading-6"><span className="flex-1 min-w-0 truncate">{byWho(o)}</span><span className="shrink-0 whitespace-nowrap">{voters(o.id)}</span></div>}
              </div>
            ))}
          </div>
          {u.phase === 'vote' && <div className="mt-auto text-center cute text-2xl opacity-80">🗳️ {u.voted.length}/{u.order.length} {t('已投票', 'voted')}</div>}
        </div>
      )}
      {u.phase === 'vote' && !many && <div className="absolute text-center cute text-3xl opacity-80" style={{ left: 40, width: 860, top: 650 }}>🗳️ {u.voted.length}/{u.order.length} {t('已投票', 'voted')}</div>}
      {u.phase === 'over' && <div className="absolute cute text-6xl text-amber-300 text-center pop" style={{ left: 40, width: 860, top: 330 }}>🎉 {t('游戏结束', 'Game over')}</div>}
      <div className="absolute rounded-[2rem] p-4" style={{ left: 930, top: 64, width: 335, bottom: 20, background: 'rgba(255,255,255,.16)', border: '2px solid rgba(255,255,255,.2)' }}>
        <div className="cute text-2xl mb-2">🏆 {t('积分榜', 'Scoreboard')}</div>
        {[...u.order].sort((a, b) => u.scores[b] - u.scores[a]).map((id) => (
          <div key={id} className="flex items-center gap-2 rounded-2xl px-2 py-1.5 mb-1">
            <span className="text-2xl"><Avatar a={byId[id]?.avatar} size="1.3em" /></span><span className="font-extrabold truncate flex-1">{byId[id]?.name}</span>
            {u.last && <span className="text-emerald-300 font-black">+{u.last.gain[id]}</span>}
            <span className="font-black text-xl">{u.scores[id]}</span>
          </div>
        ))}
      </div>
    </>
  )
}
