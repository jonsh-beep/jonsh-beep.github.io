import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { say } from '../../utils/voiceModerator'
import * as E from './engine'
import { secs, byIdOf, TVPanel, Spectator, RulesBox, R, Who } from '../ui'

const { CARDS, HEROES, ROLES, TABLE } = E
export const id = 'beacon', icon = '⚔️', zh = '三国烽烟令', en = 'Beacon Orders', min = 4, max = 8
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

const TINT = { basic: '#fdf3da', trick: '#dcebfb', weapon: '#f6dccd', armor: '#dcf0d8', minus: '#ece2f8', plus: '#ece2f8' }
const INK = '#24292e'
const ART = (f) => `${import.meta.env?.BASE_URL || './'}assets/beacon/${f}.webp`
const Pic = ({ f, size, round = 8 }) => <img src={ART(f)} alt="" draggable={false} style={{ width: size, height: size, maxWidth: 'none', borderRadius: round }} />
const card3d = { border: `3px solid ${INK}`, color: INK, textShadow: 'none', boxShadow: '0 3px 0 rgba(0,0,0,.3)' }

export function Rules({ big }) {
  const roles = (n) => TABLE[n].reduce((m, r) => ({ ...m, [r]: (m[r] || 0) + 1 }), {})
  const line = (n, lang) => Object.entries(roles(n)).map(([r, c]) => `${ROLES[r][lang]}×${c}`).join(lang === 'zh' ? '，' : ', ')
  return <RulesBox big={big}>
    <R k="身份 Roles">{`每人暗中分到一个身份，只有君主公开。君主和近卫：除掉所有叛军和密探。叛军：让君主倒下。密探：活到最后，最后才击败君主。 / Everyone gets a secret role; only the Lord is shown. Lord and Guards: remove every Rebel and the Spy. Rebels: bring down the Lord. Spy: outlive everyone, and beat the Lord last.`}</R>
    <R k="人数 Table">{`4 人：${line(4, 'zh')}。8 人：${line(8, 'zh')}。 / 4 players: ${line(4, 'en')}. 8 players: ${line(8, 'en')}.`}</R>
    <R k="回合 Turn">{`先摸 2 张牌，再出牌（「突刺」每回合一张），最后手牌不能超过当前体力。 / Draw 2, play cards (one Strike a turn), then keep no more cards than your health.`}</R>
    <R k="出牌 Fight">{`「突刺」打攻击范围内的人（默认只能打左右邻座）。对方出「格挡」可挡下。兵器让范围变远，轻骑和战车改变距离。 / Strike someone in range (by default only your neighbours). They may Block it. Weapons reach further; the horse and chariot change distance.`}</R>
    <R k="倒下 Falling">{`体力到 0 时，任何人都能出「灵药」救他。没人救就出局并亮身份。击败叛军摸 3 张；君主误伤近卫要弃光所有牌。 / At 0 health anyone may use an Elixir to save them; if nobody does they are out and their role is shown. Beating a Rebel draws 3; a Lord who fells a Guard loses every card.`}</R>
    <R k="武将 Heroes">{`开局每人从 ${E.CHOICES} 位武将里选 1 位，各有技能。君主先选并公开，其他人再选；君主体力多 1。 / Each player picks 1 of ${E.CHOICES} heroes, each with one skill. The Lord picks first, in the open, then everyone else; the Lord has 1 extra health.`}</R>
  </RulesBox>
}

const Hearts = ({ hp, max, size = 'text-base' }) => <span className={`${size} whitespace-nowrap`} aria-label={`${hp}/${max}`}>{Array.from({ length: max }, (_, i) => <span key={i} style={{ opacity: i < hp ? 1 : 0.22 }}>❤️</span>)}</span>

function HandCard({ c, t, sel, dim, onClick }) {
  const info = CARDS[c.k]
  return (
    <button onClick={onClick} aria-pressed={sel} className="rounded-xl flex flex-col items-center justify-center py-2 px-1 leading-tight" style={{ ...card3d, background: TINT[info.type], opacity: dim ? 0.5 : 1, transform: sel ? 'translateY(-6px)' : 'none', borderColor: sel ? '#e8833a' : INK }}>
      <Pic f={c.k} size={56} />
      <span className="font-black text-sm">{t(info.zh, info.en)}</span>
    </button>
  )
}

const heroName = (h, t) => t(HEROES[h].zh, HEROES[h].en)
const VIA = { strike: ['突刺', 'Strike'], volley: ['箭雨', 'Arrow Volley'], drums: ['战鼓', 'War Drums'], duel: ['单挑', 'Duel'], dying: ['倒下', 'falling'] }

