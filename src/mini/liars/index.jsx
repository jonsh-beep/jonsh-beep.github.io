import { useState } from 'react'
import { shuffle } from '../../poker/engine'
import { secs, byIdOf, TVPanel, Spectator, RulesBox, R } from '../ui'

export const id = 'liars', icon = '🍻', zh = '骗子酒馆', en = "Liar's Bar", min = 2, max = 8
export const defaults = {}
const TURN_MS = 45000, RES_MS = 9000
const pick = (a) => a[Math.floor(Math.random() * a.length)]
export const FACE = { A: 'A', K: 'K', Q: 'Q', J: '🤡' }

export function deckFor(n) {
  const total = n >= 5 ? n * 5 : 20, j = Math.round(total * 0.1), rest = total - j, a = Math.floor(rest / 3)
  return [...Array(a).fill('A'), ...Array(a).fill('K'), ...Array(rest - 2 * a).fill('Q'), ...Array(j).fill('J')]
}
const ringAfter = (st, p) => { const i = st.order.indexOf(p); return st.order.slice(i + 1).concat(st.order.slice(0, i)).filter((x) => st.alive.includes(x)) }

export function create(ids, s, ctx) {
  const st = { order: ids.slice(), alive: ids.slice(), chambers: Object.fromEntries(ids.map((p) => [p, { bullet: 1 + Math.floor(Math.random() * 6), pulls: 0 }])), round: 0, phase: 'play', log: [], winner: null, deadline: null }
  newRound(st, ctx, null); return st
}
function newRound(st, ctx, starter) {
  st.round++
  const deck = shuffle(deckFor(st.alive.length))
  st.hands = Object.fromEntries(st.alive.map((p) => [p, deck.splice(0, 5)]))
  st.table = pick(['A', 'K', 'Q']); st.pile = 0; st.last = null; st.res = null; st.forced = false; st.phase = 'play'
  st.turn = starter && st.alive.includes(starter) ? starter : pick(st.alive)
  st.log.push({ k: 'round', table: st.table }); armTurn(st, ctx)
}
const armTurn = (st, ctx) => { st.deadline = Date.now() + TURN_MS; ctx?.timer('t', TURN_MS) }
function advance(st, from) {
  const after = ringAfter(st, from), holders = st.alive.filter((p) => st.hands[p].length > 0)
  const cand = after.find((p) => p !== from && st.hands[p].length > 0)
  if (!cand) { st.turn = after.find((p) => p !== from) || from; st.forced = true } else { st.turn = cand; st.forced = holders.length === 1 }
}
function playCards(st, pid, idx, ctx) {
  const hand = st.hands[pid], uniq = [...new Set(idx.map(Number))]
  if (uniq.length < 1 || uniq.length > 3 || uniq.some((i) => !(i >= 0 && i < hand.length))) return 'bad'
  const cards = uniq.sort((a, b) => b - a).map((i) => hand.splice(i, 1)[0])
  st.last = { pid, n: cards.length, cards }; st.pile += cards.length
  st.log.push({ k: 'play', pid, n: cards.length, table: st.table })
  advance(st, pid); armTurn(st, ctx); return null
}
function callLiar(st, ctx) {
  const L = st.last, truth = L.cards.every((c) => c === st.table || c === 'J')
  const loser = truth ? st.turn : L.pid, ch = st.chambers[loser]
  ch.pulls++; const dead = ch.pulls === ch.bullet
  st.res = { accused: L.pid, challenger: st.turn, cards: L.cards, truth, loser, dead, pull: ch.pulls }
  if (dead) st.alive = st.alive.filter((p) => p !== loser)
  st.log.push({ k: 'liar', challenger: st.turn, accused: L.pid, truth, loser, dead })
  st.phase = 'resolve'; st.deadline = Date.now() + RES_MS; ctx?.timer('t', RES_MS)
}
function afterResolve(st, ctx) {
  if (st.alive.length <= 1) { st.phase = 'over'; st.winner = st.alive[0] || null; st.deadline = null; ctx?.timer('t', null); return }
  const l = st.res.loser; newRound(st, ctx, st.alive.includes(l) ? l : ringAfter(st, l)[0])
}
function auto(st, ctx) {
  if (st.forced || st.hands[st.turn].length === 0) return st.last ? callLiar(st, ctx) : undefined
  playCards(st, st.turn, [0], ctx)
}
export function handle(st, pid, m, ctx) {
  if (m.a === 'next' && ctx.isHost) { if (st.phase === 'play') auto(st, ctx); else if (st.phase === 'resolve') afterResolve(st, ctx); return null }
  if (st.phase !== 'play' || pid !== st.turn) return null
  if (m.a === 'play') { if (st.forced) return 'forced'; return playCards(st, pid, Array.isArray(m.i) ? m.i : [], ctx) }
  if (m.a === 'liar' && st.last) callLiar(st, ctx)
  return null
}
export function onTimer(st, n, ctx) { if (st.phase === 'play') auto(st, ctx); else if (st.phase === 'resolve') afterResolve(st, ctx) }
export const pub = (st) => ({
  phase: st.phase, round: st.round, order: st.order, alive: st.alive, table: st.table, turn: st.turn, forced: st.forced, deadline: st.deadline, winner: st.winner,
  hands: Object.fromEntries(st.alive.map((p) => [p, st.hands[p].length])), last: st.last && { pid: st.last.pid, n: st.last.n }, pile: st.pile,
  pulls: Object.fromEntries(st.order.map((p) => [p, st.chambers[p].pulls])), res: st.phase === 'resolve' || st.phase === 'over' ? st.res : null, log: st.log.slice(-8),
})
export const priv = (st, pid) => (st.order.includes(pid) ? { hand: st.alive.includes(pid) ? st.hands[pid] : [], dead: !st.alive.includes(pid) } : null)

