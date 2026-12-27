import { Who } from '../ui'
import { useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import * as E from './engine'
import { DrawPad, StrokeSvg } from '../Draw'
import { COLORS } from '../../territory/map'
import { word as say, CATEGORY_EN } from '../../data/english/words'

const PENS = [...COLORS, '#2f9e44', '#8d5a2b'] // one each for up to ten painters

export const id = 'fakeartist', icon = '🎨', zh = '谁是假画家', en = 'Fake Artist', min = 4, max = 10
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

export function Settings({ settings, set }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">轮数 / Laps (每人每轮一笔)</div>
      <div className="flex gap-2">{[1, 2, 3].map((n) => <button key={n} onClick={() => set({ laps: n })} className={`flex-1 rounded-xl py-2 font-black ${settings.laps === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}</button>)}</div>
    </div>
  )
}

export function Rules({ big }) {
  const cls = big ? 'text-2xl gap-4' : 'text-base gap-3'
  return (
    <div className={`flex flex-col ${cls}`}>
      <div><b className="text-amber-300">目标 Goal</b>：大家一起合画同一幅画，但有一个「假画家」不知道画的是什么！ / Everyone draws one shared picture – but one Fake Artist doesn't know the word.</div>
      <div><b className="text-amber-300">看词 Word</b>：手机上按住看词。真画家看到题目，假画家只看到类别。 / Hold to peek: real artists see the word, the fake only sees the category.</div>
      <div><b className="text-amber-300">画画 Draw</b>：轮流画一笔（只有一笔！）。要让真画家看出你知道答案，又不能让假画家猜出来。 / Take turns adding ONE stroke. Prove you know the word without making it too obvious.</div>
      <div><b className="text-amber-300">投票 Vote</b>：画完后秘密投票找出假画家。抓到了，假画家还有一次机会猜词；没抓到，假画家获胜。 / Then vote for the fake. If caught, the fake gets one guess at the word; if not caught, the fake wins.</div>
    </div>
  )
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [peek, setPeek] = useState(false)
  const [stroke, setStroke] = useState(null)
  const [guess, setGuess] = useState('')
  const [padKey, setPadKey] = useState(0)
  // a line drawn but never sent (time ran out) must not sit there for the next turn
  const step = `${pub.mg.phase}:${pub.mg.turn}`
  const [drawnAt, setDrawnAt] = useState(step)
  if (drawnAt !== step) { setDrawnAt(step); setStroke(null); setGuess(''); setPadKey((k) => k + 1) }
  if (!m) return <div className="flex-1 flex items-center justify-center opacity-70 p-6 text-center">{t('这局你是围观群众～', 'Spectating this game.')}</div>
  const byId = Object.fromEntries(pub.players.map((p) => [p.id, p]))
  const nm = (id) => <Who p={byId[id]} />
  const myColor = PENS[u.order.indexOf(me.pid) % PENS.length]
  const myTurn = u.current === me.pid
  const left = u.deadline ? Math.max(0, Math.ceil((u.deadline - Date.now()) / 1000)) : 0
  const pk = { onPointerDown: () => setPeek(true), onPointerUp: () => setPeek(false), onPointerLeave: () => setPeek(false), onPointerCancel: () => setPeek(false), onContextMenu: (e) => e.preventDefault() }
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <button {...pk} className="rounded-3xl bg-white/15 border-4 border-dashed border-white/40 py-3 px-3 touch-none">
        {peek
          ? m.fake ? <div className="cute text-2xl text-rose-300 pop">🎭 {t('你是假画家！', 'You are the FAKE!')}<div className="text-base text-white/90">{t('类别', 'Category')}：{say(t, m.category, CATEGORY_EN)}</div></div>
            : <div className="pop"><div className="text-sm opacity-80">{t('类别', 'Category')}：{say(t, m.category, CATEGORY_EN)}</div><div className="cute text-4xl text-amber-300">{say(t, m.word)}</div></div>
          : <div className="cute text-2xl opacity-70">🙈 {t('按住看题目', 'Hold to see the word')}</div>}
      </button>

      {u.phase === 'draw' && (
        <>
          <div className="flex items-center"><div className="font-bold">{t('第', 'Stroke ')}{u.turn + 1}/{u.total}{t('笔', '')}</div><div className="ml-auto font-black text-amber-300">⏱ {left}s</div></div>
          {myTurn ? (
            <>
              <div className="cute text-xl text-amber-300 pop">✏️ {t('轮到你画一笔！', 'Your stroke!')}</div>
              <DrawPad key={padKey} single color={myColor} under={u.strokes} onChange={(s) => setStroke(s[0] || null)} />
              <div className="flex gap-2">
                <button onClick={() => { setStroke(null); setPadKey((k) => k + 1) }} className="rounded-2xl bg-white/20 px-5 font-black">↩ {t('重画', 'Redo')}</button>
                <button disabled={!stroke} onClick={() => { send({ a: 'stroke', stroke }); setStroke(null); setPadKey((k) => k + 1) }} className="btn bg-emerald-500 flex-1">{t('提交这一笔', 'Submit stroke')}</button>
              </div>
            </>
          ) : (
            <>
              <StrokeSvg strokes={u.strokes} className="w-full" />
              <div className="text-center opacity-80">{t('轮到', "It's")} {nm(u.current)} {t('画', 'turn')}…</div>
            </>
          )}
        </>
      )}

      {u.phase === 'vote' && (
        <>
          <StrokeSvg strokes={u.strokes} className="w-full" />
          <div className="font-bold">🗳️ {t('谁是假画家？', 'Who is the fake?')} ({u.voted.length}/{u.order.length}) ⏱ {left}s</div>
          {u.voted.includes(me.pid) ? <div className="text-center text-emerald-300 font-black">{t('已投票 ✓', 'Voted ✓')}</div>
            : <div className="grid grid-cols-2 gap-2">{u.order.filter((id) => id !== me.pid).map((id) => <button key={id} onClick={() => send({ a: 'vote', target: id })} className="btn bg-rose-500 !text-base">{nm(id)}</button>)}</div>}
        </>
      )}

      {u.phase === 'guess' && (
        <div className="rounded-3xl bg-white/10 p-3 text-center flex flex-col gap-2">
          <div className="cute text-2xl">{t('抓到了！', 'Caught!')} 🎭 {nm(u.fake)}</div>
          {m.fake ? <><div>{t('猜猜真正的词（猜对就赢）', 'Guess the real word – win if right!')}</div><input value={guess} onChange={(e) => setGuess(e.target.value)} className="rounded-xl bg-black/30 px-3 py-3 text-2xl text-center" /><button disabled={!guess.trim()} onClick={() => send({ a: 'guess', text: guess })} className="btn bg-emerald-500">{t('提交', 'Submit')}</button></>
            : <div className="opacity-80">{t('等待假画家猜词…', 'Waiting for the fake to guess…')} ⏱ {left}s</div>}
        </div>
      )}

      {u.phase === 'over' && (
        <div className="rounded-3xl bg-amber-400/20 border-4 border-amber-400 p-3 text-center pop">
          <div className="cute text-3xl text-amber-300">{u.winner === 'fake' ? t('假画家获胜 🎭', 'The Fake wins 🎭') : t('真画家获胜 🎨', 'Real artists win 🎨')}</div>
          <div className="mt-1">{t('假画家是', 'The fake was')} {nm(u.fake)} · {t('词是', 'word')}「{say(t, u.word)}」</div>
          {u.guess && <div className="text-sm opacity-80">{t('假画家猜的是', 'Guessed')}「{say(t, u.guess)}」</div>}
        </div>
      )}
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg
  const byId = Object.fromEntries(v.players.map((p) => [p.id, p]))
  const left = u.deadline ? Math.max(0, Math.ceil((u.deadline - Date.now()) / 1000)) : 0
  const colorOf = (id) => PENS[u.order.indexOf(id) % PENS.length]
  const votesFor = (id) => (u.lastVotes ? Object.values(u.lastVotes).filter((x) => x === id).length : 0)
  return (
    <>
      <div className="absolute cute text-4xl" style={{ left: 40, top: 66 }}>🎨 {t('类别', 'Category')}：<span className="text-amber-300">{say(t, u.category, CATEGORY_EN)}</span></div>
      <div className="absolute rounded-[2rem] overflow-hidden border-8 border-white/70 shadow-2xl" style={{ left: 40, top: 118, width: 860, height: 590 }}>
        <StrokeSvg strokes={u.strokes} className="w-full h-full" />
      </div>
      <div className="tvpanel absolute p-4" style={{ left: 930, top: 64, width: 335, bottom: 20 }}>
        {u.phase === 'draw' && <div className="mb-2"><div className="cute text-2xl">{t('第', 'Stroke ')}{u.turn + 1}/{u.total}{t('笔', '')}</div><div className="cute text-3xl text-amber-300">⏱ {left}s</div></div>}
        {u.phase === 'vote' && <div className="mb-2 cute text-2xl">🗳️ {t('投票中', 'Voting')} ({u.voted.length}/{u.order.length}) <span className="text-amber-300">⏱ {left}s</span></div>}
        {u.phase === 'guess' && <div className="mb-2 cute text-2xl text-amber-300">🎭 {name(u.fake)} {t('被抓到！正在猜词…', 'caught! guessing…')} ⏱ {left}s</div>}
        {u.phase === 'over' && <div className="mb-2 pop"><div className="cute text-3xl text-amber-300">{u.winner === 'fake' ? t('假画家获胜 🎭', 'Fake wins 🎭') : t('真画家获胜 🎨', 'Artists win 🎨')}</div><div className="text-lg">{t('词', 'Word')}：「<b className="text-emerald-300">{say(t, u.word)}</b>」</div>{u.guess && <div className="opacity-80">{t('猜的是', 'Guess')}「{say(t, u.guess)}」</div>}</div>}
        {u.order.map((id) => (
          <div key={id} className={`flex items-center gap-2 rounded-2xl px-2 py-1.5 mb-1 border-2 ${u.current === id ? 'border-amber-300 bg-amber-300/20 bob' : 'border-transparent'}`}>
            <span className="w-4 h-4 rounded-full flex-none" style={{ background: colorOf(id) }} />
            <span className="text-2xl"><Avatar a={byId[id]?.avatar} size="1.3em" /></span>
            <span className="font-extrabold truncate flex-1 text-lg">{byId[id]?.name}</span>
            {u.phase === 'vote' && <span>{u.voted.includes(id) ? '🗳️' : '⏳'}</span>}
            {u.fake === id && <span className="text-xl">🎭</span>}
            {u.lastVotes && votesFor(id) > 0 && <span className="bg-rose-500 text-[#35165f] rounded-full px-2 font-black">{votesFor(id)}🗳</span>}
          </div>
        ))}
        <div className="absolute bottom-3 left-4 right-4 text-sm opacity-70">{t('手机上按住看题目；假画家只知道类别', 'Peek on your phone – the fake only knows the category')}</div>
      </div>
    </>
  )
}
