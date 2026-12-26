import { shuffle } from '../../poker/engine'
import { Avatar } from '../../components/art/Avatars'
import { Sprite } from '../../components/art/Art'
import { secs, byIdOf, TVPanel, Spectator, RulesBox, R } from '../ui'

export const id = 'incan', icon = '💎', zh = '印加宝藏', en = 'Incan Gold', min = 3, max = 12
export const defaults = { rounds: 5 }
const DECIDE_MS = 12000, END_MS = 7000
const HAZ = ['🐍', '🕷️', '🔥', '🪨', '🧟']
const GEMS = [1, 2, 3, 4, 5, 5, 7, 7, 9, 11, 11, 13, 14, 15, 17]
const fullDeck = () => [...GEMS.map((v) => ({ t: 'gem', v })), ...HAZ.flatMap((h) => [0, 1, 2].map(() => ({ t: 'haz', h })))]

export function create(ids, { rounds = 5 }, ctx) {
  const st = { phase: 'decide', round: 1, rounds, order: ids.slice(), bank: Object.fromEntries(ids.map((i) => [i, 0])), removed: [], deadline: null }
  startRound(st, ctx); return st
}
const inCave = (st) => st.order.filter((i) => st.cave[i])
function startRound(st, ctx) {
  st.cave = Object.fromEntries(st.order.map((i) => [i, true])); st.pocket = Object.fromEntries(st.order.map((i) => [i, 0]))
  let deck = fullDeck(); st.removed.forEach((h) => { const k = deck.findIndex((c) => c.t === 'haz' && c.h === h); if (k >= 0) deck.splice(k, 1) })
  st.deck = shuffle(deck); st.path = []; st.seen = []; st.pathGems = 0; st.bust = null; st.left = []; st.choices = {}; st.phase = 'decide'
  flip(st); arm(st, DECIDE_MS, ctx)
}
const arm = (st, ms, ctx) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
function flip(st) {
  const c = st.deck.shift(); st.path.push(c); st.lastCard = c
  if (c.t === 'gem') {
    const k = inCave(st).length, share = Math.floor(c.v / k)
    inCave(st).forEach((i) => { st.pocket[i] += share }); st.pathGems += c.v - share * k
  } else if (st.seen.includes(c.h)) {
    st.bust = c.h; st.removed.push(c.h)
  } else st.seen.push(c.h)
}
function endRound(st, ctx) {
  st.phase = st.round >= st.rounds ? 'roundend-final' : 'roundend'
  arm(st, END_MS, ctx)
}
function afterRound(st, ctx) {
  if (st.round >= st.rounds) { st.phase = 'over'; arm(st, 0, ctx) } else { st.round++; startRound(st, ctx) }
}
function resolve(st, ctx) {
  const leavers = inCave(st).filter((i) => st.choices[i] === 'leave' || st.choices[i] == null)
  st.left = leavers
  if (leavers.length) {
    const share = Math.floor(st.pathGems / leavers.length)
    leavers.forEach((i) => { st.bank[i] += st.pocket[i] + share; st.pocket[i] = 0; st.cave[i] = false })
    st.pathGems -= share * leavers.length
  }
  st.choices = {}
  if (!inCave(st).length) return endRound(st, ctx)
  flip(st)
  if (st.bust) { inCave(st).forEach((i) => { st.pocket[i] = 0; st.cave[i] = false }); return endRound(st, ctx) }
  arm(st, DECIDE_MS, ctx)
}
export function handle(st, pid, m, ctx) {
  if (m.a === 'next' && ctx.isHost) { if (st.phase === 'decide') resolve(st, ctx); else if (st.phase.startsWith('roundend')) afterRound(st, ctx); return null }
  if (m.a === 'choose' && st.phase === 'decide') {
    if (!st.cave[pid] || (m.v !== 'stay' && m.v !== 'leave')) return null
    st.choices[pid] = m.v
    if (inCave(st).every((i) => st.choices[i])) resolve(st, ctx)
  }
  return null
}
export function onTimer(st, n, ctx) { if (st.phase === 'decide') resolve(st, ctx); else if (st.phase.startsWith('roundend')) afterRound(st, ctx) }
export function pub(st) {
  return { phase: st.phase.startsWith('roundend') ? 'roundend' : st.phase, round: st.round, rounds: st.rounds, order: st.order, bank: st.bank, cave: st.cave, pocket: st.pocket, path: st.path, pathGems: st.pathGems, seen: st.seen, bust: st.bust, left: st.left, decided: Object.keys(st.choices), deadline: st.deadline, deckLeft: st.deck.length, final: st.phase === 'roundend-final' }
}
export const priv = (st, pid) => (st.order.includes(pid) ? { choice: st.choices[pid] || null } : null)

