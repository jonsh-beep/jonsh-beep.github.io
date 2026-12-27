import { useState } from 'react'
import * as E from './engine'
import { word as say } from '../../data/english/words'

export const id = 'codenames', icon = '🕵️‍♂️', zh = '代号', en = 'Codenames', min = 4, max = 10
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

export function Rules({ big }) {
  const cls = big ? 'text-2xl gap-4' : 'text-base gap-3'
  return (
    <div className={`flex flex-col ${cls}`}>
      <div><b className="text-amber-300">目标 Goal</b>：红蓝两队比赛，先找出本队所有词的一队获胜！ / Red vs Blue – first team to find all its words wins.</div>
      <div><b className="text-amber-300">队长 Spymaster</b>：每队一位队长，只有队长的手机能看到哪个词是哪种颜色。队长给<b>一个词 + 一个数字</b>（如「食物 3」），暗示有几个词与它相关。 / Only spymasters see the colour key. Give a one-word clue + number.</div>
      <div><b className="text-amber-300">队员 Operatives</b>：在手机上点选词（最多 数字+1 次）。猜对继续，猜到别队/中立词就换队。 / Tap words to guess. Right = keep going; wrong or neutral = turn ends.</div>
      <div><b className="text-amber-300">刺客 Assassin</b>：猜到黑色刺客牌，立刻输掉比赛！ / Touch the assassin card and your team loses instantly!</div>
    </div>
  )
}

