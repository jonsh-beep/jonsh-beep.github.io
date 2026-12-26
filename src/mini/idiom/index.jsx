import { useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { shuffle } from '../../poker/engine'
import { IDIOMS } from '../../data/idioms'
import { secs, byIdOf, Scores, TVPanel, Spectator, RulesBox, R } from '../ui'

export const id = 'idiom', icon = '🀄', zh = '成语接龙', en = 'Idiom Chain', min = 2, max = 10
export const defaults = { lives: 3, seconds: 25 }
const HAN = /^[\u4e00-\u9fa5]{4}$/
const starts = {}
IDIOMS.forEach((w) => { (starts[w[0]] ??= []).push(w) })

export function create(ids, { lives = 3, seconds = 25 }, ctx) {
  const pool = IDIOMS.filter((w) => (starts[w[3]] || []).length >= 2)
  const first = pool[Math.floor(Math.random() * pool.length)]
  const order = shuffle(ids)
  const st = { phase: 'turn', order, lives: Object.fromEntries(ids.map((i) => [i, lives])), scores: Object.fromEntries(ids.map((i) => [i, 0])), turn: 0, chain: [{ w: first, by: null, ok: true }], used: [first], seconds, note: null, winner: null, deadline: null }
  arm(st, ctx); return st
}
const alive = (st) => st.order.filter((i) => st.lives[i] > 0)
const cur = (st) => st.order[st.turn % st.order.length]
const need = (st) => st.chain[st.chain.length - 1].w[3]
function arm(st, ctx) { st.deadline = Date.now() + st.seconds * 1000; ctx?.timer('t', st.seconds * 1000) }
function advance(st, ctx) {
  const a = alive(st)
  if (a.length <= 1) { st.phase = 'over'; st.winner = a[0] || null; st.deadline = null; ctx?.timer('t', null); return }
  do { st.turn++ } while (st.lives[cur(st)] <= 0)
  arm(st, ctx)
}
function fail(st, ctx, why) { const p = cur(st); st.lives[p]--; st.note = { p, why }; advance(st, ctx) }
export function handle(st, pid, m, ctx) {
  if (m.a === 'next' && ctx.isHost && st.phase === 'turn') { fail(st, ctx, 'skip'); return null }
  if (m.a === 'say' && st.phase === 'turn') {
    if (pid !== cur(st)) return 'not your turn'
    const w = String(m.text || '').trim()
    if (!HAN.test(w)) return '请输入四字成语 / needs a 4-character idiom'
    if (w[0] !== need(st)) return `要以「${need(st)}」开头 / must start with ${need(st)}`
    if (st.used.includes(w)) return '已经用过了 / already used'
    const ok = IDIOMS.includes(w)
    st.used.push(w); st.chain.push({ w, by: pid, ok }); st.scores[pid] += ok ? 2 : 1; st.note = null
    advance(st, ctx)
  }
  return null
}
export function onTimer(st, n, ctx) { if (st.phase === 'turn') fail(st, ctx, 'timeout') }
export const pub = (st) => ({ phase: st.phase, order: st.order, lives: st.lives, scores: st.scores, turn: st.phase === 'over' ? null : cur(st), need: need(st), chain: st.chain.slice(-8), total: st.chain.length, deadline: st.deadline, note: st.note, winner: st.winner })
export const priv = (st, pid) => (st.order.includes(pid) ? {} : null)

export function Settings({ settings, set }) {
  return <div className="flex flex-col gap-1"><div className="font-bold">生命 / Lives</div><div className="flex gap-2">{[1, 2, 3, 5].map((n) => <button key={n} onClick={() => set({ lives: n })} className={`flex-1 rounded-xl py-2 font-black ${settings.lives === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}</button>)}</div>
    <div className="font-bold mt-1">每回合秒数 / Seconds</div><div className="flex gap-2">{[15, 25, 40].map((n) => <button key={n} onClick={() => set({ seconds: n })} className={`flex-1 rounded-xl py-2 font-black ${settings.seconds === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}</button>)}</div></div>
}
export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="玩法 How">轮流接成语：下一个成语必须以上一个成语的<b>最后一个字</b>开头（同字，不需同音）。 / Take turns: your idiom must start with the LAST character of the previous one.</R>
    <R k="规则 Rules">必须是四个汉字，不能重复。超时或接不上就扣一条命，命用完就淘汰。 / 4 characters, no repeats. Timeout or fail = lose a life; 0 lives = out.</R>
    <R k="积分 Score">词库里的成语 +2；词库没有的四字词也接受但只 +1（游戏不会判对错，请大家自觉）。最后留下的人获胜。 / Dictionary idioms +2, unknown 4-char phrases +1 (the game cannot judge them, so play fair). Last one standing wins.</R>
  </RulesBox>
}
export function Phone({ pub, me, send, t, err }) {
  const u = pub.mg, m = me.mg
  const [text, setText] = useState('')
  const [saidAt, setSaidat] = useState(`${pub.mg.turn}:${pub.mg.total}`)
  if (saidAt !== `${pub.mg.turn}:${pub.mg.total}`) { setSaidat(`${pub.mg.turn}:${pub.mg.total}`); setText('') }
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players)
  const mine = u.turn === me.pid, dead = u.lives[me.pid] <= 0
  return (
    <div className="flex-1 flex flex-col p-3 gap-3 overflow-auto">
      <div className="flex"><div className="cute text-xl">{'❤️'.repeat(Math.max(0, u.lives[me.pid]))}{dead && '💀'}</div><div className="ml-auto font-black text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</div></div>
      <div className="rounded-3xl bg-white/10 p-3 text-center"><div className="opacity-70 text-sm">{t('上一个', 'Previous')}</div><div className="cute text-4xl">{u.chain[u.chain.length - 1].w}</div><div className="mt-1">{t('请以', 'Start with')} <b className="cute text-4xl text-amber-300">「{u.need}」</b> {t('开头', '')}</div></div>
      {u.phase === 'turn' && (mine ? <>
        <div className="cute text-xl text-amber-300 pop">✏️ {t('轮到你！', 'Your turn!')}</div>
        <input autoFocus value={text} onChange={(e) => setText(e.target.value)} maxLength={4} placeholder={`${u.need}…`} className="rounded-2xl bg-white/15 px-4 py-4 text-3xl text-center tracking-widest" />
        <button disabled={text.length !== 4} onClick={() => { send({ a: 'say', text }); setText('') }} className="btn bg-emerald-500">{t('接！', 'Go!')}</button>
      </> : <div className="text-center opacity-80 py-3">{t('轮到', 'Now:')} <Avatar a={by[u.turn]?.avatar} size="1.3em" /> {by[u.turn]?.name}…</div>)}
      {u.note && <div className="text-center text-rose-300 text-sm">{by[u.note.p]?.name} {u.note.why === 'timeout' ? t('超时 −❤️', 'timed out −❤️') : t('被跳过 −❤️', 'skipped −❤️')}</div>}
      {u.phase === 'over' && <div className="rounded-2xl bg-amber-400/20 border-4 border-amber-400 p-3 text-center cute text-2xl pop">🏆 {u.winner ? by[u.winner]?.name : '—'}</div>}
      <Scores order={u.order} scores={u.scores} players={pub.players} />
    </div>
  )
}
export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players)
  return <>
    <div className="absolute cute text-3xl" style={{ left: 40, top: 70, textShadow: '0 2px 0 #24292e, 0 0 6px #24292e' }}>🀄 {t('已接', 'Chain')} {u.total}</div>
    <div className="absolute cute text-4xl text-amber-300" style={{ left: 700, top: 66, textShadow: '0 2px 0 #24292e, 0 0 6px #24292e' }}>{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</div>
    <div className="no-outline absolute flex flex-col gap-2 items-center justify-center" style={{ left: 250, width: 790, top: 250, height: 330, color: '#3b2a1a' }}>
      {u.chain.slice(0, -1).map((c, i) => <div key={i} className="cute text-3xl opacity-60">{c.w} {c.by && <span className="text-xl"><Avatar a={by[c.by]?.avatar} size="1.3em" />{!c.ok && '❓'}</span>}</div>)}
      <div className="cute text-8xl pop">{u.chain[u.chain.length - 1].w}</div>
      {u.phase === 'turn' && <div className="cute text-3xl mt-2"><Avatar a={by[u.turn]?.avatar} size="1.3em" /> {name(u.turn)}：{t('请以', 'start with')} <span className="text-amber-700 text-6xl align-middle">「{u.need}」</span></div>}
      {u.note && <div className="text-2xl text-rose-700">{name(u.note.p)} {u.note.why === 'timeout' ? t('超时 💔', 'timed out 💔') : t('被跳过 💔', 'skipped 💔')}</div>}
      {u.phase === 'over' && <div className="cute text-6xl text-amber-700 pop mt-6">🏆 {u.winner ? name(u.winner) : '—'}</div>}
    </div>
    <div className="absolute flex gap-2 justify-center flex-wrap" style={{ left: 40, width: 1200, top: 628 }}>
      {u.order.map((id) => <div key={id} className={`tvpanel flex items-center gap-1.5 rounded-xl px-2 py-1 text-sm ${u.turn === id ? 'ring-4 ring-amber-400' : ''} ${u.lives[id] <= 0 ? 'opacity-40' : ''}`}><Avatar a={by[id]?.avatar} size="1.5em" /><b className="truncate" style={{ maxWidth: 70 }}>{by[id]?.name}</b><span>{u.lives[id] > 0 ? '❤️'.repeat(u.lives[id]) : '💀'}</span><b>{u.scores[id]}</b></div>)}
    </div>
  </>
}
