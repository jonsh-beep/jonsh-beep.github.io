import { useEffect, useState, lazy, Suspense, Component } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { PlayingCard } from '../../components/art/Cards'
import { Avatar } from '../../components/art/Avatars'
import CutIn from '../../components/ui/CutIn'
import { Btn3D, FlipCard, Counter } from '../../components/ui/Tactile'
import { fx } from '../../components/ui/ParticleOverlay'
import { sfx, haptic } from '../../utils/soundEngine'
import { shuffle } from '../../poker/engine'
import { secs, byIdOf, TVPanel, Spectator, RulesBox, R } from '../ui'

export const id = 'liars', icon = '🍻', zh = '骗子酒馆', en = "Liar's Bar", min = 2, max = 8
export const defaults = {}
export const ownSound = true
const TURN_MS = 45000, RES_MS = 12000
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

const Revolver3D = typeof document !== 'undefined' ? lazy(() => import('./Revolver3D.jsx')) : null
class Boundary extends Component { state = { e: false }; static getDerivedStateFromError() { return { e: true } } render() { return this.state.e ? this.props.fallback : this.props.children } }
const Ring = ({ pulls, size = 40, hot = false }) => <svg viewBox="0 0 40 40" width={size} height={size}>{Array.from({ length: 6 }).map((_, i) => { const a = (i / 6) * Math.PI * 2 - Math.PI / 2, spent = i < pulls; return <circle key={i} cx={20 + Math.cos(a) * 13} cy={20 + Math.sin(a) * 13} r="5.2" fill={spent ? (hot && i === pulls - 1 ? '#ff4d6d' : '#7c3a58') : '#ffe08a'} stroke="#2b1450" strokeWidth="2" /> })}<circle cx="20" cy="20" r="3.5" fill="#9aa3b5" stroke="#2b1450" strokeWidth="2" /></svg>

