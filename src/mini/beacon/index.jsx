import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { say } from '../../utils/voiceModerator'
import * as E from './engine'
import { useT } from '../../i18n'
import { secs, byIdOf, TVPanel, Spectator, RulesBox, R, Who } from '../ui'

const { CARDS, HEROES, ROLES, TABLE, SIDES, GEAR, SECONDS } = E
export const id = 'beacon', icon = '⚔️', zh = '三国烽烟令', en = 'Beacon Orders', min = 4, max = 10
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

const TINT = { basic: '#fdf3da', trick: '#dcebfb', delayed: '#fbe3ef', weapon: '#f6dccd', armor: '#dcf0d8', minus: '#ece2f8', plus: '#ece2f8' }
const INK = '#24292e'
const CLOTH = '#1f3b34' // the green table mat
const LINE = 'rgba(233,240,230,.7)'
const ART = (f) => `${import.meta.env?.BASE_URL || './'}assets/beacon/${f}.webp`
const Pic = ({ f, size, round = 8 }) => <img src={ART(f)} alt="" draggable={false} style={{ width: size, height: size, maxWidth: 'none', borderRadius: round }} />
// the identity cards are upright; with no role given you see the back
const RoleCard = ({ role, w }) => <img src={ART(`role-${role || 'back'}`)} alt="" draggable={false} style={{ width: w, height: Math.round(w * 1.545), maxWidth: 'none', borderRadius: w * 0.09 }} />
const card3d = { border: `3px solid ${INK}`, color: INK, textShadow: 'none', boxShadow: '0 3px 0 rgba(0,0,0,.3)' }
const SLOTS = { weapon: ['武器', 'Weapon', '⚔️'], armor: ['防具', 'Armour', '🛡️'], minus: ['进攻马', 'Attack', '🐎'], plus: ['防御马', 'Guard', '🐴'] }
const TYPES = { basic: ['基本牌', 'Basic cards'], trick: ['锦囊牌', 'Tricks'], delayed: ['延时锦囊（放进判定区）', 'Delayed tricks (judging area)'], gear: ['装备牌', 'Equipment'] }
const typeOf = (k) => (GEAR.includes(CARDS[k].type) ? 'gear' : CARDS[k].type)

// health is kept in life tokens: full ones coloured by how hurt you are, lost ones left as outlines
const TOKEN = 'M12 2C18 2 21.500 6 20 11C18.500 16 14 19.500 12 22.500C10 19.500 5.500 16 4 11C2.500 6 6 2 12 2Z'
export function Life({ hp, max, size = 16, dark }) {
  const fill = hp <= 1 ? '#e5484d' : hp <= max / 2 ? '#f0b429' : '#2fbf80'
  return (
    <span className="inline-flex items-center gap-px align-middle whitespace-nowrap" role="img" aria-label={`${hp}/${max}`}>
      {Array.from({ length: max }, (_, i) => <svg key={i} width={size} height={size} viewBox="0 0 24 24"><path d={TOKEN} fill={i < hp ? fill : 'none'} stroke={i < hp ? '#14241f' : dark ? 'rgba(255,255,255,.45)' : 'rgba(36,41,46,.35)'} strokeWidth="1.8" /></svg>)}
    </span>
  )
}
const Side = ({ h, t, size = 20 }) => <span className="inline-flex items-center justify-center rounded-full font-black shrink-0" style={{ width: size, height: size, fontSize: size * 0.55, color: '#fff', background: { wei: '#2b5ea7', shu: '#b23a2e', wu: '#2f7d5b', qun: '#6b6560' }[HEROES[h].side], border: '2px solid #f4c95d' }} title={t(...SIDES[HEROES[h].side])}>{SIDES[HEROES[h].side][0]}</span>

// every card of one family, straight from the game's own list so the rules cannot drift from play
function CardList({ type, brief }) {
  const { t } = useT()
  return (
    <div className="flex flex-col gap-1">
      <b className="text-amber-300">{t(...TYPES[type])}</b>
      <div className={brief ? 'grid grid-cols-2 gap-1' : 'flex flex-col gap-1'}>
        {Object.entries(CARDS).filter(([k]) => typeOf(k) === type).map(([k, c]) => (
          <div key={k} className="flex gap-2 items-center"><Pic f={k} size={brief ? 30 : 40} round={6} /><span className={brief ? '' : 'text-sm leading-snug'}><b>{t(c.zh, c.en)}</b> ×{c.n}{!brief && <>{t('：', ': ')}{t(...c.text)}</>}</span></div>
        ))}
      </div>
    </div>
  )
}
function SecondList({ brief }) {
  const { t } = useT()
  return (
    <div className="flex flex-col gap-1">
      <b className="text-amber-300">{t('副技（选完武将再选一个）', 'Second skills (chosen after your hero)')}</b>
      <div className={brief ? 'grid grid-cols-2 gap-x-3' : 'flex flex-col gap-1'}>
        {Object.entries(SECONDS).map(([k, x]) => <div key={k} className={brief ? '' : 'text-sm'}><b>{t(x.zh, x.en)}</b>{t('：', ': ')}{t(...x.text)}</div>)}
      </div>
    </div>
  )
}
function RoleRow() {
  const { t } = useT()
  return (
    <div className="grid grid-cols-4 gap-2 justify-items-center text-center">
      {Object.entries(ROLES).map(([k, r]) => <div key={k} className="flex flex-col items-center gap-1"><RoleCard role={k} w={64} /><b className="text-sm">{t(r.zh, r.en)}</b></div>)}
    </div>
  )
}
function HeroList() {
  const { t } = useT()
  return (
    <div className="flex flex-col gap-1">
      <b className="text-amber-300">{t('武将一览', 'The heroes')}</b>
      {Object.entries(HEROES).map(([k, h]) => (
        <div key={k} className="flex gap-2 items-center"><Pic f={'hero-' + k} size={44} /><span className="text-sm leading-snug"><Side h={k} t={t} size={18} /> <b>{t(h.zh, h.en)}</b> <Life hp={h.hp} max={h.hp} size={11} /> <b>{t(...h.skill)}</b>{t('：', ': ')}{t(...h.text)}<br />{t('副技二选一：', 'Second skill, one of: ')}{h.second.map((x) => t(SECONDS[x].zh, SECONDS[x].en)).join(' / ')}</span></div>
      ))}
    </div>
  )
}