// the start of a game: your role, and three heroes to choose from
function PickHero({ u, m, me, by, t, send }) {
  const [want, setWant] = useState(null), [hide, setHide] = useState(false)
  const role = ROLES[m.role], mine = u.players[me.pid]
  const lord = u.order.find((p) => u.players[p].role === 'lord'), taken = u.players[lord].hero
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="rounded-2xl p-2 flex flex-col gap-1" style={{ ...card3d, background: '#faf6ec' }}>
        <button onClick={() => setHide(!hide)} className="self-start rounded-full px-3 py-1 font-black text-sm text-white" style={{ background: INK }}>{hide ? `🙈 ${t('身份已隐藏', 'Role hidden')}` : `${role.icon} ${t(role.zh, role.en)}`}</button>
        {!hide && <div className="text-xs font-bold">{t(...role.goal)}</div>}
      </div>
      {lord !== me.pid && taken && <div className="text-center text-sm font-black">👑 {t('君主', 'The Lord')} <Who p={by[lord]} /> {t('选了', 'took')} {heroName(taken, t)}</div>}
      {m.offer ? <>
        <div className="flex justify-between items-center font-black"><span>{t(`${E.CHOICES} 选 1：选你的武将`, `Pick 1 of ${E.CHOICES} heroes`)}</span><span className="text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span></div>
        {m.offer.map((h) => (
          <button key={h} onClick={() => setWant(h)} aria-pressed={want === h} className="rounded-2xl p-2 flex gap-2 items-center text-left" style={{ ...card3d, background: want === h ? '#fff0c2' : '#faf6ec', borderColor: want === h ? '#e8833a' : INK }}>
            <Pic f={'hero-' + h} size={84} />
            <span className="flex-1 min-w-0 flex flex-col gap-0.5">
              <span className="font-black text-lg">{heroName(h, t)} <span className="text-sm">❤️ {HEROES[h].hp + (m.role === 'lord' ? 1 : 0)}</span></span>
              <span className="text-sm"><b style={{ color: '#a4521b' }}>{t(...HEROES[h].skill)}</b>：{t(...HEROES[h].text)}</span>
            </span>
          </button>
        ))}
        <button disabled={!want} onClick={() => send({ a: 'pick', hero: want })} className="btn bg-emerald-500 !py-3 mt-auto">{want ? t(`就选${HEROES[want].zh}`, `Play ${HEROES[want].en}`) : t('先点一位', 'Tap a hero first')}</button>
      </> : <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center">
        {mine.hero ? <><Pic f={'hero-' + mine.hero} size={140} /><div className="cute text-2xl">{t('你选了', 'You are')} {heroName(mine.hero, t)}</div></> : <><Pic f="back" size={120} /><div className="cute text-2xl">{t('快轮到你选了', 'Your choice is coming')}</div></>}
        <div className="opacity-80">{t('正在选：', 'Choosing now: ')}{u.picking.map((p) => <span key={p} className="mx-1"><Who p={by[p]} /></span>)}</div>
      </div>}
    </div>
  )
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg, by = byIdOf(pub.players)
  const [sel, setSel] = useState([]), [target, setTarget] = useState(null), [skill, setSkill] = useState(false), [hide, setHide] = useState(false)
  // a new moment in the game clears whatever was half chosen
  const stamp = `${u.phase}|${u.turn}|${u.ask?.who}|${u.events.at(-1)?.seq}`
  const [seen, setSeen] = useState(stamp)
  if (seen !== stamp) { setSeen(stamp); setSel([]); setTarget(null); setSkill(false) }
  if (!m) return <Spectator t={t} />
  if (u.phase === 'pick') return <PickHero u={u} m={m} me={me} by={by} t={t} send={send} />
  const mine = u.players[me.pid], role = ROLES[m.role], hero = HEROES[mine.hero]
  const name = (p) => <Who p={by[p]} />
  const asked = u.phase === 'respond' && u.ask.who === me.pid
  const myTurn = u.turn === me.pid && u.phase === 'play' && !mine.dead
  const discarding = m.discard > 0
  const chosen = m.hand.find((c) => c.id === sel[0])
  const can = chosen && m.can[chosen.k]
  const tap = (c) => {
    if (asked) { if (c.k === u.ask.need) send({ a: 'respond', id: c.id }); return }
    setTarget(null)
    if (discarding || skill) { const max = discarding ? m.discard : 2; setSel(sel.includes(c.id) ? sel.filter((x) => x !== c.id) : [...sel, c.id].slice(-max)) } else setSel(sel[0] === c.id ? [] : [c.id])
  }
  const use = (to, gear) => { send({ a: 'play', id: chosen.id, target: to, gear }); setSel([]); setTarget(null) }
  const pick = (p) => {
    if (skill) { send({ a: 'skill', ids: sel, target: p }); setSkill(false); setSel([]); return }
    if ((chosen.k === 'raid' || chosen.k === 'seize') && u.players[p].equip.length) setTarget(p)
    else use(p)
  }
  const Targets = ({ ids }) => (
    <div className="grid grid-cols-2 gap-2">{ids.map((p) => (
      <button key={p} onClick={() => pick(p)} className="rounded-2xl py-2 px-2 font-black bg-white/15 text-sm flex flex-col items-center">
        <span className="truncate max-w-full"><Who p={by[p]} />{p === me.pid && t('（我）', ' (me)')}</span>
        <span className="text-xs opacity-80">{heroName(u.players[p].hero, t)} · ❤️{u.players[p].hp} · 🂠{u.players[p].cards}</span>
      </button>))}</div>
  )
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="rounded-2xl p-2 flex flex-col gap-1" style={{ ...card3d, background: '#faf6ec' }}>
        <div className="flex items-center gap-2">
          <button onClick={() => setHide(!hide)} className="rounded-full px-3 py-1 font-black text-sm text-white" style={{ background: INK }}>{hide ? `🙈 ${t('身份已隐藏', 'Role hidden')}` : `${role.icon} ${t(role.zh, role.en)}`}</button>
          <span className="ml-auto"><Hearts hp={mine.hp} max={mine.max} /></span>
        </div>
        {!hide && <div className="text-xs font-bold">{t(...role.goal)}</div>}
        <div className="flex gap-2 items-center"><Pic f={'hero-' + mine.hero} size={64} /><div className="text-sm"><b>{heroName(mine.hero, t)}</b> · {t(...hero.skill)}：{t(...hero.text)}</div></div>
      </div>

      <div className="flex justify-between items-center text-sm font-black">
        <span>{u.phase === 'over' ? '' : <>{t('轮到', 'Turn:')} {name(u.turn)}</>}</span>
        <span className="text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span>
      </div>

      {mine.dead && u.phase !== 'over' && <div className="text-center opacity-80">💀 {t('你倒下了，安静看戏', 'You have fallen; watch on')}</div>}
      {u.phase === 'over' && <div className="rounded-2xl p-3 text-center cute text-2xl" style={{ ...card3d, background: '#ffe9a8' }}>{u.winners.includes(me.pid) ? `🏆 ${t('你赢了！', 'You win!')}` : `${ROLES[u.winner].icon} ${t(ROLES[u.winner].zh, ROLES[u.winner].en)}${t('获胜', ' wins')}`}</div>}

      {asked && <div className="rounded-2xl bg-rose-500/25 border-2 border-rose-400 p-3 flex flex-col gap-2 text-center">
        <div className="font-black">{u.ask.need === 'elixir'
          ? <>{name(u.ask.from)} {t('倒下了！要用「灵药」救吗？', 'is falling! Use an Elixir?')}</>
          : <>{name(u.ask.from)} {t(`的「${VIA[u.ask.via][0]}」！点一张「${CARDS[u.ask.need].zh}」`, `'s ${VIA[u.ask.via][1]}! Tap a ${CARDS[u.ask.need].en}`)}</>}</div>
        <button onClick={() => send({ a: 'pass' })} className="btn bg-white/20 !py-2">{u.ask.need === 'elixir' ? t('不救', 'Let them fall') : t('不出（受伤）', 'Take the hit')}</button>
      </div>}
      {u.phase === 'respond' && !asked && <div className="text-center opacity-80 text-sm">{t('等待', 'Waiting for')} {name(u.ask.who)}…</div>}
      {discarding && <div className="rounded-2xl bg-amber-400/20 border-2 border-amber-300 p-2 text-center font-black">{t(`手牌太多：选 ${m.discard} 张弃掉`, `Too many cards: pick ${m.discard} to discard`)}</div>}

      <div className="grid grid-cols-4 gap-2 pt-2">
        {m.hand.map((c) => <HandCard key={c.id} c={c} t={t} sel={sel.includes(c.id)} onClick={() => tap(c)}
          dim={asked ? c.k !== u.ask.need : !discarding && !skill && !(myTurn && m.can[c.k]?.ok)} />)}
      </div>
      {!m.hand.length && !mine.dead && <div className="text-center opacity-60 text-sm">{t('没有手牌', 'No cards in hand')}</div>}

      {chosen && !skill && !discarding && !asked && <div className="rounded-2xl p-2 flex flex-col gap-2" style={{ background: 'rgba(255,255,255,.14)' }}>
        <div className="flex gap-2 items-center"><Pic f={chosen.k} size={48} /><div className="text-sm"><b>{t(CARDS[chosen.k].zh, CARDS[chosen.k].en)}</b>：{t(...CARDS[chosen.k].text)}</div></div>
        {myTurn && can && !can.ok && <div className="text-sm font-bold text-amber-300">{chosen.k === 'strike' ? t('范围内没有人，或这回合已经出过「突刺」。', 'Nobody in range, or you have struck already.') : chosen.k === 'block' ? t('「格挡」只在被攻击时用。', 'Block is for when you are attacked.') : t('现在用不上。', 'No use right now.')}</div>}
        {myTurn && can?.ok && !can.targets && <button onClick={() => use()} className="btn bg-emerald-500 !py-2">{t('使用', 'Use it')}</button>}
        {myTurn && can?.ok && can.targets && !target && <><div className="text-center text-sm font-black">{t('选择目标', 'Pick a target')}</div><Targets ids={can.targets} /></>}
        {target && <div className="grid grid-cols-2 gap-2">
          {u.players[target].cards > 0 && <button onClick={() => use(target)} className="btn bg-white/20 !py-2">🂠 {t('随机手牌', 'A hand card')}</button>}
          {u.players[target].equip.map((g) => <button key={g.slot} onClick={() => use(target, g.slot)} className="btn bg-white/20 !py-2">{CARDS[g.k].icon} {t(CARDS[g.k].zh, CARDS[g.k].en)}</button>)}
        </div>}
      </div>}

      {skill && <div className="rounded-2xl p-2 flex flex-col gap-2" style={{ background: 'rgba(255,255,255,.14)' }}>
        <div className="text-sm font-black text-center">{sel.length < 2 ? t('先选 2 张要弃的手牌', 'First pick 2 cards to give up') : t('选择目标', 'Pick a target')}</div>
        {sel.length === 2 && <Targets ids={m.skill} />}
      </div>}

      {discarding && <button disabled={sel.length !== m.discard} onClick={() => send({ a: 'discard', ids: sel })} className="btn bg-emerald-500 !py-3">{t('弃掉', 'Discard')} {sel.length}/{m.discard}</button>}
      {myTurn && <div className="flex gap-2 mt-auto">
        {m.skill && <button onClick={() => { setSkill(!skill); setSel([]) }} className="btn bg-rose-500 !py-3 flex-1">{skill ? t('取消', 'Cancel') : `🔥 ${t(...hero.skill)}`}</button>}
        <button onClick={() => send({ a: 'end' })} className="btn bg-sky-500 !py-3 flex-1">{t('结束回合', 'End turn')}</button>
      </div>}
    </div>
  )
}