const CSS = `@keyframes lb-rise{from{transform:translateY(0) translateX(0);opacity:0}15%{opacity:.6}to{transform:translateY(-780px) translateX(40px);opacity:0}}
.lb-mote{position:absolute;bottom:-12px;width:5px;height:5px;border-radius:50%;background:#ffd9a0;box-shadow:0 0 8px #ffb347;animation:lb-rise linear infinite}
@keyframes lb-flash{from{opacity:.85}to{opacity:0}}.lb-flash{animation:lb-flash .28s ease-out forwards}
@keyframes lb-sweep{from{transform:rotate(-14deg)}to{transform:rotate(14deg)}}`

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg, [sel, setSel] = useState([]), [peek, setPeek] = useState(false), [verdict, setVerdict] = useState(false)
  const myTurn = !!u && u.turn === me.pid && u.phase === 'play'
  const resKey = u?.res ? `${u.round}-${u.res.pull}-${u.res.loser}` : null
  useEffect(() => { setSel([]) }, [u?.round, u?.last?.pid, u?.turn])
  useEffect(() => { if (myTurn) haptic([40, 30, 40]) }, [myTurn])
  useEffect(() => {
    setVerdict(false); if (!resKey) return
    const id = setTimeout(() => { setVerdict(true); if (u.res.loser === me.pid) haptic(u.res.dead ? [300, 80, 300, 80, 300] : 60) }, 6200)
    return () => clearTimeout(id)
  }, [resKey]) // eslint-disable-line
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), hand = m.hand
  const toggle = (i) => { haptic(8); sfx.flip(); setSel((s) => (s.includes(i) ? s.filter((x) => x !== i) : s.length < 3 ? [...s, i] : s)) }
  const losing = u.phase === 'resolve' && u.res && u.res.loser === me.pid
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto relative" style={{ background: 'radial-gradient(ellipse at 50% 0%, rgba(255,170,60,.28), transparent 60%)' }}>
      <div className="flex items-center gap-3"><div className="relative"><PlayingCard k={u.table} w={46} className="bob" /></div><div className="cute text-lg leading-tight">{t('目标牌', 'Table card')}<div className="text-sm opacity-80">{t('第', 'Round ')}{u.round}{t('轮', '')}</div></div>
        <div className="ml-auto flex items-center gap-2"><Ring pulls={u.pulls[me.pid]} size={38} /><span className="font-black text-amber-300">⏱ {secs(u.deadline)}s</span></div></div>
      {u.last && u.phase === 'play' && <motion.div key={u.pile} initial={{ y: -20, opacity: 0, scale: 0.9 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 20 }} className="rounded-2xl bg-white/10 p-2 flex items-center justify-center gap-2"><Avatar a=<Avatar a={by[u.last.pid]?.avatar} size="1.3em" /> size={34} /><b>{by[u.last.pid]?.name}</b> {t(`打出了 ${u.last.n} 张`, `played ${u.last.n} ×`)} <span className="rounded-md bg-amber-300 text-[#35165f] px-2 cute">{u.table}</span></motion.div>}
      {m.dead ? <div className="flex-1 flex flex-col items-center justify-center text-center gap-2"><div className="cute text-3xl">{t('你出局了', 'You are out')}</div><div className="opacity-70">{t('看戏模式', 'Spectating')}</div></div>
        : u.phase === 'resolve' ? <div className="flex-1 flex flex-col items-center justify-center text-center gap-3">
          <motion.div initial={{ scale: 2, rotate: -8, opacity: 0 }} animate={{ scale: 1, rotate: -4, opacity: 1 }} className="cute text-6xl text-rose-300 neon-text">LIAR!</motion.div>
          <div className="text-lg">{by[u.res.challenger]?.name} → {by[u.res.accused]?.name}</div>
          {!verdict ? <div className="cute text-2xl pulse-dots opacity-90">{t('命运的转轮', 'The cylinder spins')}</div> : <motion.div initial={{ scale: 0.3 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 14 }} className="flex flex-col items-center gap-2"><Ring pulls={u.res.pull} size={90} hot={u.res.dead} /><div className={`cute text-3xl ${u.res.dead ? 'text-rose-300' : 'text-emerald-300'}`}>{by[u.res.loser]?.name} {u.res.dead ? t('中弹出局！', 'is out!') : t('逃过一劫', 'survives')}</div>{losing && <div className="opacity-80">{u.res.dead ? t('再见了…', 'Goodbye…') : t('好险！', 'Phew!')}</div>}</motion.div>}
        </div>
        : u.phase === 'over' ? <div className="flex-1 flex flex-col items-center justify-center gap-2"><Avatar a=<Avatar a={by[u.winner]?.avatar} size="1.3em" /> size={110} /><div className="cute text-3xl text-amber-300">{by[u.winner]?.name}</div></div>
        : <>
          <div className="flex justify-center items-end pt-4 pb-1" style={{ minHeight: 120 }}>{hand.map((k, i) => (
            <motion.button key={i} onClick={() => toggle(i)} animate={{ y: sel.includes(i) ? -22 : 0, rotate: (i - (hand.length - 1) / 2) * 4, scale: sel.includes(i) ? 1.08 : 1 }} whileTap={{ scale: 0.92 }} transition={{ type: 'spring', stiffness: 500, damping: 22 }} style={{ marginLeft: i ? -14 : 0, zIndex: sel.includes(i) ? 10 : i, filter: sel.includes(i) ? 'drop-shadow(0 0 10px #ffd166)' : 'none' }}>
              <FlipCard flipped={peek} w={64} h={92} front={<PlayingCard k={k} w={64} />} back={<PlayingCard back w={64} />} /></motion.button>))}</div>
          <Btn3D tone="slate" silent onPointerDown={() => { setPeek(true); sfx.flip() }} onPointerUp={() => setPeek(false)} onPointerLeave={() => setPeek(false)} onContextMenu={(e) => e.preventDefault()} className="touch-none text-base">👀 {t('按住偷看手牌', 'Hold to peek')}</Btn3D>
          {myTurn && !u.forced && <Btn3D tone="emerald" disabled={!sel.length} onClick={() => { send({ a: 'play', i: sel }); setSel([]) }} className="text-xl">{t('出牌', 'Play')} ({sel.length}/3)</Btn3D>}
          {myTurn && u.last && <Btn3D tone="rose" onClick={() => { haptic([80, 40, 120]); send({ a: 'liar' }) }} className="text-2xl">{t('质疑 / 开牌！', 'LIAR!')}{u.forced && t('（必须）', ' (forced)')}</Btn3D>}
          {!myTurn && <div className="text-center opacity-80">{t('等待', 'Waiting for')} <Avatar a=<Avatar a={by[u.turn]?.avatar} size="1.3em" /> size={24} /> {by[u.turn]?.name}…</div>}
        </>}
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), res = u.res
  const [ph, setPh] = useState('idle'), [flipped, setFlipped] = useState(0), [flash, setFlash] = useState(0), [shake, setShake] = useState(0)
  const key = u.phase === 'resolve' && res ? `${u.round}-${res.pull}-${res.loser}` : null
  useEffect(() => { import('./Revolver3D.jsx').catch(() => {}) }, [])
  useEffect(() => { // new round / card played / turn change / game over sounds
    sfx.deal(3)
  }, [u.round])
  useEffect(() => { if (u.pile) { sfx.flip(); sfx.thud() } }, [u.pile && u.last?.n, u.pile])
  useEffect(() => { if (u.phase === 'over') { fx.burst('confetti'); setTimeout(() => fx.burst('chips'), 500); sfx.fanfare() } }, [u.phase])
  useEffect(() => {
    if (!key) { setPh('idle'); setFlipped(0); return }
    const T = [], at = (ms, f) => T.push(setTimeout(f, ms)), n = res.cards.length
    setPh('cutin'); setFlipped(0); sfx.drumroll(); setFlash((f) => f + 1)
    at(1300, () => setPh('flip'))
    res.cards.forEach((_, i) => at(1500 + i * 800, () => { setFlipped(i + 1); sfx.flip() }))
    const g = 1500 + n * 800 + 500
    at(g, () => setPh('gun'))
    ;[0, 80, 170, 270, 390, 530, 700, 900, 1130].forEach((d) => at(g + 100 + d, () => sfx.click()))
    at(g + 1700, () => { setPh('verdict'); if (res.dead) { sfx.bang(); fx.burst('smoke', { x: 0.5, y: 0.5 }); setShake((s) => s + 1) } else sfx.click() })
    return () => T.forEach(clearTimeout)
  }, [key]) // eslint-disable-line
  const mote = Array.from({ length: 16 }, (_, i) => ({ l: (i * 61 + 7) % 100, d: 9 + (i % 6) * 2, dl: -((i * 1.9) % 12) }))
  return (
    <div key={shake} className={`absolute inset-0 ${shake ? 'shake' : ''}`}>
      <style>{CSS}</style>
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% -15%, rgba(255,176,64,.5), transparent 58%), radial-gradient(ellipse at 50% 125%, rgba(0,0,0,.65), transparent 62%), rgba(40,10,30,.35)' }} />
      <div className="absolute inset-0 pointer-events-none overflow-hidden"><div style={{ position: 'absolute', inset: '-30%', background: 'conic-gradient(from 0deg at 50% -10%, transparent 0 42%, rgba(255,214,140,.16) 48%, transparent 54%)', animation: 'lb-sweep 9s ease-in-out infinite alternate' }} />{mote.map((m, i) => <span key={i} className="lb-mote" style={{ left: m.l + '%', animationDuration: m.d + 's', animationDelay: m.dl + 's' }} />)}</div>
      <div className="absolute flex items-center gap-4" style={{ left: 40, top: 62 }}>
        <PlayingCard k={u.table} w={58} className="bob" /><div><div className="cute text-3xl leading-none">{t('第', 'Round ')}{u.round}{t('轮', '')}</div><div className="cute text-xl opacity-90">{t('目标牌', 'Table card')} · <span className="text-amber-300">⏱ {secs(u.deadline)}s</span></div></div>
      </div>
      <div className="absolute grid gap-3" style={{ left: 40, top: 150, width: 860, gridTemplateColumns: 'repeat(4,1fr)' }}>
        {u.order.map((p) => { const dead = !u.alive.includes(p), turn = u.turn === p && u.phase === 'play', n = u.hands[p] || 0; return (
          <motion.div layout key={p} animate={{ scale: turn ? 1.06 : 1, opacity: dead ? 0.4 : 1 }} transition={{ type: 'spring', stiffness: 300, damping: 22 }} className="rounded-3xl p-2 text-center border-4 relative" style={{ background: 'linear-gradient(160deg, rgba(255,255,255,.18), rgba(255,255,255,.06))', borderColor: turn ? '#ffd166' : 'rgba(255,255,255,.2)', boxShadow: turn ? '0 0 30px rgba(255,209,102,.8)' : 'none', filter: dead ? 'grayscale(1)' : 'none' }}>
            <div className="flex justify-center"><Avatar a=<Avatar a={by[p]?.avatar} size="1.3em" /> size={70} className={turn ? 'bob' : ''} /></div>
            <div className="font-black truncate">{name(p)}{dead && ' ☠'}</div>
            <div className="flex justify-center items-center h-11 relative">{!dead && Array.from({ length: n }).map((_, i) => <div key={i} style={{ marginLeft: i ? -16 : 0, transform: `rotate(${(i - (n - 1) / 2) * 7}deg)` }}><PlayingCard back w={28} /></div>)}</div>
            <div className="flex justify-center items-center gap-1"><Ring pulls={u.pulls[p]} size={32} /></div>
          </motion.div>) })}
      </div>
      <div className="absolute rounded-[2rem] flex items-center justify-center gap-8" style={{ left: 40, top: 500, width: 860, height: 190, background: 'radial-gradient(ellipse at center, rgba(120,60,30,.55), rgba(40,15,10,.65))', border: '3px solid rgba(255,214,140,.35)', boxShadow: 'inset 0 0 60px rgba(0,0,0,.5)' }}>
        {u.phase === 'play' && <>
          <AnimatePresence mode="popLayout">{u.last ? <motion.div key={u.pile} initial={{ y: -220, scale: 1.5, rotate: -25, opacity: 0 }} animate={{ y: 0, scale: 1, rotate: 0, opacity: 1 }} exit={{ opacity: 0, x: 80 }} transition={{ type: 'spring', stiffness: 260, damping: 20 }} className="flex items-center gap-4">
            <Avatar a=<Avatar a={by[u.last.pid]?.avatar} size="1.3em" /> size={64} /><div><div className="cute text-3xl">{name(u.last.pid)}</div><div className="cute text-2xl text-amber-300">{t(`打出了 ${u.last.n} 张 ${u.table}`, `played ${u.last.n} × ${u.table}`)}</div></div>
            <div className="flex">{Array.from({ length: u.last.n }).map((_, i) => <div key={i} style={{ marginLeft: i ? -26 : 0, transform: `rotate(${(i - (u.last.n - 1) / 2) * 9}deg)` }}><PlayingCard back w={62} /></div>)}</div></motion.div>
            : <motion.div key="start" className="cute text-4xl" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>{t('开局！', 'Your move,')} <span className="text-amber-300">{name(u.turn)}</span></motion.div>}</AnimatePresence>
          <div className="text-center"><div className="text-sm opacity-80">{t('桌面牌堆', 'Pile')}</div><div className="cute text-5xl text-amber-300"><Counter value={u.pile} /></div>{u.forced && <div className="text-rose-300 font-black text-sm">{t('必须质疑！', 'Must call LIAR!')}</div>}</div></>}
        {u.phase === 'over' && <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 14 }} className="flex items-center gap-5"><Avatar a=<Avatar a={by[u.winner]?.avatar} size="1.3em" /> size={110} /><div className="cute text-5xl text-amber-300 neon-text">{name(u.winner)}<div className="text-2xl text-white">{t('是最后的幸存者！', 'is the last one standing!')}</div></div></motion.div>}
      </div>
      <AnimatePresence>{u.phase === 'resolve' && res && <motion.div key="ov" className="absolute inset-0 z-30 flex flex-col items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ background: 'radial-gradient(circle at 50% 42%, rgba(30,10,50,.8), rgba(0,0,0,.94))' }}>
        <div className="cute text-3xl mb-3 flex items-center gap-3"><Avatar a=<Avatar a={by[res.challenger]?.avatar} size="1.3em" /> size={52} />{name(res.challenger)} <span className="text-rose-300">→</span> <Avatar a=<Avatar a={by[res.accused]?.avatar} size="1.3em" /> size={52} />{name(res.accused)}</div>
        <div className="flex gap-5">{res.cards.map((k, i) => <div key={i} className="flex flex-col items-center gap-1"><FlipCard flipped={flipped > i} w={120} h={168} front={<PlayingCard k={k} w={120} />} back={<PlayingCard back w={120} />} /><div className="cute text-2xl" style={{ opacity: flipped > i ? 1 : 0 }}>{k === u.table || k === 'J' ? <span className="text-emerald-300">✓</span> : <span className="text-rose-300">✗</span>}</div></div>)}</div>
        <div className="mt-1" style={{ width: 520, height: ph === 'gun' || ph === 'verdict' ? 270 : 0, transition: 'height .4s' }}>
          {(ph === 'gun' || ph === 'verdict') && Revolver3D && <Boundary fallback={<div className="h-full flex items-center justify-center"><Ring pulls={res.pull} size={220} hot={res.dead} /></div>}><Suspense fallback={null}><Revolver3D key={key} pull={res.pull} dead={res.dead} /></Suspense></Boundary>}</div>
        {ph === 'verdict' && <motion.div initial={{ scale: 0.2, rotate: -10, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 14 }} className={`cute text-5xl text-center neon-text ${res.dead ? 'text-rose-300' : 'text-emerald-300'}`}>{res.truth ? t('牌是真的！', 'It was TRUE!') : t('说谎被抓！', 'A LIE!')} {name(res.loser)} {res.dead ? t('砰！出局', 'BANG! eliminated') : t('咔嗒…安全', 'click… safe')}</motion.div>}
      </motion.div>}</AnimatePresence>
      <CutIn show={ph === 'cutin' && u.phase === 'resolve'} text="LIAR!" sub={`${name(res?.challenger)} ${t('质疑', 'calls out')} ${name(res?.accused)}`} />
      {flash > 0 && <div key={flash} className="absolute inset-0 z-50 pointer-events-none lb-flash" style={{ background: '#fff' }} />}
      <TVPanel><div className="cute text-2xl mb-2">📜 {t('记录', 'Log')}</div>{[...u.log].reverse().map((l, i) => <div key={i} className="text-base mb-1">{l.k === 'round' ? `🔔 ${t('新一轮，目标', 'New round, table')} ${FACE[l.table]}` : l.k === 'play' ? `🂠 ${name(l.pid)} ×${l.n}` : `🫵 ${name(l.challenger)} → ${name(l.accused)}: ${l.truth ? t('真', 'true') : t('假', 'lie')} · ${name(l.loser)} ${l.dead ? '💥' : '🔫'}`}</div>)}</TVPanel>
    </div>
  )
}