export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="牌局 Table">每轮电视宣布目标牌 A / K / Q，每人发 5 张牌（🤡小丑是万能牌，永远算对）。 / Each round a Table Card (A, K or Q) is announced; everyone gets 5 cards. 🤡 Jokers are wild.</R>
    <R k="出牌 Play">轮到你：选 1–3 张牌盖着打出，声称它们都是目标牌（可以说谎！）。下一位可以继续出牌，或喊「质疑」。 / On your turn play 1–3 cards face-down, claiming they match. The next player plays on, or calls LIAR.</R>
    <R k="开牌 LIAR">质疑成功（上家说谎）→ 上家开枪；质疑失败（牌全是真的）→ 质疑者开枪。 / If the last play was a lie the liar shoots; if it was true the challenger shoots.</R>
    <R k="轮盘 Roulette">每人一把 6 发弹仓、藏着 1 颗子弹。每次中枪机率越来越高，中弹出局，最后活着的人获胜！ / Everyone has a 6-chamber revolver with 1 hidden bullet. Last survivor wins.</R>
    <R k="手牌打光 Empty hand">打光手牌可暂时安全，除非下家立刻质疑你最后一手。只剩 1 人有牌时必须质疑。 / Playing your last cards is safe unless the next player calls LIAR; if only one player holds cards, they must call.</R>
  </RulesBox>
}