export function Rules({ big }) {
  const roles = (n) => TABLE[n].reduce((m, r) => ({ ...m, [r]: (m[r] || 0) + 1 }), {})
  const line = (n, lang) => Object.entries(roles(n)).map(([r, c]) => `${ROLES[r][lang]}×${c}`).join(lang === 'zh' ? ' ' : ' ')
  const people = Object.keys(TABLE).map(Number)
  const how = <>
    <R k="胜利 Winning">{`君主：除掉所有叛军和密探。近卫：保护君主，君主赢你就赢。叛军：让君主倒下就赢。密探：先让其他人全部出局，最后单独击败君主；君主提早倒下而场上还有别人，算叛军赢。 / Lord: remove every Rebel and the Spy. Guards win with the Lord. Rebels win the moment the Lord falls. Spy: be the last one left with the Lord, then beat them; if the Lord falls while others still stand, the Rebels win.`}</R>
    <R k="人数 Table">{`${people.map((n) => `${n} 人：${line(n, 'zh')}`).join('；')}。只有君主公开身份。 / ${people.map((n) => `${n}p: ${line(n, 'en')}`).join('; ')}. Only the Lord is shown.`}</R>
    <R k="开局 Setup">{`君主先从 ${E.CHOICES} 位武将里选 1 位并公开，其他人再各选 1 位。每位武将有 1 个主技，选完后再从 2 个副技里选 1 个。体力上限看武将（3 到 5），君主再加 1。每人起手 4 张牌。 / The Lord picks 1 of ${E.CHOICES} heroes in the open, then everyone else picks. Each hero has a main skill; you then choose 1 of 2 second skills. The hero sets your health (3 to 5); the Lord has 1 more. Everyone starts with 4 cards.`}</R>
    <R k="回合 Turn">{`一、准备：回合开始。二、判定：判定区里的牌逐张翻牌结算，后放的先算。三、摸牌：摸 2 张。四、出牌：任意顺序出牌、用技能；「突刺」一般每回合一张（个别武将、兵器和锦囊例外）。五、弃牌：手牌不能超过当前体力，多的弃掉。六、结束：轮到下一位。 / 1 Ready. 2 Judge: each card in your judging area is resolved by flipping a card, newest first. 3 Draw 2. 4 Play cards and skills in any order, usually one Strike a turn. 5 Discard down to your current health (a few heroes and cards change these). 6 The next player starts.`}</R>
    <R k="判定 Judging">{`翻开牌堆最上面一张，看它的花色点数。笙歌：红桃无事。断粮：梅花无事。天雷：黑桃 2–9 中招。藤甲：红色挡下突刺。 / Turn over the top card and read its suit and number. Revelry: a heart is safe. Famine: a club is safe. Thunder: a spade 2–9 hits. Rattan Armour: red blocks a Strike.`}</R>
    <R k="距离 Distance">{`距离 = 两人之间较近一边的座位数；你有进攻马 −1，对方有防御马 +1，最少是 1。「突刺」要距离不超过你的攻击范围（没有武器是 1）。例：坐隔一位是距离 2，需要长枪、进攻马，或对方没有防御马时的黄忠。 / Distance is the seats between you the shorter way round; your attack horse takes 1 off, their guard horse adds 1, never below 1. A Strike needs distance within your attack range (1 bare-handed). Two seats away needs a longer weapon, an attack horse or Huang Zhong.`}</R>
    <R k="倒下 Falling">{`体力到 0 进入濒死：从当前回合的人开始，依次问谁出「灵药」救。没人救就出局、亮身份、丢掉所有牌。 / At 0 health everyone holding an Elixir is asked in turn, starting with the current player. Unsaved, you are out: your role is shown and your cards are discarded.`}</R>
    <R k="奖惩 Rewards">{`击败叛军的人摸 3 张。君主击败近卫，要弃掉所有手牌和装备。 / Whoever beats a Rebel draws 3. A Lord who fells a Guard loses every card and item.`}</R>
  </>
  if (big) return ( // the TV shows the short form; phones carry the full text of every card
    <div className="grid grid-cols-2 gap-6 text-xl">
      <div className="flex flex-col gap-2">{how}</div>
      <div className="flex flex-col gap-3"><CardList type="basic" brief /><CardList type="trick" brief /><CardList type="delayed" brief /><CardList type="gear" brief /><SecondList brief /><div className="opacity-80"><Hint /></div></div>
    </div>
  )
  return <RulesBox><RoleRow />{how}<CardList type="basic" /><CardList type="trick" /><CardList type="delayed" /><CardList type="gear" /><SecondList /><HeroList />  <R k="战功 Merit">造成 1 点伤害 +2，救别人回复 1 点 +2，击倒一人 +5，获胜方每人 +10。只算大家看得见的事，不会泄露身份；战功不影响胜负。 / 1 damage dealt +2, restoring 1 health to someone else +2, felling a player +5, winning +10 each. Only public deeds count, so no role is given away; merit does not decide the winner.</R>
    </RulesBox>
}
function Hint() { const { t } = useT(); return t('每张牌和每位武将的说明：手机按 📖 规则。', 'Every card and hero is explained under 📖 Rules on your phone.') }