const BG = { red: 'bg-rose-500', blue: 'bg-sky-500', neutral: 'bg-amber-100 !text-[#35165f]', assassin: 'bg-black' }
const TINT = { red: 'border-rose-400 bg-rose-500/30', blue: 'border-sky-400 bg-sky-500/30', neutral: 'border-amber-100/70 bg-amber-100/15', assassin: 'border-black bg-black/60' }
const TEAM = { red: ['红队', 'Red'], blue: ['蓝队', 'Blue'] }
const teamName = (t, k) => t(...TEAM[k])

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [sel, setSel] = useState(null)
  const [word, setWord] = useState('')
  const [num, setNum] = useState(1)
  const [at, setAt] = useState(`${u.phase}:${u.turn}:${u.words[0]}`)
  if (at !== `${u.phase}:${u.turn}:${u.words[0]}`) { setAt(`${u.phase}:${u.turn}:${u.words[0]}`); setSel(null); setWord('') }
  if (!m) return <div className="flex-1 flex items-center justify-center opacity-70 p-6 text-center">{t('这局你是围观群众～', 'Spectating this game.')}</div>
  const byId = Object.fromEntries(pub.players.map((p) => [p.id, p]))
  const myTurn = u.turn === m.team
  const canPick = u.phase === 'guess' && myTurn && !m.spy
  const chosen = sel != null && !u.revealed[sel] ? sel : null // a teammate may have opened it first
  const keyColor = (i) => (m.colors ? m.colors[i] : u.colors[i])
  return (
    <div className="flex-1 flex flex-col p-2 gap-2 overflow-auto">
      <div className={`rounded-2xl px-3 py-2 flex items-center ${m.team === 'red' ? 'bg-rose-500/40' : 'bg-sky-500/40'}`}>
        <div className="font-black">{teamName(t, m.team)} · {m.spy ? '🕵️ ' + t('队长', 'Spymaster') : t('队员', 'Operative')}</div>
        <div className="ml-auto text-sm">🔴{u.remain.red} 🔵{u.remain.blue}</div>
      </div>
      {u.phase === 'over' ? (
        <div className="rounded-2xl bg-amber-400/20 border-4 border-amber-400 p-3 text-center pop"><div className="cute text-3xl text-amber-300">🏆 {teamName(t, u.winner)} {t('获胜', 'wins')}!</div><div className="text-sm">{u.why === 'assassin' ? t('对方踩到了刺客！', 'The other team hit the assassin!') : t('找齐了所有词', 'All words found')}</div></div>
      ) : (
        <div className="text-center">
          <div className="cute text-xl">{teamName(t, u.turn)}{t('的回合', "'s turn")}</div>
          {u.clue && <div className="cute text-3xl text-amber-300">「{say(t, u.clue.word)}」 {u.clue.num} <span className="text-base text-white/70">({t('还能猜', 'guesses')} {u.left})</span></div>}
          {u.phase === 'clue' && !(myTurn && m.spy) && <div className="opacity-70">{t('等待队长出题…', 'Waiting for the spymaster…')}</div>}
        </div>
      )}
      {u.phase === 'clue' && myTurn && m.spy && (
        <div className="rounded-2xl bg-white/10 p-3 flex flex-col gap-2">
          <div className="font-bold">{t('给出线索：一个词 + 数字', 'Your clue: one word + a number')}</div>
          <div className="flex gap-2">
            <input value={word} onChange={(e) => setWord(e.target.value)} maxLength={t(8, 20)} placeholder={t('线索词', 'Clue')} className="flex-1 rounded-xl bg-black/30 px-3 py-3 text-xl min-w-0" />
            <select value={num} onChange={(e) => setNum(+e.target.value)} className="rounded-xl bg-black/30 px-3 text-xl">{[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n} value={n}>{n}</option>)}</select>
          </div>
          <button disabled={!word.trim()} onClick={() => send({ a: 'clue', word, num })} className="btn bg-emerald-500 !py-2">{t('发布线索', 'Send clue')}</button>
        </div>
      )}
      <div className="grid grid-cols-5 gap-1.5">
        {u.words.map((w, i) => {
          const rev = u.revealed[i], kc = keyColor(i)
          const cls = rev ? BG[u.colors[i]] + ' text-white opacity-90' : m.spy && kc ? 'border-2 ' + TINT[kc] : 'bg-white/15 border-2 border-transparent'
          return <button key={i} disabled={!canPick || rev} onClick={() => setSel(i)} className={`rounded-xl py-3 px-0.5 font-black leading-tight break-words min-w-0 ${t('text-[15px]', say(t, w).length > 7 ? 'text-[10px]' : 'text-[13px]')} ${cls} ${chosen === i ? 'ring-4 ring-amber-300' : ''}`}>{say(t, w)}</button>
        })}
      </div>
      {canPick && (
        <div className="flex gap-2">
          <button disabled={chosen == null} onClick={() => { send({ a: 'pick', i: chosen }); setSel(null) }} className="btn bg-emerald-500 flex-1 !py-2">{chosen != null ? t('确认：', 'Confirm: ') + say(t, u.words[chosen]) : t('点选一个词', 'Tap a word')}</button>
          <button onClick={() => send({ a: 'end' })} className="rounded-xl bg-white/15 px-3 font-black">{t('结束回合', 'End turn')}</button>
        </div>
      )}
      <div className="text-xs opacity-70 text-center">{u.teams.red.map((p) => '🔴' + byId[p]?.name + (u.spy.red === p ? '🕵️' : '')).join(' ')}<br />{u.teams.blue.map((p) => '🔵' + byId[p]?.name + (u.spy.blue === p ? '🕵️' : '')).join(' ')}</div>
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg
  const byId = Object.fromEntries(v.players.map((p) => [p.id, p]))
  return (
    <>
      <div className="absolute grid grid-cols-5 gap-2" style={{ left: 246, top: 120, width: 788, height: 478 }}>
        {u.words.map((w, i) => {
          const c = u.colors[i], rev = u.revealed[i]
          return (
            <div key={i} className={`rounded-2xl flex items-center justify-center text-center cute ${t('text-[30px]', say(t, w).length > 9 ? 'text-[21px]' : 'text-[26px]')} border-4 leading-tight ${rev ? BG[c] + ' text-white border-white/60 pop' : c ? (c === 'neutral' ? 'bg-white/15' : '') + ' border-white/20 ' + (c === 'assassin' ? 'bg-black/50' : c === 'red' ? 'bg-rose-500/40' : c === 'blue' ? 'bg-sky-500/40' : '') : 'bg-white/90 text-[#35165f] border-white'}`}>
              <span className={rev && c === 'assassin' ? '' : ''}>{say(t, w)}{rev && c === 'assassin' && ' 💀'}</span>
            </div>
          )
        })}
      </div>
      <div className="absolute rounded-2xl px-3 py-2 flex items-center gap-3 tvpanel" style={{ left: 236, top: 612, width: 808, height: 96 }}>
        <div className="flex gap-2">
          {['red', 'blue'].map((k) => <div key={k} className={`rounded-xl text-center px-3 py-1 border-4 ${u.turn === k && u.phase !== 'over' ? 'border-amber-300' : 'border-transparent'} ${k === 'red' ? 'bg-rose-500' : 'bg-sky-500'}`}><div className="cute text-3xl text-white leading-none">{u.remain[k]}</div><div className="text-xs font-black text-white">{teamName(t, k)}</div></div>)}
        </div>
        {u.phase === 'over' ? (
          <div className="pop flex-1 text-center"><div className="cute text-3xl text-amber-600">🏆 {teamName(t, u.winner)}</div><div className="text-sm opacity-80">{u.why === 'assassin' ? t('对方踩到刺客 💀', 'Assassin hit 💀') : t('找齐所有词！', 'All words found!')}</div></div>
        ) : (
          <div className="flex-1 text-center">
            <div className="cute text-xl">{teamName(t, u.turn)}{t('的回合', "'s turn")}</div>
            {u.clue ? <div className="cute text-3xl text-amber-600 pop leading-none">「{say(t, u.clue.word)}」{u.clue.num} <span className="text-base opacity-80">· {t('还能猜', 'Left')} {u.left}</span></div> : <div className="text-sm opacity-80">🕵️ {name(u.spy[u.turn])} {t('正在想线索…', 'is thinking of a clue…')}</div>}
          </div>
        )}
        <div className="text-xs leading-snug" style={{ maxWidth: 250 }}>
          {['red', 'blue'].map((k) => <div key={k}><b>{k === 'red' ? '🔴' : '🔵'}</b> {u.teams[k].map((p) => (u.spy[k] === p ? '🕵️' : '') + name(p)).join(' ')}</div>)}
        </div>
      </div>
    </>
  )
}