// one line of history, in both languages; `n` turns a player id into a name
export function line(e, n) {
  const c = e.key && CARDS[e.key], at = e.target ? [`→ ${n(e.target)}`, `→ ${n(e.target)}`] : ['', '']
  switch (e.k) {
    case 'chose': return [`${n(e.pid)} 选了${HEROES[e.hero].zh}`, `${n(e.pid)} picks ${HEROES[e.hero].en}`]
    case 'turn': return [`轮到 ${n(e.pid)}`, `${n(e.pid)}'s turn`]
    case 'play': return [`${n(e.pid)} 出「${c.zh}」${at[0]}`, `${n(e.pid)} plays ${c.en} ${at[1]}`]
    case 'answer': return [`${n(e.pid)} 回应「${c.zh}」`, `${n(e.pid)} answers with ${c.en}`]
    case 'miss': return [`对 ${n(e.pid)} 的突刺落空了`, `The Strike misses ${n(e.pid)}`]
    case 'hit': return [`${n(e.pid)} 失去 ${e.n} 点体力`, `${n(e.pid)} loses ${e.n} health`]
    case 'heal': return [`${n(e.pid)} 回复 ${e.n} 点体力`, `${n(e.pid)} restores ${e.n}`]
    case 'skill': return [`${n(e.pid)} 发动「东风」→ ${n(e.target)}`, `${n(e.pid)} calls the East Wind on ${n(e.target)}`]
    case 'die': return [`${n(e.pid)} 倒下了！身份是${ROLES[e.role].zh}`, `${n(e.pid)} has fallen: the ${ROLES[e.role].en}`]
    case 'bounty': return [`${n(e.pid)} 击败叛军，摸 3 张`, `${n(e.pid)} beat a Rebel and draws 3`]
    case 'shame': return [`${n(e.pid)} 误伤近卫，弃光所有牌`, `${n(e.pid)} felled a Guard and loses every card`]
    case 'discard': return [`${n(e.pid)} 弃了 ${e.n} 张牌`, `${n(e.pid)} discards ${e.n}`]
    case 'win': return [`${ROLES[e.side].zh}获胜！`, `The ${ROLES[e.side].en} side wins!`]
    default: return ['', '']
  }
}
const SPOKEN = { play: 0, die: 2, win: 2, skill: 1, miss: 0, shame: 1 }
function useCalls(u, name) {
  const last = useRef(u.events.at(-1)?.seq || 0)
  useEffect(() => {
    for (const e of u.events) {
      if (e.seq <= last.current) continue
      last.current = e.seq
      if (e.k in SPOKEN) say(...line(e, name), { priority: SPOKEN[e.k] })
    }
  }, [u.events, name])
}