const Card = ({ k, back, small }) => <div className={`rounded-lg border-2 border-white/60 font-black flex items-center justify-center ${small ? 'w-9 h-12 text-lg' : 'w-14 h-20 text-3xl'} ${back ? 'bg-indigo-600' : 'bg-white text-slate-800'}`}>{back ? '🂠' : FACE[k]}</div>

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg, [sel, setSel] = useState([]), [peek, setPeek] = useState(false)
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), myTurn = u.turn === me.pid && u.phase === 'play'
  const toggle = (i) => setSel((s) => (s.includes(i) ? s.filter((x) => x !== i) : s.length < 3 ? [...s, i] : s))
  const hand = m.hand
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="flex items-center gap-2"><span className="cute text-xl">{t('目标牌', 'Table')}</span><span className="rounded-xl bg-amber-300 text-[#35165f] cute text-3xl px-3">{FACE[u.table]}</span><span className="ml-auto font-black text-amber-300">⏱ {secs(u.deadline)}s</span></div>
      {u.last && <div className="rounded-2xl bg-white/10 p-2 text-center">{by[u.last.pid]?.avatar} <b>{by[u.last.pid]?.name}</b> {t(`打出了 ${u.last.n} 张 ${FACE[u.table]}`, `played ${u.last.n} × ${FACE[u.table]}`)}</div>}
      {m.dead ? <div className="text-center cute text-2xl mt-6">💀 {t('你出局了', 'You are out')}</div> : u.phase === 'resolve' ? <div className="text-center mt-6 cute text-2xl">{u.res.dead ? '💥' : '🔫'} {by[u.res.loser]?.name} {u.res.dead ? t('中弹出局！', 'is shot!') : t('逃过一劫', 'survives')}</div> : u.phase === 'over' ? <div className="text-center mt-6 cute text-3xl">🏆 {by[u.winner]?.name}</div> : <>
        <div className="flex gap-2 justify-center flex-wrap">{hand.map((k, i) => <button key={i} onClick={() => toggle(i)} className={`${sel.includes(i) ? '-translate-y-2 ring-4 ring-amber-300 rounded-lg' : ''}`}><Card k={k} back={!peek} /></button>)}</div>
        <button onPointerDown={() => setPeek(true)} onPointerUp={() => setPeek(false)} onPointerLeave={() => setPeek(false)} onContextMenu={(e) => e.preventDefault()} className="btn rounded-2xl py-2 bg-white/15 font-black touch-none">👀 {t('按住偷看手牌', 'Hold to peek')}</button>
        {myTurn && !u.forced && <button disabled={!sel.length} onClick={() => { send({ a: 'play', i: sel }); setSel([]) }} className="btn rounded-2xl py-3 bg-emerald-500 font-black disabled:opacity-40">{t('出牌', 'Play')} ({sel.length}/3)</button>}
        {myTurn && u.last && <button onClick={() => send({ a: 'liar' })} className="btn rounded-2xl py-3 bg-rose-500 font-black text-xl">🫵 {t('质疑 / 开牌！', 'LIAR!')}{u.forced && t('（必须）', ' (forced)')}</button>}
        {!myTurn && <div className="text-center opacity-80">{t('等待', 'Waiting for')} {by[u.turn]?.avatar}{by[u.turn]?.name}…</div>}
      </>}
      <div className="mt-auto text-xs opacity-70 text-center">{t('枪膛', 'Revolver')}: {'●'.repeat(u.pulls[me.pid])}{'○'.repeat(6 - u.pulls[me.pid])}</div>
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), res = u.res
  return <>
    <style>{`@keyframes lb-flip{0%{transform:rotateY(90deg) scale(.6);opacity:0}100%{transform:rotateY(0) scale(1);opacity:1}}@keyframes lb-bang{0%{transform:scale(.3);opacity:0}30%{transform:scale(1.4);opacity:1}100%{transform:scale(1);opacity:1}}`}</style>
    <div className="absolute cute text-3xl" style={{ left: 40, top: 66 }}>🍻 {t('第', 'Round ')}{u.round}{t('轮', '')} · {t('目标牌', 'Table card')} <span className="rounded-xl bg-amber-300 text-[#35165f] px-3 text-5xl">{FACE[u.table]}</span> <span className="text-lg opacity-80">⏱ {secs(u.deadline)}s</span></div>
    <div className="absolute grid gap-3" style={{ left: 40, top: 140, width: 860, gridTemplateColumns: 'repeat(4,1fr)' }}>
      {u.order.map((p) => { const dead = !u.alive.includes(p), turn = u.turn === p && u.phase === 'play'; return (
        <div key={p} className={`rounded-3xl p-3 text-center border-4 ${turn ? 'border-amber-300 bg-amber-300/20 bob' : 'border-white/15 bg-white/10'} ${dead ? 'opacity-40' : ''}`}>
          <div className="text-5xl">{dead ? '💀' : by[p]?.avatar}</div><div className="font-black truncate">{name(p)}</div>
          <div className="flex gap-0.5 justify-center my-1 h-12">{!dead && Array.from({ length: u.hands[p] || 0 }).map((_, i) => <Card key={i} back small />)}</div>
          <div className="text-sm tracking-widest">{Array.from({ length: 6 }).map((_, i) => (i < u.pulls[p] ? '💨' : '●')).join('')}</div>
        </div>) })}
    </div>
    <div className="absolute rounded-[2rem] text-center flex flex-col items-center justify-center gap-2 bg-black/25" style={{ left: 40, top: 470, width: 860, height: 220 }}>
      {u.phase === 'play' && (u.last ? <div className="cute text-4xl">{by[u.last.pid]?.avatar}{name(u.last.pid)} {t(`打出了 ${u.last.n} 张 ${FACE[u.table]}`, `played ${u.last.n} × ${FACE[u.table]}`)}</div> : <div className="cute text-3xl opacity-80">{t('开局！', 'Start!')} {by[u.turn]?.avatar}{name(u.turn)}</div>)}
      {u.phase === 'play' && <div className="text-xl opacity-80">🃏 {t('桌上', 'Pile')}: {u.pile} · {u.turn && <>{t('轮到', 'Turn')}: <b className="text-amber-300">{by[u.turn]?.avatar}{name(u.turn)}</b>{u.forced && ` ${t('（必须质疑）', '(must call LIAR)')}`}</>}</div>}
      {res && <>
        <div className="cute text-2xl">{by[res.challenger]?.avatar}{name(res.challenger)} {t('质疑了', 'called LIAR on')} {by[res.accused]?.avatar}{name(res.accused)}！</div>
        <div className="flex gap-3">{res.cards.map((k, i) => <div key={i} style={{ animation: `lb-flip .5s ${0.6 + i * 0.9}s both` }}><Card k={k} /></div>)}</div>
        <div className="cute text-3xl" style={{ animation: `lb-bang .5s ${0.8 + res.cards.length * 0.9}s both` }}>{res.truth ? t('牌是真的！', 'It was TRUE!') : t('说谎被抓！', 'A LIE!')} → {by[res.loser]?.avatar}{name(res.loser)} {res.dead ? <span className="text-rose-300">💥 {t('砰！出局', 'BANG! eliminated')}</span> : <span className="text-emerald-300">🔫 {t('咔嗒…安全', 'click… safe')}</span>}</div>
      </>}
      {u.phase === 'over' && <div className="cute text-5xl">🏆 {by[u.winner]?.avatar}{name(u.winner)} {t('是最后的幸存者！', 'is the last one standing!')}</div>}
    </div>
    <TVPanel><div className="cute text-2xl mb-2">📜 {t('记录', 'Log')}</div>{[...u.log].reverse().map((l, i) => <div key={i} className="text-base mb-1">{l.k === 'round' ? `🔔 ${t('新一轮，目标', 'New round, table')} ${FACE[l.table]}` : l.k === 'play' ? `🂠 ${name(l.pid)} ×${l.n}` : `🫵 ${name(l.challenger)} → ${name(l.accused)}: ${l.truth ? t('真', 'true') : t('假', 'lie')} · ${name(l.loser)} ${l.dead ? '💥' : '🔫'}`}</div>)}</TVPanel>
  </>
}