export function Settings({ settings, set }) {
  return <div><div className="font-bold">探险次数 / Expeditions</div><div className="flex gap-2">{[3, 5].map((n) => <button key={n} onClick={() => set({ rounds: n })} className={`flex-1 rounded-xl py-2 font-black ${settings.rounds === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}</button>)}</div></div>
}
export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="玩法 How">大家一起探险神殿。电视每次翻一张牌：宝石牌会平分给洞里的所有人，剩下的零头留在路上。 / The TV flips cards one at a time. Gems are split among everyone still inside; leftovers stay on the path.</R>
    <R k="抉择 Decide">每次探险先翻开第一张牌，之后每翻一张之前，大家秘密选择「继续探险」或「见好就收」；12 秒没选算收手。 / The first card of an expedition flips by itself; before every later flip, secretly choose Stay or Leave (no choice in 12s means Leave).</R>
    <R k="离开 Leave">离开的人把口袋里的宝石存入帐篷，并平分路上剩下的宝石。 / Leavers bank their pocket and split the gems left on the path.</R>
    <R k="危险 Hazard">如果出现第 2 张<b>相同的危险牌</b>（🐍🕷️🔥🪨🧟），留在洞里的人全部失去这一趟的宝石！ / A 2nd matching hazard wipes out everyone still inside!</R>
  </RulesBox>
}
// painted picture that sits in a line of text
const Pic = ({ n, s = '1.4em' }) => <Sprite name={n} size={s} style={{ display: 'inline-block', verticalAlign: '-0.35em' }} />
const HAZ_ART = { '🐍': 'ig-snake', '🕷️': 'ig-spider', '🔥': 'ig-fire', '🪨': 'ig-rocks', '🧟': 'ig-mummy' }
const HAZ_NAME = { '🐍': ['毒蛇', 'Snake'], '🕷️': ['蜘蛛', 'Spider'], '🔥': ['烈火', 'Fire'], '🪨': ['落石', 'Rockfall'], '🧟': ['僵尸', 'Zombie'] }
const Card = ({ c, t, glow, big }) => {
  const size = big ? 'w-28 h-36' : 'w-20 h-28', gem = c.t === 'gem'
  return <div className={`${size} rounded-xl border-4 flex flex-col items-center justify-center text-white ${gem ? 'bg-emerald-800' : 'bg-rose-800'} ${glow ? 'border-amber-300 pop' : gem ? 'border-emerald-300' : 'border-rose-300'}`}>
    <Sprite name={gem ? 'cg-gem' : HAZ_ART[c.h]} size={big ? 68 : 52} />
    <div className={`cute ${big ? 'text-2xl' : 'text-lg'}`}>{gem ? c.v : t(...HAZ_NAME[c.h])}</div>
  </div>
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  if (!m) return <Spectator t={t} />
  const inside = u.cave[me.pid], last = u.path[u.path.length - 1]
  return (
    <div className="flex-1 flex flex-col p-3 gap-3 overflow-auto">
      <div className="flex"><div className="cute text-xl">⛺ {u.round}/{u.rounds}</div><div className="ml-auto font-black text-amber-300">{u.phase === 'decide' ? `⏱ ${secs(u.deadline)}s` : ''}</div></div>
      <div className="grid grid-cols-2 gap-2 text-center"><div className="rounded-2xl bg-white/10 p-2"><div className="text-sm opacity-70">{t('口袋', 'Pocket')}</div><div className="cute text-3xl text-emerald-300">💎 {u.pocket[me.pid]}</div></div><div className="rounded-2xl bg-white/10 p-2"><div className="text-sm opacity-70">{t('帐篷', 'Tent')}</div><div className="cute text-3xl text-amber-300">⛺ {u.bank[me.pid]}</div></div></div>
      <div className="flex gap-2 items-center justify-center">{last && <Card c={last} t={t} glow big />}<div className="text-sm opacity-80">{t('路上', 'On path')} 💎 {u.pathGems}<br />{u.seen.map((h) => <span key={h} className="mr-1 whitespace-nowrap"><Pic n={HAZ_ART[h]} />{t(...HAZ_NAME[h])}</span>)}</div></div>
      {u.phase === 'decide' && inside && <div className="grid grid-cols-2 gap-3">
        <button onClick={() => send({ a: 'choose', v: 'stay' })} className={`btn ${m.choice === 'stay' ? 'bg-amber-400' : 'bg-emerald-500'}`}>🔦 {t('继续探险', 'Stay')}</button>
        <button onClick={() => send({ a: 'choose', v: 'leave' })} className={`btn ${m.choice === 'leave' ? 'bg-amber-400' : 'bg-sky-500'}`}>🏃 {t('见好就收', 'Leave')}</button>
      </div>}
      {u.phase === 'decide' && inside && m.choice && <div className="text-center text-sm opacity-80">{t('已选择（可改）', 'Chosen (can change)')} · {u.decided.length}/{Object.values(u.cave).filter(Boolean).length}</div>}
      {u.phase === 'decide' && !inside && <div className="text-center opacity-80">⛺ {t('你已安全离开，看看别人会不会翻车…', 'You left safely – watch the others!')}</div>}
      {u.phase === 'roundend' && <div className="text-center cute text-2xl pop">{u.bust ? <><Pic n={HAZ_ART[u.bust]} /> {t(...HAZ_NAME[u.bust])}{t('出现两次！全员出局', ' twice! Everyone inside lost it all')}</> : t('本趟结束', 'Expedition over')}</div>}
    </div>
  )
}
export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players)
  const last = u.path[u.path.length - 1]
  return <>
    <div className="absolute cute text-3xl" style={{ left: 40, top: 70 }}>💎 {t('第', 'Expedition ')}{u.round}/{u.rounds}{t('趟探险', '')}</div>
    <div className="absolute cute text-3xl text-amber-300" style={{ left: 700, top: 70 }}>{u.phase === 'decide' ? `⏱ ${secs(u.deadline)}s` : ''}</div>
    <div className="absolute flex gap-3 flex-wrap items-center" style={{ left: 40, width: 860, top: 130 }}>{u.path.map((c, i) => <Card key={i} c={c} t={t} big={u.path.length <= 7} glow={i === u.path.length - 1} />)}</div>
    {u.phase === 'decide' && <div className="absolute cute text-3xl tvpanel rounded-2xl px-4 py-1" style={{ left: 40, top: 384 }}>🛤️ {t('路上宝石', 'On the path')}：💎 {u.pathGems} · {t('已见危险', 'Hazards')}：{u.seen.length ? u.seen.map((h) => <span key={h} className="mr-3 whitespace-nowrap"><Pic n={HAZ_ART[h]} />{t(...HAZ_NAME[h])}</span>) : '—'}</div>}
    {u.phase === 'roundend' && <div className="absolute cute text-5xl text-center pop" style={{ left: 40, width: 860, top: 384, textShadow: '0 2px 0 #24292e, 0 0 6px #24292e' }}>{u.bust ? <span className="text-rose-300"><Pic n={HAZ_ART[u.bust]} /> {t(...HAZ_NAME[u.bust])}{t('出现两次！留守者失去一切', ' twice! The greedy lose everything')}</span> : t('大家都离开了', 'Everyone left')}</div>}
    {u.phase === 'over' && <div className="absolute cute text-5xl text-amber-300 text-center pop" style={{ left: 40, width: 860, top: 400 }}>🎉 {t('探险结束，帐篷里最多者胜', 'Most treasure wins!')}</div>}
    <div className={`absolute grid gap-2 ${u.order.length > 10 ? 'grid-cols-6' : 'grid-cols-5'}`} style={{ left: 40, width: 860, top: 452 }}>{u.order.map((id) => <div key={id} className={`tvpanel rounded-2xl py-1 text-center border-4 ${u.cave[id] ? (u.decided.includes(id) ? '!border-emerald-500' : '') : 'opacity-60'}`}><div className="text-3xl"><Avatar a={by[id]?.avatar} size="1.3em" /></div><div className="text-base truncate font-bold">{by[id]?.name}</div><div className="text-base font-black">{u.cave[id] ? `💎${u.pocket[id]} ${u.phase === 'decide' && u.decided.includes(id) ? '🤫' : ''}` : '⛺ ' + t('已离开', 'left')}</div></div>)}</div>
    <TVPanel>
      <div className="cute text-2xl mb-2">⛺ {t('帐篷（已存入）', 'Banked treasure')}</div>
      {[...u.order].sort((a, b) => u.bank[b] - u.bank[a]).map((id) => <div key={id} className="flex items-center gap-2 rounded-2xl px-2 py-1.5 mb-1 text-lg"><span className="text-2xl"><Avatar a={by[id]?.avatar} size="1.3em" /></span><span className="font-extrabold truncate flex-1">{by[id]?.name}</span><span className="font-black">{u.bank[id]}</span></div>)}
    </TVPanel>
  </>
}