// one player on the TV: everything the table is allowed to know, spelled out
const SHORT = { spear: 'Spear', longbow: 'Bow', repeater: 'Crossbow', armor: 'Armour', steed: 'Horse', wagon: 'Chariot' } // four English names must fit one row
function Seat({ p, who, t, turn, hot, won, rows }) {
  const r = p.role && ROLES[p.role], hero = HEROES[p.hero]
  const face = rows === 2 ? 118 : rows === 3 ? 94 : 66
  const badge = <span className="rounded-full px-2 text-xs font-black text-white whitespace-nowrap" style={{ background: r ? (p.role === 'lord' ? '#b8741a' : p.role === 'rebel' ? '#b23a2e' : p.role === 'spy' ? '#6b4aa8' : '#2f7d5b') : '#6b7280' }}>{r ? `${r.icon} ${t(r.zh, r.en)}` : t('身份未知', 'Role hidden')}</span>
  const box = { ...card3d, background: won ? '#ffe9a8' : '#faf6ec', border: `4px solid ${hot ? '#d9483b' : turn ? '#f0a500' : INK}`, opacity: p.dead ? 0.55 : 1, height: rows === 2 ? 204 : rows === 3 ? 160 : 132, boxShadow: turn ? '0 0 18px 4px rgba(240,165,0,.7)' : card3d.boxShadow }
  if (!hero) return ( // still choosing
    <div className="no-outline rounded-2xl flex items-center gap-3 p-1.5 leading-tight overflow-hidden" style={box}>
      <div className="flex flex-col items-center gap-0.5 shrink-0" style={{ width: Math.max(face, 84) }}><Pic f="back" size={face} />{badge}</div>
      <div className="flex flex-col gap-1 min-w-0">
        <div className="flex items-center gap-1"><Avatar a={who?.avatar} size={32} /><b className="truncate text-xl">{who?.name}</b></div>
        <div className="font-black opacity-70">{turn ? t('正在选武将…', 'Choosing a hero…') : t('等着选武将', 'Waiting to choose')}</div>
      </div>
    </div>
  )
  return (
    <div className="no-outline rounded-2xl flex flex-col p-1.5 leading-tight overflow-hidden" style={box}>
      <div className="flex gap-2 flex-1 min-h-0">
        <div className="flex flex-col items-center gap-0.5 shrink-0" style={{ width: Math.max(face, 84) }}>
          <Pic f={'hero-' + p.hero} size={face} />
          {badge}
        </div>
        <div className="flex-1 min-w-0 flex flex-col gap-0.5">
          <div className="flex items-center gap-1">
            <Avatar a={who?.avatar} size={26} />
            <b className="truncate text-lg">{p.dead && '💀 '}{who?.name}</b>
            <span className="ml-auto whitespace-nowrap font-black text-sm rounded-md px-1.5 text-white" style={{ background: INK }}>{t('手牌', 'Hand')} {p.cards}</span>
          </div>
          <div className="flex items-center gap-2 whitespace-nowrap"><b>{heroName(p.hero, t)}</b><Hearts hp={p.hp} max={p.max} size="text-sm" /><span className="text-xs font-black opacity-70">{p.hp}/{p.max}</span></div>
          <div style={{ fontSize: 13 }}><b style={{ color: '#a4521b' }}>{t(...hero.skill)}</b>：{t(...hero.text)}</div>
        </div>
      </div>
      <div className="flex gap-1 whitespace-nowrap shrink-0">
        {p.equip.map((g) => <span key={g.slot} className="flex items-center gap-0.5 rounded-md pr-1.5 font-black min-w-0" style={{ fontSize: 12, background: TINT[CARDS[g.k].type], border: `2px solid ${INK}` }}><Pic f={g.k} size={20} round={4} /><span className="truncate">{t(CARDS[g.k].zh, SHORT[g.k])}</span></span>)}
        {!p.equip.length && <span className="opacity-50 font-bold" style={{ fontSize: 12 }}>{t('没有装备', 'No items')}</span>}
      </div>
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), rows = Math.max(2, Math.ceil(u.order.length / 2))
  useCalls(u, name)
  const ask = u.phase === 'respond' && u.ask
  const notes = [...u.events].reverse().filter((e) => e.k !== 'turn')
  return <>
    <div className="absolute grid grid-cols-2 gap-2" style={{ left: 20, top: 60, width: 898 }}>
      {u.order.map((pid) => <Seat key={pid} p={u.players[pid]} who={by[pid]} t={t} rows={rows} turn={u.phase === 'pick' ? u.picking.includes(pid) : u.turn === pid && u.phase !== 'over'} hot={ask && ask.who === pid} won={u.winners.includes(pid)} />)}
    </div>

    <div className="absolute rounded-2xl flex flex-col items-center justify-center text-center px-4" style={{ left: 20, width: 898, top: rows === 2 ? 492 : rows === 3 ? 566 : 618, height: rows === 2 ? 180 : rows === 3 ? 140 : 96, background: '#24365a', color: '#fff', border: '3px solid #f4c95d', textShadow: 'none' }}>
      {u.phase === 'over' ? <div className="cute text-3xl text-amber-300">🏆 {t(ROLES[u.winner].zh, ROLES[u.winner].en)}{t('获胜！', ' wins!')} {u.winners.map((p) => <span key={p} className="mx-1"><Who p={by[p]} /></span>)}</div>
        : u.phase === 'pick' ? <>
          <div className="cute text-2xl">{u.picking.map((p) => <span key={p} className="mx-1"><Who p={by[p]} /></span>)} {t(`正在 ${E.CHOICES} 选 1`, 'choosing a hero')}<span className="text-amber-300 ml-3">{u.deadline ? `⏱ ${secs(u.deadline)}` : ''}</span></div>
          <div className="text-base opacity-85">{notes[0] ? t(...line(notes[0], name)) : t('君主先选，其他人随后', 'The Lord picks first, then everyone else')}</div>
        </> : <>
          <div className="cute text-2xl">{ask
            ? (ask.need === 'elixir' ? <><Who p={by[ask.from]} /> {t('倒下了！', 'is falling! ')}<Who p={by[ask.who]} /> {t('要救吗？', ', save them?')}</> : <><Who p={by[ask.who]} /> {t(`要出「${CARDS[ask.need].zh}」应对${VIA[ask.via][0]}`, `must answer the ${VIA[ask.via][1]} with a ${CARDS[ask.need].en}`)}</>)
            : <>{t('轮到', 'Turn:')} <Who p={by[u.turn]} /> {u.phase === 'discard' ? t('· 正在弃牌', '· discarding') : t('· 出牌', '· playing')}</>}
            <span className="text-amber-300 ml-3">{u.deadline ? `⏱ ${secs(u.deadline)}` : ''}</span></div>
          <div className="text-base opacity-85">{notes[0] ? t(...line(notes[0], name)) : t('三国烽烟令，开局！', 'Beacon Orders begins!')}</div>
          {rows < 4 && <div className="text-sm opacity-60">{t(`牌堆 ${u.deck}`, `${u.deck} cards left`)}</div>}
        </>}
    </div>

    <TVPanel tall>
      <div className="cute text-2xl mb-2">📜 {t('战况', 'Log')}</div>
      <div className="text-base flex flex-col gap-1.5">{notes.slice(0, 14).map((e, i) => <div key={e.seq} className={i === 0 ? 'font-black' : 'opacity-75'}>{t(...line(e, name))}</div>)}</div>
    </TVPanel>
  </>
}
