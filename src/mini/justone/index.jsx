import { fresh } from '../fresh'
import { useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { shuffle } from '../../poker/engine'
import { CODE_WORDS } from '../../data/codenamesWords'
import { word as say, isWord, WORD_EN } from '../../data/english/words'
import { secs, byIdOf, Spectator, RulesBox, R } from '../ui'
import { useT } from '../../i18n'

export const id = 'justone', icon = '☝️', zh = '只言片语', en = 'Just One', min = 3, max = 10
export const defaults = { rounds: 0 } // 0 = everyone guesses equally often, at least 8 rounds
const CLUE_MS = 45000, GUESS_MS = 40000, REVEAL_MS = 8000
const norm = (s) => String(s || '').trim().replace(/\s+/g, '').toLowerCase()
const same = (a, b) => a === b || (a.length > 1 && b.includes(a)) || (b.length > 1 && a.includes(b))
// a clue may not contain the word or be part of it, whichever language it is written in
const givesAway = (clue, w) => {
  const c = norm(clue), zh = norm(w), en = norm(WORD_EN[w])
  return c.includes(zh) || zh.includes(c) || (!!en && (c === en || c.includes(en) || (c.length >= 3 && en.includes(c))))
}

export function create(ids, { rounds = 0 }, ctx) {
  const total = rounds > 0 ? rounds : ids.length * Math.ceil(8 / ids.length)
  const order = shuffle(ids)
  const st = { phase: 'clue', round: 0, rounds: total, order, words: fresh('justone', CODE_WORDS, total), clues: {}, valid: null, guess: null, score: 0, results: [], deadline: null }
  startRound(st, ctx); return st
}
const guesser = (st) => st.order[st.round % st.order.length]
const arm = (st, ms, ctx) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
function startRound(st, ctx) { st.phase = 'clue'; st.clues = {}; st.valid = null; st.guess = null; arm(st, CLUE_MS, ctx) }
function dedupe(st, ctx) {
  const list = Object.entries(st.clues).map(([pid, text]) => ({ pid, text, n: norm(text) }))
  st.valid = list.map((c) => ({ ...c, ok: !list.some((o) => o !== c && same(c.n, o.n)) }))
  if (!st.valid.some((c) => c.ok)) { st.results.push({ word: st.words[st.round], ok: false, skipped: true }); st.guess = ''; st.phase = 'reveal'; arm(st, REVEAL_MS, ctx); return }
  st.phase = 'guess'; arm(st, GUESS_MS, ctx)
}
function resolve(st, ctx) {
  const ok = isWord(st.guess, st.words[st.round])
  if (ok) st.score++
  st.results.push({ word: st.words[st.round], ok, guess: st.guess })
  st.phase = 'reveal'; arm(st, REVEAL_MS, ctx)
}
function next(st, ctx) { if (st.round + 1 >= st.rounds) { st.phase = 'over'; arm(st, 0, ctx) } else { st.round++; startRound(st, ctx) } }
export function handle(st, pid, m, ctx) {
  if (m.a === 'next' && ctx.isHost) {
    if (st.phase === 'clue') { Object.keys(st.clues).length ? dedupe(st, ctx) : next(st, ctx) } else if (st.phase === 'guess') { st.guess = st.guess ?? ''; resolve(st, ctx) } else if (st.phase === 'reveal') next(st, ctx)
    return null
  }
  if (!st.order.includes(pid)) return null
  if (m.a === 'clue' && st.phase === 'clue') {
    if (pid === guesser(st)) return 'you are guessing'
    const text = String(m.text || '').trim().slice(0, 24)
    if (!text) return 'write a clue'
    if (givesAway(text, st.words[st.round])) return 'the clue cannot contain the word'
    st.clues[pid] = text
    if (st.order.filter((i) => i !== guesser(st)).every((i) => st.clues[i])) dedupe(st, ctx)
  }
  if (m.a === 'guess' && st.phase === 'guess') {
    if (pid !== guesser(st)) return 'not your turn'
    st.guess = String(m.text || '').trim().slice(0, 24); resolve(st, ctx)
  }
  return null
}
export function onTimer(st, n, ctx) {
  if (st.phase === 'clue') { Object.keys(st.clues).length ? dedupe(st, ctx) : next(st, ctx) }
  else if (st.phase === 'guess') { st.guess = st.guess ?? ''; resolve(st, ctx) }
  else if (st.phase === 'reveal') next(st, ctx)
}
export function pub(st) {
  const show = st.phase === 'reveal' || st.phase === 'over'
  return {
    phase: st.phase, round: st.round, rounds: st.rounds, order: st.order, guesser: st.phase === 'over' ? null : guesser(st), deadline: st.deadline, score: st.score,
    written: Object.keys(st.clues),
    clues: st.phase === 'guess' || show ? (st.valid || []).map((c) => (show || c.ok ? { pid: show ? c.pid : null, text: c.ok ? c.text : null, ok: c.ok, ...(show ? { raw: c.text } : {}) } : { pid: null, text: null, ok: false })) : null,
    word: show && st.phase !== 'over' ? st.words[st.round] : null, guess: show ? st.guess : null, results: st.results,
  }
}
export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const g = pid === guesser(st)
  return { guesser: g, word: !g && st.phase !== 'over' ? st.words[st.round] : null, clue: st.clues[pid] || null }
}