const Suit = ({ c }) => (c.s ? <span className="font-black" style={{ color: E.isRed(c) ? '#c22f2f' : INK }}>{c.s}{{ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' }[c.r] || c.r}</span> : null)
function HandCard({ c, t, sel, dim, onClick }) {
  const info = CARDS[c.k]
  return (
    <button onClick={onClick} aria-pressed={sel} className="relative rounded-xl flex flex-col items-center justify-center pt-4 pb-1.5 px-1 leading-tight" style={{ ...card3d, background: TINT[info.type], opacity: dim ? 0.5 : 1, transform: sel ? 'translateY(-6px)' : 'none', borderColor: sel ? '#e8833a' : INK }}>
      <span className="absolute top-0.5 left-1.5 text-xs"><Suit c={c} /></span>
      <Pic f={c.k} size={52} />
      <span className="font-black text-sm">{t(info.zh, info.en)}</span>
    </button>
  )
}

// a player's mat on the phone: what is waiting to be judged and what is equipped
function Gear({ p, t }) {
  return (
    <div className="rounded-xl p-1.5 flex flex-col gap-1 text-white" style={{ background: CLOTH, border: `1.5px solid ${LINE}` }}>
      <div className="flex gap-1 items-center text-xs min-h-6"><Pic f="judge" size={22} round={5} /><b className="opacity-70">{t('判定区', 'Judging')}</b>{p.judge.map((k) => <span key={k} className="rounded px-1 font-black flex items-center gap-0.5" style={{ background: TINT.delayed, color: INK }}><Pic f={k} size={20} round={3} />{t(CARDS[k].zh, CARDS[k].en)}</span>)}</div>
      <div className="grid grid-cols-4 gap-1">
        {GEAR.map((slot) => {
          const g = p.equip.find((x) => x.slot === slot), [zh, en] = SLOTS[slot]
          return <div key={slot} className="rounded-lg h-12 flex flex-col items-center justify-center text-center leading-tight" style={g ? { background: TINT[CARDS[g.k].type], color: INK } : { border: `1px dashed ${LINE}`, opacity: 0.6 }}>
            {g ? <><Pic f={g.k} size={24} round={4} /><span className="font-black" style={{ fontSize: 10 }}>{t(CARDS[g.k].zh, CARDS[g.k].en)}</span></> : <span style={{ fontSize: 11 }}>{t(zh, en)}</span>}
          </div>
        })}
      </div>
    </div>
  )
}

const heroName = (h, t) => t(HEROES[h].zh, HEROES[h].en)
const VIA = { strike: ['突刺', 'Strike'], volley: ['箭雨', 'Arrow Volley'], drums: ['战鼓', 'War Drums'], duel: ['单挑', 'Duel'], dying: ['倒下', 'falling'] }
// the trick a Counterplot is being offered against
const trick = (k) => [CARDS[k].zh, CARDS[k].en]

// the start of a game: your role, and three heroes to choose from
function PickHero({ u, m, me, by, t, send }) {
  const [want, setWant] = useState(null), [sec, setSec] = useState(null), [hide, setHide] = useState(false)
  const role = ROLES[m.role], mine = u.players[me.pid]
  const lord = u.order.find((p) => u.players[p].role === 'lord'), taken = u.players[lord].hero
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="rounded-2xl p-2 flex flex-col gap-1" style={{ ...card3d, background: '#faf6ec' }}>
        <div className="flex gap-2 items-center">
          <button onClick={() => setHide(!hide)} aria-label={t('显示或隐藏身份', 'Show or hide your role')} className="shrink-0"><RoleCard role={hide ? null : m.role} w={48} /></button>
          <div className="flex flex-col gap-1 items-start">
            <button onClick={() => setHide(!hide)} className="rounded-full px-3 py-1 font-black text-sm text-white" style={{ background: INK }}>{hide ? `🙈 ${t('身份已隐藏', 'Role hidden')}` : t(role.zh, role.en)}</button>
            {!hide && <div className="text-xs font-bold">{t(...role.goal)}</div>}
          </div>
        </div>
      </div>
      {lord !== me.pid && taken && <div className="text-center text-sm font-black">👑 {t('君主', 'The Lord')} <Who p={by[lord]} /> {t('选了', 'took')} {heroName(taken, t)}</div>}
      {m.offer ? <>
        <div className="flex justify-between items-center font-black"><span>{t(`${E.CHOICES} 选 1：选你的武将`, `Pick 1 of ${E.CHOICES} heroes`)}</span><span className="text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span></div>
        {m.offer.map((h) => (
          <button key={h} onClick={() => { setWant(h); if (want !== h) setSec(null) }} aria-pressed={want === h} className="rounded-2xl p-2 flex gap-2 items-center text-left" style={{ ...card3d, background: want === h ? '#fff0c2' : '#faf6ec', borderColor: want === h ? '#e8833a' : INK }}>
            <Pic f={'hero-' + h} size={84} />
            <span className="flex-1 min-w-0 flex flex-col gap-0.5">
              <span className="font-black text-lg flex items-center gap-1.5 flex-wrap"><Side h={h} t={t} />{heroName(h, t)} <Life hp={HEROES[h].hp + (m.role === 'lord' ? 1 : 0)} max={HEROES[h].hp + (m.role === 'lord' ? 1 : 0)} size={15} /></span>
              <span className="text-sm"><b style={{ color: '#a4521b' }}>{t(...HEROES[h].skill)}</b>：{t(...HEROES[h].text)}</span>
            </span>
          </button>
        ))}
        {want && <div className="flex flex-col gap-1">
          <div className="font-black">{t(`再选一个副技（${HEROES[want].zh}二选一）`, `Now a second skill for ${HEROES[want].en}`)}</div>
          <div className="grid grid-cols-2 gap-2">
            {HEROES[want].second.map((k) => (
              <button key={k} onClick={() => setSec(k)} aria-pressed={sec === k} className="rounded-2xl p-2 text-left flex flex-col" style={{ ...card3d, background: sec === k ? '#d9f7e6' : '#faf6ec', borderColor: sec === k ? '#2fbf80' : INK }}>
                <b>{t(SECONDS[k].zh, SECONDS[k].en)}</b><span className="text-xs">{t(...SECONDS[k].text)}</span>
              </button>
            ))}
          </div>
        </div>}
        <button disabled={!want || !sec} onClick={() => send({ a: 'pick', hero: want, second: sec })} className="btn bg-emerald-500 !py-3 mt-auto">{!want ? t('先点一位', 'Tap a hero first') : !sec ? t('再点一个副技', 'Now tap a second skill') : t(`就选${HEROES[want].zh}`, `Play ${HEROES[want].en}`)}</button>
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
  const need = asked ? u.ask.need : null
  const discarding = m.discard > 0
  const chosen = m.hand.find((c) => c.id === sel[0])
  const can = chosen && m.can[chosen.k]
  const tap = (c) => {
    if (asked) { if (c.k === need) send({ a: 'respond', id: c.id }); return }
    setTarget(null)
    if (discarding || skill) { const max = discarding ? m.discard : 2; setSel(sel.includes(c.id) ? sel.filter((x) => x !== c.id) : [...sel, c.id].slice(-max)) } else setSel(sel[0] === c.id ? [] : [c.id])
  }
  const use = (to, gear) => { send({ a: 'play', id: chosen.id, target: to, gear }); setSel([]); setTarget(null) }
  const pick = (p) => {
    if (skill) { send({ a: 'skill', ids: sel, target: p }); setSkill(false); setSel([]); return }
    if ((chosen.k === 'raid' || chosen.k === 'seize') && u.players[p].equip.length + u.players[p].judge.length) setTarget(p)
    else use(p)
  }
  const Targets = ({ ids }) => (
    <div className="grid grid-cols-2 gap-2">{ids.map((p) => (
      <button key={p} onClick={() => pick(p)} className="rounded-2xl py-2 px-2 font-black bg-white/15 text-sm flex flex-col items-center">
        <span className="truncate max-w-full"><Who p={by[p]} />{p === me.pid && t('（我）', ' (me)')}</span>
        <span className="text-xs opacity-90 flex items-center gap-1">{heroName(u.players[p].hero, t)} <Life hp={u.players[p].hp} max={u.players[p].max} size={10} dark /></span>
        <span className="text-xs opacity-80">{t('手牌', 'Hand')} {u.players[p].cards} {u.players[p].equip.map((g) => CARDS[g.k].icon).join('')}{u.players[p].judge.map((k) => CARDS[k].icon).join('')}</span>
      </button>))}</div>
  )
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="rounded-2xl p-2 flex flex-col gap-1" style={{ ...card3d, background: '#faf6ec' }}>
        <div className="flex gap-2 items-center">
          <button onClick={() => setHide(!hide)} aria-label={t('显示或隐藏身份', 'Show or hide your role')} className="shrink-0"><RoleCard role={hide ? null : m.role} w={48} /></button>
          <div className="flex-1 flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <button onClick={() => setHide(!hide)} className="rounded-full px-3 py-1 font-black text-sm text-white" style={{ background: INK }}>{hide ? `🙈 ${t('身份已隐藏', 'Role hidden')}` : t(role.zh, role.en)}</button>
              <span className="ml-auto flex items-center gap-1"><Life hp={mine.hp} max={mine.max} size={22} /><b>{mine.hp}/{mine.max}</b></span>
            </div>
            {!hide && <div className="text-xs font-bold">{t(...role.goal)}</div>}
          </div>
        </div>
        <div className="flex gap-2 items-center"><Pic f={'hero-' + mine.hero} size={64} /><div className="text-sm"><Side h={mine.hero} t={t} size={18} /> <b>{heroName(mine.hero, t)}</b> · {t(...hero.skill)}{t('：', ': ')}{t(...hero.text)}{mine.second && <div><b>{t(SECONDS[mine.second].zh, SECONDS[mine.second].en)}</b>{t('：', ': ')}{t(...SECONDS[mine.second].text)}</div>}</div></div>
      </div>
      <Gear p={mine} t={t} />

      <div className="flex justify-between items-center text-sm font-black">
        <span>{u.phase === 'over' ? '' : <>{t('轮到', 'Turn:')} {name(u.turn)}</>}</span>
        <span className="text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span>
      </div>

      {mine.dead && u.phase !== 'over' && <div className="text-center opacity-80">💀 {t('你倒下了，安静看戏', 'You have fallen; watch on')}</div>}
      {u.phase === 'over' && <div className="rounded-2xl p-3 text-center cute text-2xl" style={{ ...card3d, background: '#ffe9a8' }}>{u.winners.includes(me.pid) ? `🏆 ${t('你赢了！', 'You win!')}` : `${ROLES[u.winner].icon} ${t(ROLES[u.winner].zh, ROLES[u.winner].en)}${t('获胜', ' wins')}`}</div>}

      {asked && need === 'harvest' && <div className="rounded-2xl bg-amber-400/20 border-2 border-amber-300 p-2 flex flex-col gap-2">
        <div className="font-black text-center">🧺 {t('丰收：挑一张', 'Harvest: take one')}</div>
        <div className="grid grid-cols-4 gap-2">{u.table.map((c) => <HandCard key={c.id} c={c} t={t} onClick={() => send({ a: 'take', id: c.id })} />)}</div>
      </div>}
      {asked && need !== 'harvest' && <div className="rounded-2xl bg-rose-500/25 border-2 border-rose-400 p-3 flex flex-col gap-2 text-center">
        <div className="font-black">{need === 'elixir'
          ? <>{name(u.ask.from)} {t('倒下了！要用「灵药」救吗？', 'is falling! Use an Elixir?')}</>
          : need === 'negate'
            ? <>{u.ask.from && <>{name(u.ask.from)} {t('的', "'s ")}</>}{t(`「${trick(u.ask.key)[0]}」要落在`, `${trick(u.ask.key)[1]} is about to hit `)} {name(u.ask.on)}{t('！点「破计」挡掉？', '! Tap a Counterplot to stop it?')}</>
            : <>{name(u.ask.from)} {t(`的「${VIA[u.ask.via][0]}」！点一张「${CARDS[need].zh}」`, `'s ${VIA[u.ask.via][1]}! Tap a ${CARDS[need].en}`)}</>}</div>
        <button onClick={() => send({ a: 'pass' })} className="btn bg-white/20 !py-2">{need === 'elixir' ? t('不救', 'Let them fall') : need === 'negate' ? t('不挡', 'Let it happen') : t('不出（受伤）', 'Take the hit')}</button>
      </div>}
      {u.phase === 'respond' && !asked && <div className="text-center opacity-80 text-sm">{u.ask.need === 'negate' ? t('有人在考虑破计…', 'Someone is weighing a Counterplot…') : <>{t('等待', 'Waiting for')} {name(u.ask.who)}…</>}</div>}
      {discarding && <div className="rounded-2xl bg-amber-400/20 border-2 border-amber-300 p-2 text-center font-black">{t(`手牌太多：选 ${m.discard} 张弃掉`, `Too many cards: pick ${m.discard} to discard`)}</div>}

      <div className="grid grid-cols-4 gap-2 pt-2">
        {m.hand.map((c) => <HandCard key={c.id} c={c} t={t} sel={sel.includes(c.id)} onClick={() => tap(c)}
          dim={asked ? c.k !== need : !discarding && !skill && !(myTurn && m.can[c.k]?.ok)} />)}
      </div>
      {!m.hand.length && !mine.dead && <div className="text-center opacity-60 text-sm">{t('没有手牌', 'No cards in hand')}</div>}

      {chosen && !skill && !discarding && !asked && <div className="rounded-2xl p-2 flex flex-col gap-2" style={{ background: 'rgba(255,255,255,.14)' }}>
        <div className="flex gap-2 items-center"><Pic f={chosen.k} size={48} /><div className="text-sm"><b>{t(CARDS[chosen.k].zh, CARDS[chosen.k].en)}</b>：{t(...CARDS[chosen.k].text)}</div></div>
        {myTurn && can && !can.ok && <div className="text-sm font-bold text-amber-300">{chosen.k === 'strike' ? t('范围内没有人，或这回合已经出过「突刺」。', 'Nobody in range, or you have struck already.') : chosen.k === 'block' ? t('「格挡」只在被攻击时用。', 'Block is for when you are attacked.') : chosen.k === 'negate' ? t('「破计」等别人出坏锦囊时用。', 'Counterplot waits for a harmful trick.') : t('现在用不上。', 'No use right now.')}</div>}
        {myTurn && can?.ok && !can.targets && <button onClick={() => use()} className="btn bg-emerald-500 !py-2">{t('使用', 'Use it')}</button>}
        {myTurn && can?.ok && can.targets && !target && <><div className="text-center text-sm font-black">{t('选择目标', 'Pick a target')}</div><Targets ids={can.targets} /></>}
        {target && <div className="grid grid-cols-2 gap-2">
          {u.players[target].cards > 0 && <button onClick={() => use(target)} className="btn bg-white/20 !py-2">🂠 {t('随机手牌', 'A hand card')}</button>}
          {u.players[target].equip.map((g) => <button key={g.slot} onClick={() => use(target, g.slot)} className="btn bg-white/20 !py-2">{CARDS[g.k].icon} {t(CARDS[g.k].zh, CARDS[g.k].en)}</button>)}
          {u.players[target].judge.map((k) => <button key={k} onClick={() => use(target, k)} className="btn bg-white/20 !py-2">{t('判定区', 'Judging')} {CARDS[k].icon} {t(CARDS[k].zh, CARDS[k].en)}</button>)}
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
      <details className="rounded-2xl p-2 text-sm shrink-0" style={{ background: '#faf6ec', color: INK, border: `2px solid ${INK}`, textShadow: 'none' }}>
        <summary className="font-black cursor-pointer">🏅 {t('我的战功', 'My merit')} {mine.merit} · 📜 {t('战况与排名', 'history and ranking')}</summary>
        <div className="flex flex-col gap-0.5 mt-1">{[...u.order].sort((x, y) => u.players[y].merit - u.players[x].merit).map((p, i) => <div key={p} className={`flex gap-2 ${p === me.pid ? 'font-black' : ''}`}><span className="w-4">{i + 1}</span><span className="flex-1 truncate">{by[p]?.name}</span><b>{u.players[p].merit}</b></div>)}</div>
        <div className="mt-1 pt-1 overflow-auto flex flex-col gap-0.5" style={{ maxHeight: 150, borderTop: '1px solid rgba(36,41,46,.2)' }}>{[...u.events].reverse().filter((e) => e.k !== 'turn').map((e) => <div key={e.seq}>{t(...line(e, (p) => by[p]?.name))}{e.gain && <b className="ml-1">+{e.gain.n}</b>}</div>)}</div>
      </details>
    </div>
  )
}

// one line of history, in both languages; `n` turns a player id into a name
export function line(e, n) {
  const c = e.key && CARDS[e.key], at = e.target ? [`→ ${n(e.target)}`, `→ ${n(e.target)}`] : ['', '']
  switch (e.k) {
    case 'chose': return [`${n(e.pid)} 选了${HEROES[e.hero].zh}${e.second ? ` · ${SECONDS[e.second].zh}` : ''}`, `${n(e.pid)} picks ${HEROES[e.hero].en}${e.second ? ` · ${SECONDS[e.second].en}` : ''}`]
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
    case 'negate': return [`${n(e.pid)} 破计：挡掉对 ${n(e.on)} 的「${CARDS[e.key].zh}」`, `${n(e.pid)} stops the ${CARDS[e.key].en} on ${n(e.on)}`]
    case 'judge': {
      const c = CARDS[e.key], got = `${e.s}${{ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' }[e.r] || e.r}`
      const said = e.key === 'armor' ? (e.hit ? ['挡下了', 'blocked'] : ['没挡住', 'not blocked']) : e.hit ? ['生效！', 'takes effect!'] : ['无效', 'misses']
      return [`${n(e.pid)} 的${c.zh}判定 ${got}：${said[0]}`, `${n(e.pid)}'s ${c.en} flips ${got}: ${said[1]}`]
    }
    case 'skip': return [`${n(e.pid)} 跳过出牌阶段`, `${n(e.pid)} skips the play phase`]
    case 'shield': return [`${n(e.pid)} 的铁盾挡住了`, `${n(e.pid)}'s Iron Shield holds`]
    case 'drift': return [`天雷移到了 ${n(e.pid)}`, `The Thunderbolt moves on to ${n(e.pid)}`]
    case 'take': return [`${n(e.pid)} 拿走「${c.zh}」`, `${n(e.pid)} takes ${c.en}`]
    case 'discard': return [`${n(e.pid)} 弃了 ${e.n} 张牌`, `${n(e.pid)} discards ${e.n}`]
    case 'win': return [`${ROLES[e.side].zh}获胜！`, `The ${ROLES[e.side].en} side wins!`]
    default: return ['', '']
  }
}
const SPOKEN = { play: 0, die: 2, win: 2, skill: 1, miss: 0, shame: 1, negate: 1, judge: 0 }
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

// the table mat of one player: judging area, four equipment slots, identity card, hero card and life tokens.
// Up to four players stand tall in one row. Five or more take two rows, so each mat is wide and reads left to right.
// Nine or ten make five to a row: the same mat, `tight`, with smaller pictures and print.
const frame = { border: `1.5px solid ${LINE}`, borderRadius: 6 }
function Mat({ p, who, t, turn, hot, won, tall, tight, width, top }) {
  const r = p.role && ROLES[p.role], hero = HEROES[p.hero]
  const face = tall ? Math.min(width - 60, 100) : tight ? 64 : 78
  const slot = tall ? 46 : tight ? 26 : 28
  const cardW = tall ? 50 : 28
  const cardBox = { width: tall ? 82 : 58, height: Math.round(cardW * 1.545), borderRadius: 6 }
  // face down until the role is known, with its name along the foot of the card
  const role = (
    <div className="relative shrink-0 flex justify-center" style={{ width: tall ? 58 : 44 }}>
      <RoleCard role={r ? p.role : null} w={cardW} />
      <span className="absolute bottom-0.5 rounded px-1 font-black whitespace-nowrap" style={{ background: 'rgba(10,20,16,.82)', fontSize: tall ? 13 : 12, border: r ? '1px solid #f4c95d' : 'none' }}>{r ? t(r.zh, r.en) : t('身份牌', 'Role')}</span>
    </div>
  )
  const portrait = (
    <div className="relative shrink-0 self-center" style={{ ...frame, padding: 2 }}>
      <Pic f={p.hero ? 'hero-' + p.hero : 'back'} size={face} round={5} />
      {hero && <span className="absolute -top-1 -left-1"><Side h={p.hero} t={t} size={tall ? 30 : 26} /></span>}
    </div>
  )
  const hand = (
    <div className="flex flex-col items-center justify-center shrink-0" style={{ ...frame, ...cardBox }}>
      <span className="font-black opacity-70" style={{ fontSize: tall ? 13 : 11 }}>{t('手牌', 'Hand')}</span>
      <span className="cute leading-none" style={{ fontSize: tall ? 32 : 24 }}>{p.cards}</span>
    </div>
  )
  const judge = (
    <div className="flex items-center gap-1 px-1 shrink-0 overflow-hidden" style={{ ...frame, height: tall ? 46 : 26 }}>
      <Pic f="judge" size={tall ? 36 : 22} round={5} />
      <span className="font-black opacity-70 whitespace-nowrap" style={{ fontSize: tall ? 15 : 12.5 }}>{t('判定区', 'Judging')}</span>
      {p.judge.map((k) => <span key={k} className="rounded px-0.5 font-black whitespace-nowrap flex items-center gap-0.5" style={{ background: TINT.delayed, color: INK, fontSize: 13 }}><Pic f={k} size={tall ? 26 : 20} round={3} />{(tall || tight) && p.judge.length > 1 ? '' : t(CARDS[k].zh, CARDS[k].en)}</span>)}
    </div>
  )
  const gear = (
    <div className="grid grid-cols-2 gap-1 shrink-0">
      {GEAR.map((g) => {
        const has = p.equip.find((x) => x.slot === g), [zh, en, sign] = SLOTS[g]
        const label = has ? t(CARDS[has.k].zh, SHORT[has.k] || CARDS[has.k].en) : t(zh, en)
        const pictured = !tight || label.length <= 5 // a long English name takes the whole narrow slot
        return <div key={g} className={`flex items-center min-w-0 ${tall ? 'gap-1 px-1' : 'gap-0.5 px-0.5'}`} style={has ? { background: TINT[CARDS[has.k].type], color: INK, borderRadius: 6, height: slot } : { ...frame, height: slot, opacity: 0.55 }}>
          {pictured && (has ? <Pic f={has.k} size={slot - (tall ? 6 : 12)} round={4} /> : <span style={{ fontSize: slot * 0.5, filter: 'grayscale(1)' }}>{sign}</span>)}
          <span className="font-black truncate" style={{ fontSize: tall ? 14 : tight ? 11.5 : 12.5, letterSpacing: tall ? 0 : '-.02em' }}>{label}</span>
        </div>
      })}
    </div>
  )
  const person = <><Avatar a={who?.avatar} size={tall ? 34 : tight ? 26 : 30} /><b className="truncate" style={{ fontSize: tall ? 22 : tight ? 17 : 19 }}>{p.dead && '💀 '}{who?.name}</b></>
  const health = hero && <><Life hp={p.hp} max={p.max} size={tall ? 17 : tight ? 11 : 14} dark /><b className="opacity-80" style={{ fontSize: tall ? 15 : tight ? 12 : 13 }}>{p.hp}/{p.max}</b></>
  const merit = <span className="whitespace-nowrap rounded-full px-1.5 font-black shrink-0" style={{ background: top ? '#ffd36a' : 'rgba(255,255,255,.14)', color: top ? INK : '#ffe9b0', fontSize: tall ? 15 : 13 }} title={t('战功', 'Merit')}>{top ? '👑' : '★'} {p.merit}</span>
  const skills = hero
    ? <div className="flex-1 min-h-0 overflow-hidden px-1.5 py-0.5" style={{ ...frame, fontSize: tall ? 14.5 : tight ? 12.5 : 13.5, lineHeight: tall ? 1.2 : tight ? 1.18 : 1.24 }}><b style={{ color: '#ffd36a' }}>{t(...hero.skill)}</b>{t('：', ': ')}{t(...hero.text)}
      {p.second && <div style={{ marginTop: 2 }}><b style={{ color: '#8fe3bd' }}>{t(SECONDS[p.second].zh, SECONDS[p.second].en)}</b>{t('：', ': ')}{t(...SECONDS[p.second].text)}</div>}
    </div>
    : <div className="flex-1 flex items-center justify-center text-center font-black opacity-80" style={{ ...frame, fontSize: 18 }}>{turn ? t('正在选武将…', 'Choosing a hero…') : t('等着选武将', 'Waiting to choose')}</div>
  return (
    <div className="no-outline relative flex flex-col p-1.5 leading-tight overflow-hidden gap-1" style={{ height: tall ? 520 : tight ? 274 : 264, background: won ? '#6b5417' : CLOTH, color: '#f2f5ee', textShadow: 'none', borderRadius: 10, border: `4px solid ${hot ? '#ff6b5e' : turn ? '#ffc233' : '#0f211c'}`, boxShadow: turn ? '0 0 16px 4px rgba(255,194,51,.75)' : '0 3px 0 rgba(0,0,0,.35)', filter: p.dead ? 'grayscale(1) brightness(.6)' : 'none' }}>
      {tall ? <>
        {judge}
        {gear}
        {portrait}
        <div className="flex justify-center gap-2 shrink-0">{role}{hand}</div>
        <div className="flex items-center gap-1 justify-center shrink-0">{person}{merit}</div>
        {hero && <div className="flex flex-wrap items-center justify-center gap-x-1.5 whitespace-nowrap shrink-0"><b style={{ fontSize: 17 }}>{heroName(p.hero, t)}</b>{health}</div>}
      </> : <>
        <div className="flex items-center gap-1 px-0.5 shrink-0" style={{ height: 28 }}>{person}<span className="ml-auto" />{merit}{hero && <b className="whitespace-nowrap" style={{ fontSize: tight ? 14 : 16, color: '#ffd36a' }}>{heroName(p.hero, t)}</b>}</div>
        <div className="flex gap-1.5 shrink-0">
          <div className="flex flex-col items-center gap-0.5 shrink-0" style={{ width: tight ? 80 : 94 }}>{portrait}<div className="flex items-center gap-1">{health}</div></div>
          <div className="flex-1 min-w-0 flex flex-col justify-between gap-1">{gear}<div className="flex justify-center gap-2">{role}{hand}</div></div>
        </div>
        {judge}
      </>}
      {skills}
      {p.dead && <span className="absolute cute rounded-lg px-3 py-1 text-3xl" style={{ top: '38%', left: '50%', transform: 'translate(-50%, -50%) rotate(-12deg)', background: '#7a1f1f', border: '3px solid #fff' }}>{t('阵亡', 'Out')}</span>}
    </div>
  )
}
const SHORT = { breaker: 'Breaker', shield: 'Shield', spear: 'Spear', longbow: 'Bow', repeater: 'Crossbow', armor: 'Armour', steed: 'Horse', wagon: 'Chariot' } // two English names must fit one row
const STEPS = [['judge', '判定', 'Judge'], ['play', '出牌', 'Play'], ['discard', '弃牌', 'Discard']]

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), n = u.order.length
  useCalls(u, name)
  const ask = u.phase === 'respond' && u.ask
  const notes = [...u.events].reverse().filter((e) => e.k !== 'turn')
  // five or more players need the whole screen: the log gives up its column and the last two lines sit in the bar below
  const tall = n <= 4, tight = n > 8, cols = tall ? 4 : n <= 6 ? 3 : tight ? 5 : 4, span = tall ? 898 : 1240, width = Math.floor((span - (cols - 1) * 8) / cols)
  // two rows of the tight mat are taller, so the bar under them is shorter and keeps one line less of history
  const barTop = tight ? 622 : 602, barHeight = tight ? 94 : 114, rows = tight ? 3 : 4
  const most = Math.max(0, ...u.order.map((p) => u.players[p].merit))
  const ranked = [...u.order].sort((a, b) => u.players[b].merit - u.players[a].merit)
  const entry = (e, i) => <div key={e.seq} className={`${i === 0 ? 'font-black' : 'opacity-80'} ${tall ? '' : 'truncate'}`}>{t(...line(e, name))}{e.gain && <b className="ml-1 whitespace-nowrap rounded px-1" style={{ background: '#ffe29a', color: INK }}>+{e.gain.n}{t(' 战功', ' merit')}</b>}</div>
  const box = { background: '#24365a', color: '#fff', border: '3px solid #f4c95d', textShadow: 'none' }
  const status = u.phase === 'over' ? <div className={`cute text-amber-300 ${tall ? 'text-3xl' : 'text-xl'}`}>🏆 {t(ROLES[u.winner].zh, ROLES[u.winner].en)}{t('获胜！', ' wins!')} {u.winners.map((p) => <span key={p} className="mx-1"><Who p={by[p]} /></span>)}</div>
    : <>
      <div className={`cute leading-tight ${tall ? 'text-2xl' : 'text-lg'}`}>{u.phase === 'pick'
        ? <>{u.picking.map((p) => <span key={p} className="mx-1"><Who p={by[p]} /></span>)} {t(`正在 ${E.CHOICES} 选 1`, 'choosing a hero')}</>
        : ask
          ? (ask.need === 'elixir' ? <><Who p={by[ask.from]} /> {t('倒下了！', 'is falling! ')}<Who p={by[ask.who]} /> {t('要救吗？', ', save them?')}</>
            // who is being asked stays secret, or the TV would give away who holds a Counterplot
            : ask.need === 'negate' ? <>{t(`「${trick(ask.key)[0]}」要落在`, `${trick(ask.key)[1]} is about to hit `)} <Who p={by[ask.on]} />{t('，有人考虑破计…', '; a Counterplot may follow…')}</>
              : ask.need === 'harvest' ? <><Who p={by[ask.who]} /> {t('在丰收里挑牌', 'is taking from the harvest')}</>
                : <><Who p={by[ask.who]} /> {t(`要出「${CARDS[ask.need].zh}」应对${VIA[ask.via][0]}`, `must answer the ${VIA[ask.via][1]} with a ${CARDS[ask.need].en}`)}</>)
          : <>{t('轮到', 'Turn:')} <Who p={by[u.turn]} /></>}
        <span className="text-amber-300 ml-3">{u.deadline ? `⏱ ${secs(u.deadline)}` : ''}</span></div>
      <div className="flex items-center justify-center gap-3 text-sm leading-tight max-w-full mt-1">
        {u.phase !== 'pick' && <span className="flex gap-1 shrink-0">{STEPS.map(([k, zh, en]) => <span key={k} className="rounded-full px-2 font-black" style={u.step === k ? { background: '#f4c95d', color: INK } : { opacity: 0.5 }}>{t(zh, en)}</span>)}</span>}
        <span className="opacity-60 shrink-0">{t(`牌堆 ${u.deck}`, `${u.deck} cards left`)}</span>
      </div>
      {u.table.length > 0 && <div className="flex gap-1 items-center justify-center text-sm mt-1 flex-wrap">{u.table.map((c) => <span key={c.id} className={`flex items-center gap-0.5 rounded px-1 font-black ${tight ? 'text-xs' : ''}`} style={{ background: TINT[CARDS[c.k].type], color: INK }}><Pic f={c.k} size={tight ? 16 : 20} round={3} />{t(CARDS[c.k].zh, CARDS[c.k].en)}</span>)}</div>}
    </>
  return <>
    <div className="absolute grid gap-2" style={{ left: 20, top: 60, width: span, gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {u.order.map((pid) => <Mat key={pid} p={u.players[pid]} who={by[pid]} t={t} tall={tall} tight={tight} width={width} top={most > 0 && u.players[pid].merit === most} turn={u.phase === 'pick' ? u.picking.includes(pid) : u.turn === pid && u.phase !== 'over'} hot={ask && (ask.need === 'negate' ? ask.on : ask.who) === pid} won={u.winners.includes(pid)} />)}
    </div>

    {/* five or more: the turn on the left, the history beside it, merit sits on each mat */}
    <div className="absolute rounded-2xl flex flex-col items-center justify-center text-center px-3 overflow-hidden" style={{ ...box, left: 20, width: tall ? 898 : 460, top: tall ? 588 : barTop, height: tall ? 118 : barHeight }}>{status}</div>
    {!tall && <div className="absolute rounded-2xl px-3 py-1 overflow-hidden" style={{ left: 488, width: 772, top: barTop, height: barHeight, background: '#faf6ec', color: INK, border: '3px solid #24292e', textShadow: 'none' }}>
      <div className="cute text-base leading-tight">📜 {t('战况', 'Log')}</div>
      <div className="grid grid-cols-2 gap-x-4 text-sm leading-5" style={{ gridAutoFlow: 'column', gridTemplateRows: `repeat(${rows}, 20px)` }}>{notes.slice(0, rows * 2).map(entry)}</div>
    </div>}

    {tall && <TVPanel tall>
      <div className="cute text-2xl mb-1">🏅 {t('战功榜', 'Merit')}</div>
      {ranked.map((pid, i) => <div key={pid} className="flex items-center gap-2 text-lg"><b className="w-5">{i + 1}</b><Avatar a={by[pid]?.avatar} size={28} /><b className="flex-1 truncate">{by[pid]?.name}</b><b>{u.players[pid].merit}</b></div>)}
      <div className="cute text-2xl mt-2 mb-1">📜 {t('战况', 'Log')}</div>
      <div className="text-base flex flex-col gap-1.5">{notes.slice(0, 14).map(entry)}</div>
    </TVPanel>}
  </>
}