export function Settings({ settings, set }) {
  const { t } = useT()
  return <div><div className="font-bold">回合 / Rounds</div><div className="flex gap-2">{[0, 8, 10, 13].map((n) => <button key={n} onClick={() => set({ rounds: n })} className={`flex-1 rounded-xl py-2 font-black ${settings.rounds === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n === 0 ? t('自动', 'Auto') : n}</button>)}</div></div>
}
export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="合作游戏 Co-op">大家是一队！每回合一位玩家当「猜词人」，看不到答案，其他人都能看到那个神秘词。 / Everyone is on one team. One guesser per round can't see the secret word.</R>
    <R k="写线索 Clue">其他人各写<b>一个词</b>作为线索（不能含有答案）。 / Everyone else writes ONE-word clue.</R>
    <R k="重复作废 Cancel">相同、或一个包含另一个的线索会被<b>自动划掉</b>！所以要想得和别人不一样。 / Identical or overlapping clues are cancelled – be original!</R>
    <R k="猜 Guess">猜词人看着剩下的线索猜答案。猜对全队 +1 分。 / The guesser sees the surviving clues and guesses. +1 for the team if right.</R>
  </RulesBox>
}
export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [text, setText] = useState('')
  const [k0, setK0] = useState(u?.round + u?.phase)
  if (k0 !== u?.round + u?.phase) { setK0(u?.round + u?.phase); setText('') }
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players)
  return (
    <div className="flex-1 flex flex-col p-3 gap-3 overflow-auto">
      <div className="flex"><div className="cute text-xl">{u.round + 1}/{u.rounds} · {t('团队得分', 'Team')} {u.score}</div><div className="ml-auto font-black text-amber-300">⏱ {secs(u.deadline)}s</div></div>
      {u.guesser && <div className="text-center opacity-90">🤔 {t('猜词人', 'Guesser')}：<Avatar a={by[u.guesser]?.avatar} size="1.3em" /> {by[u.guesser]?.name}</div>}
      {m.word && <div className="rounded-3xl bg-amber-400/20 border-4 border-amber-300 p-4 text-center"><div className="text-sm opacity-80">{t('神秘词（别告诉猜词人！）', 'Secret word (shh!)')}</div><div className="cute text-5xl text-amber-200">{say(t, m.word)}</div></div>}
      {u.phase === 'clue' && (m.guesser ? <div className="text-center cute text-2xl py-8">🙈 {t('闭眼！大家正在写线索…', 'Eyes closed! Others are writing clues…')}<div className="text-base opacity-70 mt-2">{u.written.length}/{u.order.length - 1}</div></div>
        : m.clue ? <div className="rounded-2xl bg-emerald-400/20 p-4 text-center"><div className="text-3xl">✅</div><div className="cute text-xl">{t('你的线索', 'Your clue')}：「{say(t, m.clue)}」</div><div className="opacity-70">{u.written.length}/{u.order.length - 1}</div></div>
          : <><input value={text} onChange={(e) => setText(e.target.value)} maxLength={t(8, 20)} placeholder={t('一个词作线索', 'One-word clue')} className="rounded-2xl bg-white/15 px-4 py-4 text-xl" /><button disabled={!text.trim()} onClick={() => send({ a: 'clue', text })} className="btn bg-emerald-500">{t('提交线索', 'Submit clue')}</button></>)}
      {u.phase === 'guess' && <div className="flex flex-wrap gap-2 justify-center">{u.clues.map((c, i) => <span key={i} className={`px-4 py-2 rounded-2xl cute text-2xl ${c.ok ? 'bg-white/20' : 'bg-rose-500/30 line-through opacity-60'}`}>{c.ok ? say(t, c.text) : '❌'}</span>)}</div>}
      {u.phase === 'guess' && m.guesser && <><input value={text} onChange={(e) => setText(e.target.value)} maxLength={t(10, 20)} placeholder={t('你猜是…', 'Your guess…')} className="rounded-2xl bg-white/15 px-4 py-4 text-xl" /><button disabled={!text.trim()} onClick={() => send({ a: 'guess', text })} className="btn bg-emerald-500">{t('猜！', 'Guess!')}</button></>}
      {u.phase === 'guess' && !m.guesser && <div className="text-center opacity-70">{t('等待猜词人…不许提示！', 'Waiting… no hints!')}</div>}
      {u.phase === 'reveal' && <div className="text-center cute text-3xl pop">{u.results[u.results.length - 1]?.ok ? '🎉' : '😅'} {t('答案', 'Answer')}：{say(t, u.word)}</div>}
    </div>
  )
}
export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players)
  const many = u.order.length > 8 // nine or ten players: smaller clue cards
  return <>
    <div className="absolute cute text-3xl" style={{ left: 40, top: 70 }}>☝️ {u.round + 1}/{u.rounds} · {t('团队得分', 'Team score')} <span className="text-amber-300">{u.score}</span></div>
    <div className="absolute cute text-3xl text-amber-300" style={{ right: 60, top: 70 }}>{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</div>
    {u.guesser && <div className="absolute cute text-4xl text-center" style={{ left: 40, width: 1200, top: 130 }}>🤔 {t('猜词人', 'Guesser')}：<Avatar a={by[u.guesser]?.avatar} size="1.3em" /> {name(u.guesser)}　<span className="text-2xl opacity-80">{t('请闭眼，别偷看！', "don't peek!")}</span></div>}
    {u.phase === 'clue' && <div className="absolute flex flex-wrap gap-4 justify-center" style={{ left: 60, width: 1160, top: 280 }}>{u.order.filter((i) => i !== u.guesser).map((id) => <div key={id} className={`rounded-3xl px-4 py-3 text-center border-4 ${u.written.includes(id) ? 'border-emerald-300 bg-emerald-300/20' : 'border-white/25 bg-white/10'}`}><div className="text-5xl"><Avatar a={by[id]?.avatar} size="1.3em" /></div><div className="font-bold">{by[id]?.name}</div><div>{u.written.includes(id) ? '✍️✅' : '🤔'}</div></div>)}</div>}
    {u.clues && u.phase !== 'over' && <div className={`absolute flex flex-wrap justify-center content-center ${many ? 'gap-3' : 'gap-5'}`} style={{ left: 60, width: 1160, top: 230, height: 300 }}>{u.clues.map((c, i) => <div key={i} className={`rounded-3xl cute pop ${many ? 'px-4 py-2 text-3xl' : 'px-6 py-4 text-5xl'} ${c.ok ? 'bg-white/20 border-4 border-white/40' : 'bg-rose-500/25 border-4 border-rose-400/50 line-through opacity-70'}`}>{u.phase === 'guess' ? (c.ok ? say(t, c.text) : '❌') : (say(t, c.raw) || '?')}{u.phase !== 'guess' && !c.ok && ' ❌'}</div>)}</div>}
    {u.phase === 'guess' && <div className="absolute text-center cute text-3xl opacity-80" style={{ left: 60, width: 1160, top: 600 }}>{t('相同的线索已被划掉 ❌ · 猜词人正在猜…', 'Duplicate clues are crossed out ❌ · guessing…')}</div>}
    {u.phase === 'reveal' && <div className="absolute text-center cute pop" style={{ left: 60, width: 1160, top: 560 }}><div className="text-5xl">{u.results[u.results.length - 1]?.ok ? '🎉' : '😅'} {t('答案', 'Answer')}：<span className="text-amber-300">{say(t, u.word)}</span></div>{u.guess && <div className="text-2xl opacity-80 mt-1">{t('猜的是', 'Guess')}「{say(t, u.guess)}」</div>}</div>}
    {u.phase === 'over' && <div className="absolute cute text-center pop" style={{ left: 60, width: 1160, top: 240 }}><div className="text-6xl text-amber-300">🎉 {t('团队得分', 'Team score')} {u.score}/{u.rounds}</div><div className="text-3xl mt-4">{u.results.map((r, i) => <span key={i} className="mx-2">{r.ok ? '✅' : '❌'}{say(t, r.word)}</span>)}</div></div>}
  </>
}
