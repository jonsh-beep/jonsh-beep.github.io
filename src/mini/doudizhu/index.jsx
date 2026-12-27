import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, Who, R, TVPanel } from '../ui'
import { ART, Sprite, GameIcon } from '../../components/art/Art'
import { say } from '../../utils/voiceModerator'
import * as E from './engine'
import { rankOf, suitOf, rankText, isRed, SUITS, SMALL, options, playable, hasTwins } from './cards'
import { useT } from '../../i18n'

export const id = 'doudizhu', icon = '👑', zh = '斗地主', en = 'Dou Dizhu', min = 3, max = 8
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

export function Settings({ settings, set }) {
  const { t } = useT()
  const s = { ...E.defaults, ...settings }
  const Btn = ({ on, onClick, children }) => <button onClick={onClick} className={`flex-1 rounded-xl py-2 px-1 font-black text-sm ${on ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{children}</button>
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">牌 / Decks</div>
      <div className="flex gap-2"><Btn on={s.decks === 1} onClick={() => set({ decks: 1 })}>{t('1 副 (3–4人)', '1 deck (3–4)')}</Btn><Btn on={s.decks === 2} onClick={() => set({ decks: 2 })}>{t('2 副 (4–8人)', '2 decks (4–8)')}</Btn></div>
      <div className="text-xs opacity-70">3 人固定 1 副，5 人以上自动用 2 副 / 3 players use 1 deck, 5+ use 2</div>
      {s.decks === 2 && <><div className="font-bold">同花色同点不能组合 / No identical cards together</div>
        <div className="flex gap-2"><Btn on={s.twin} onClick={() => set({ twin: true })}>开 On</Btn><Btn on={!s.twin} onClick={() => set({ twin: false })}>关 Off</Btn></div></>}
      <div className="font-bold">队友（4人以上）/ Partners (4+)</div>
      <div className="flex gap-2"><Btn on={s.team === 'call'} onClick={() => set({ team: 'call' })}>叫3（暗队友）<br />Secret</Btn><Btn on={s.team === 'pick'} onClick={() => set({ team: 'pick' })}>直接点名<br />Open pick</Btn></div>
      <div className="font-bold">局数 / Hands</div>
      <div className="flex gap-2">{[3, 5, 10].map((n) => <Btn key={n} on={s.rounds === n} onClick={() => set({ rounds: n })}>{n}</Btn>)}</div>
      <div className="font-bold">加倍 / Doubling</div>
      <div className="flex gap-2"><Btn on={s.double} onClick={() => set({ double: true })}>开 On</Btn><Btn on={!s.double} onClick={() => set({ double: false })}>关 Off</Btn></div>
    </div>
  )
}

export function Rules({ big }) {
  return (
    <div className={`flex flex-col ${big ? 'text-xl gap-3' : 'text-base gap-3'}`}>
      <R k="目标 Goal">地主对抗农民，任意一方有人先出完牌即获胜。 / Landlord side against farmers; the first player out wins for their side.</R>
      <R k="叫分 Bid">轮流叫 1–3 分，最高者当地主并拿底牌。 / Take turns bidding 1–3; the highest is landlord and takes the spare cards.</R>
      <R k="牌型 Plays">单、对、三张（可带一或一对）、顺子、连对、飞机、四带二。王炸＞炸弹＞其他。大小：大王 小王 2 A K … 3。 / Singles, pairs, triples (+1 or a pair), straights, pair runs, planes, four+2. Rocket beats bomb beats all.</R>
      <R k="四人 Teams">一副牌 4 人：地主叫一个花色的 3，持有者是暗队友（2打2）；叫自己手里的 3 就是 1打3。 / With 4, the landlord names a suit of 3: its holder is a secret partner (2v2); name your own for 1v3.</R>
      <R k="两副 Two decks">5–8 人用两副牌，底牌归地主后再选队友。开启限制时，同花色同点的两张不能放在同一手。 / 5–8 players use two decks; identical cards can't be combined when that rule is on.</R>
      <R k="倍数 Multipliers">每个炸弹、王炸 ×2，春天 / 反春 ×2，农民可加倍，地主可再加倍。 / Each bomb or rocket ×2, spring ×2, plus optional doubling.</R>
    </div>
  )
}

export function Card({ c, w = 40, sel, dim }) {
  const { lang } = useT()
  const r = rankOf(c), joker = r >= SMALL
  return (
    <span className="no-outline inline-flex flex-col items-start justify-start font-black select-none" style={{ width: w, height: w * 1.4, boxSizing: 'border-box', paddingLeft: w * 0.06, borderRadius: w * 0.14, background: '#fffdf6', border: `2px solid ${sel ? '#f59e0b' : '#24292e'}`, boxShadow: sel ? '0 0 0 2px #f59e0b' : '0 2px 3px rgba(0,0,0,.3)', color: isRed(c) ? '#c4303c' : '#24292e', lineHeight: 1, paddingTop: w * 0.08, opacity: dim ? 0.55 : 1, textShadow: 'none' }}>
      {joker ? <span style={{ fontSize: w * (lang === 'en' ? 0.24 : 0.34), lineHeight: 1.05, writingMode: 'vertical-rl' }}>{lang === 'en' ? 'JOKER' : rankText(r)}</span> : <><span style={{ fontSize: w * (r === 10 ? 0.42 : 0.52), letterSpacing: r === 10 ? '-0.08em' : 0 }}>{rankText(r)}</span><span style={{ fontSize: w * 0.46 }}>{SUITS[suitOf(c)]}</span></>}
    </span>
  )
}
// overlapped row of small cards
const Row = ({ cards, w, overlap = 0.45 }) => <span className="inline-flex justify-center flex-wrap" style={{ paddingLeft: w * overlap }}>{cards.map((c) => <span key={c} style={{ marginLeft: -w * overlap }}><Card c={c} w={w} /></span>)}</span>

const ROLE = { landlord: ['地主', 'Landlord'], partner: ['地主队友', 'Partner'], farmer: ['农民', 'Farmer'] }
const roleOf = (u, p) => (!u.landlord ? null : p === u.landlord ? 'landlord' : u.partners.includes(p) ? 'partner' : null)
const threeName = (s) => `${SUITS[s]}3`
const HAT = { landlord: 'dz-landlord', partner: 'dz-partner', farmer: 'dz-farmer' }
const BOOM = { bomb: 'dz-bomb', rocket: 'dz-rocket', plane: 'dz-plane', plane1: 'dz-plane', plane2: 'dz-plane' }

function Result({ u, by, t }) {
  const r = u.result
  return <>
    <div className="cute text-3xl">{r.lordWins ? t('地主方胜！', 'Landlord side wins!') : t('农民胜！', 'Farmers win!')}{r.spring && ` 🌸${t(r.lordWins ? '春天' : '反春', 'Spring')}`}</div>
    <div className="text-lg"><Who p={by[r.winner]} /> {t('先出完', 'went out first')} · {t('底分', 'bid')} {r.base} · {t('炸弹', 'bombs')} {r.bombs} · {t('倍数后', 'stake')} {r.stake}</div>
  </>
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [sel, setSel] = useState([])
  const [pick, setPick] = useState([])
  const [hintAt, setHintAt] = useState(0)
  const key = m ? `${u.round}-${u.phase}-${m.hand.length}-${u.table?.cards.join() || ''}` : ''
  const [k0, setK0] = useState(key)
  if (k0 !== key) { setK0(key); setPick([]); setHintAt(0); setSel((s) => s.filter((c) => m?.hand.includes(c))) }
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), me_ = me.pid
  const cur = u.table?.combo || null
  const twins = u.rules.twin && hasTwins(sel)
  const combo = sel.length && !twins ? playable(sel, cur, u.rules) : null
  const toggle = (c) => setSel((s) => (s.includes(c) ? s.filter((x) => x !== c) : [...s, c]))
  const hint = () => { const list = options(m.hand, cur, u.rules); if (!list.length) return setSel([]); setSel(list[hintAt % list.length]); setHintAt(hintAt + 1) }
  const w = m.hand.length > 24 ? 40 : 52
  const need = u.phase === 'call' && m.role === 'landlord' ? (u.team === 'call' ? u.calls : u.teamSize) : 0
  const flip = (x) => setPick((p) => (p.includes(x) ? p.filter((y) => y !== x) : [...p, x].slice(-need)))
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="flex justify-between items-center font-black text-sm">
        <span>{m.role ? `${m.role === 'landlord' ? '👑' : m.role === 'partner' ? '🤝' : '🌾'} ${t(...ROLE[m.role])}` : t('叫地主', 'Bidding')}</span>
        <span className="opacity-80">{t(`第 ${u.round}/${u.rounds} 局`, `Hand ${u.round}/${u.rounds}`)}</span>
        <span className="text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span><span>🪙 {u.scores[me_]}</span>
      </div>
      {u.called.length > 0 && <div className="text-center text-sm">{t('地主叫的是', 'Called')} <b>{u.called.map(threeName).join(' ')}</b></div>}
      {u.turn && (u.phase === 'play' || u.phase === 'bid') && (m.mine ? <div className="cute text-xl text-center text-amber-300 pop">{t('轮到你了！', 'Your turn!')}</div> : <div className="text-center opacity-80">{t('等待', 'Waiting for')} <Who p={by[u.turn]} />…</div>)}

      {u.table && u.phase === 'play' && <div className="rounded-2xl bg-white/10 p-2 text-center"><div className="text-xs mb-1"><Who p={by[u.table.by]} /> {t('出的', 'played')}</div><Row cards={u.table.cards} w={30} /></div>}

      {u.phase === 'bid' && m.mine && <div className="grid grid-cols-4 gap-2">
        <button onClick={() => send({ a: 'bid', v: 0 })} className="btn bg-white/20 !py-3">{t('不叫', 'Pass')}</button>
        {[1, 2, 3].map((v) => <button key={v} disabled={v <= u.bid.best} onClick={() => send({ a: 'bid', v })} className="btn bg-rose-500 !py-3">{v} {t('分', 'pt')}</button>)}
      </div>}

      {need > 0 && <div className="rounded-2xl bg-amber-400/20 border-2 border-amber-300 p-3 flex flex-col gap-2">
        {u.team === 'call' ? <>
          <div className="text-center font-black">{t(`叫 ${need} 个花色的 3 当队友（叫自己有的＝少一个帮手）`, `Name ${need} suit(s) of 3 as partner`)}</div>
          <div className="grid grid-cols-4 gap-2">{[0, 1, 2, 3].map((s) => { const mine = m.hand.some((c) => rankOf(c) === 3 && suitOf(c) === s); return <button key={s} onClick={() => flip(s)} className={`rounded-xl py-3 font-black text-xl ${pick.includes(s) ? 'bg-amber-400 text-[#35165f]' : 'bg-white/20'}`}>{threeName(s)}{mine && <div className="text-xs">{t('我有', 'mine')}</div>}</button> })}</div>
        </> : <>
          <div className="text-center font-black">{t(`点 ${need} 位队友`, `Pick ${need} partner(s)`)}</div>
          <div className="grid grid-cols-3 gap-2">{u.order.filter((p) => p !== me_).map((p) => <button key={p} onClick={() => flip(p)} className={`rounded-xl py-2 font-black text-sm ${pick.includes(p) ? 'bg-amber-400 text-[#35165f]' : 'bg-white/20'}`}><Avatar a={by[p]?.avatar} size={36} /><div className="truncate">{by[p]?.name}</div></button>)}</div>
        </>}
        <button disabled={pick.length !== need} onClick={() => send(u.team === 'call' ? { a: 'call', suits: pick } : { a: 'team', ids: pick })} className="btn bg-emerald-500 !py-2">{t('确定', 'Confirm')}</button>
      </div>}
      {u.phase === 'call' && m.role !== 'landlord' && <div className="text-center opacity-80">{t('地主正在选队友…', 'Landlord is choosing partners…')}</div>}

      {u.phase === 'double' && (m.askDouble ? <div className="rounded-2xl bg-rose-500/20 border-2 border-rose-400 p-3 flex flex-col gap-2">
        <div className="text-center font-black">{m.role === 'landlord' ? t('有人加倍了，你要再加倍吗？', 'Someone doubled – redouble?') : m.role === 'partner' ? t('你是地主队友！（暗中帮忙）', 'You are the secret partner!') : t('要加倍吗？', 'Double your stake?')}</div>
        <div className="grid grid-cols-2 gap-2">
          {m.role !== 'partner' && <button onClick={() => send({ a: 'double', v: true })} className="btn bg-rose-500 !py-3">{m.role === 'landlord' ? t('再加倍', 'Redouble') : t('加倍', 'Double')}</button>}
          <button onClick={() => send({ a: 'double', v: false })} className={`btn bg-white/20 !py-3 ${m.role === 'partner' ? 'col-span-2' : ''}`}>{t('不加倍', 'No')}</button>
        </div>
      </div> : <div className="text-center opacity-80">{t('等待加倍…', 'Waiting for doubles…')}</div>)}

      {(u.phase === 'handover' || u.phase === 'over') && u.result && <div className="rounded-2xl bg-amber-400/20 border-4 border-amber-400 p-3 text-center pop">
        <Result u={u} by={by} t={t} />
        <div className="cute text-2xl mt-1">{t('你', 'You')} {u.result.delta[me_] > 0 ? '+' : ''}{u.result.delta[me_]}</div>
        {u.phase === 'handover' && me_ === pub.hostId && <button onClick={() => send({ a: 'next' })} className="btn bg-emerald-500 !py-2 mt-2 w-full">{t('下一局', 'Next hand')}</button>}
      </div>}

      <div className="flex-1 flex flex-col items-center justify-center gap-1 min-h-0">
        {m.role && (u.phase === 'play' || u.phase === 'double') && <><Sprite name={HAT[m.role]} size={120} style={{ maxHeight: '100%' }} /><div className="cute text-xl opacity-90">{t(...ROLE[m.role])}</div></>}
      </div>
      {u.phase === 'play' && m.mine && <div className="flex gap-2">
        {m.canPass && <button onClick={() => { setSel([]); send({ a: 'pass' }) }} className="btn bg-white/20 !py-3">{t('不出', 'Pass')}</button>}
        <button onClick={hint} className="btn bg-violet-500 !py-3">💡{t('提示', 'Hint')}</button>
        <button disabled={!combo} onClick={() => send({ a: 'play', cards: sel })} className="btn bg-sky-500 flex-1 !py-3">{!sel.length ? t('选牌', 'Pick cards') : twins ? t('同花色不能组合', 'Identical cards') : combo ? t('出牌', 'Play') : cur ? t('压不过', "Can't beat") : t('牌型不对', 'Not valid')}</button>
      </div>}
      <div className="flex flex-wrap justify-center" style={{ paddingLeft: w * 0.25, rowGap: 8 }}>
        {m.hand.map((c) => <button key={c} onClick={() => toggle(c)} style={{ marginLeft: -w * 0.25, transform: sel.includes(c) ? 'translateY(-7px)' : 'none' }}><Card c={c} w={w} sel={sel.includes(c)} /></button>)}
      </div>
      <div className="text-center text-xs opacity-60">{t(`手牌 ${m.hand.length} 张`, `${m.hand.length} cards`)}{sel.length > 0 && <button onClick={() => setSel([])} className="ml-3 underline">{t('取消选择', 'Clear')}</button>}</div>
    </div>
  )
}

// ---- TV ----
const PLAY_NAME = { straight: ['顺子', 'Straight'], pairs: ['连对', 'Pair run'], plane: ['飞机', 'Plane'], plane1: ['飞机带翅膀', 'Plane with wings'], plane2: ['飞机带翅膀', 'Plane with wings'], bomb: ['炸弹！', 'Bomb!'], rocket: ['王炸！', 'Rocket!'], four2: ['四带二', 'Four with two'], four2pairs: ['四带两对', 'Four with two pairs'], triple: ['三张', 'Triple'], triple1: ['三带一', 'Triple + 1'], triple2: ['三带一对', 'Triple + pair'] }

function useCalls(u, name) {
  const last = useRef(u.events.at(-1)?.seq || 0)
  useEffect(() => {
    for (const e of u.events) {
      if (e.seq <= last.current) continue
      last.current = e.seq
      const who = e.pid ? name(e.pid) : ''
      if (e.k === 'bid') say(e.v ? `${who}，${e.v}分` : `${who}，不叫`, e.v ? `${who} bids ${e.v}` : `${who} passes`)
      else if (e.k === 'landlord') say(`${who}当地主`, `${who} is the landlord`, { priority: 1 })
      else if (e.k === 'call') say(`地主叫 ${e.suits.map((s) => ['黑桃', '红桃', '梅花', '方块'][s] + '三').join('和')}`, 'The landlord has called a partner')
      else if (e.k === 'double') say(`${who}，加倍`, `${who} doubles`)
      else if (e.k === 'partner') say(`${who}是地主队友！`, `${who} is the partner!`, { priority: 1 })
      else if (e.k === 'pass') say('不要', 'Pass')
      else if (e.k === 'play') {
        if (PLAY_NAME[e.type]) say(PLAY_NAME[e.type][0], PLAY_NAME[e.type][1], { priority: e.type === 'bomb' || e.type === 'rocket' ? 2 : 0 })
        else if (e.type === 'single' || e.type === 'pair') { const r = e.rank >= SMALL ? rankText(e.rank) : e.rank === 14 ? '尖' : rankText(e.rank); say(e.type === 'pair' ? `对${r}` : `${r}`, `${e.type === 'pair' ? 'Pair of ' : ''}${e.rank >= SMALL ? (e.rank === SMALL ? 'small jokers' : 'big jokers') : rankText(e.rank)}`) }
        if (e.left === 1 || e.left === 2) say(`${who}只剩${e.left}张了`, `${who} has ${e.left} left`, { priority: 1 })
      } else if (e.k === 'lordwin') say('地主方胜利！', 'The landlord side wins!', { priority: 2 })
      else if (e.k === 'farmwin') say('农民胜利！', 'The farmers win!', { priority: 2 })
    }
  }, [u.events, name])
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), r = u.result, n = u.order.length
  useCalls(u, name)
  const done = u.phase === 'handover' || u.phase === 'over'
  const bw = n > 5 ? 200 : 240
  const spot = (i) => { const a = Math.PI / 2 + (i * 2 * Math.PI) / n; return { left: 470 + 340 * Math.cos(a) - bw / 2, top: 385 + 248 * Math.sin(a) - 66, width: bw } }
  return (
    <>
      <div className="absolute inset-0 overflow-hidden">
        <img src={ART('doudizhu-bg.jpg')} alt="" className="absolute" style={{ left: -40, top: -22, width: 1360, height: 765, maxWidth: 'none', filter: 'blur(18px) brightness(.85)' }} />
        {/* the painted table sits left of the scoreboard */}
        <img src={ART('doudizhu-bg.jpg')} alt="" className="absolute" style={{ left: -170, top: 0, width: 1280, height: 720, maxWidth: 'none', maskImage: 'linear-gradient(90deg, #000 86%, transparent)' }} />
      </div>
      {u.order.map((p, i) => {
        const role = roleOf(u, p), turn = u.turn === p, last = u.last[p]
        return (
          <div key={p} className="absolute flex flex-col items-center gap-1" style={spot(i)}>
            <div className="tvpanel px-2 py-1 flex items-center gap-2 w-full" style={{ boxShadow: turn ? '0 0 0 5px #ffd23f, 0 0 24px #ffd23f' : undefined }}>
              <span className="relative inline-flex"><Avatar a={by[p]?.avatar} size={40} />{role && <Sprite name={HAT[role]} size={34} className="absolute pop" style={{ left: 3, top: -20 }} />}</span>
              <div className="min-w-0 flex-1 leading-tight"><div className="font-black text-lg truncate">{by[p]?.name}</div><div className="font-bold text-sm">{role ? t(...ROLE[role]) : u.landlord ? (done ? t('农民', 'Farmer') : ' ') : u.bid.said[p] !== undefined ? (u.bid.said[p] ? `${u.bid.said[p]}${t('分', ' pt')}` : t('不叫', 'pass')) : ' '}{u.doubles[p] && ' ×2'}{p === u.landlord && u.redouble && ' ×2'}</div></div>
              <div className="text-center"><div className="cute text-2xl leading-none">{u.counts[p]}</div><div className="text-xs">{t('张', 'cards')}</div></div>
            </div>
            <div style={{ minHeight: 48 }}>
              {u.phase === 'play' && last?.pass && <div className="cute text-2xl text-amber-300">{t('不要', 'Pass')}</div>}
              {u.phase === 'play' && last?.cards && <Row cards={last.cards} w={last.cards.length > 8 ? 24 : 30} overlap={last.cards.length > 8 ? 0.55 : 0.4} />}
              {done && r && <div className="cute text-2xl">{r.delta[p] > 0 ? '+' : ''}{r.delta[p]}{u.counts[p] > 0 && <span className="text-base"> ({t(`剩${u.counts[p]}`, `${u.counts[p]} left`)})</span>}</div>}
            </div>
          </div>
        )
      })}

      <div className="absolute flex flex-col items-center justify-center text-center gap-1" style={{ left: 280, top: 262, width: 380, height: 246 }}>
        <div className="text-xl font-black">{t(`第 ${u.round}/${u.rounds} 局`, `Hand ${u.round}/${u.rounds}`)} · {u.bid.best || 0}{t('分', ' pt')} {u.bombs > 0 && `· 💣×${u.bombs}`}</div>
        {!u.bottom && u.phase === 'bid' && <div className="flex gap-1">{[0, 1, 2].map((i) => <Sprite key={i} name="dz-back" w={44} h={62} />)}</div>}
        {u.table && u.phase === 'play' && BOOM[u.table.combo.type] && <Sprite key={u.table.cards.join()} name={BOOM[u.table.combo.type]} size={150} className="pop" style={{ marginBottom: -40 }} />}
        {done && r?.spring && <Sprite name="dz-blossom" size={130} className="pop" style={{ marginBottom: -24 }} />}
        {u.bottom && <div className="flex items-center gap-2"><span className="text-base">{t('底牌', 'Bottom')}</span><Row cards={u.bottom} w={26} overlap={0.35} /></div>}
        {u.called.length > 0 && <div className="cute text-2xl text-amber-300">{t('叫', 'Called')} {u.called.map(threeName).join(' ')}</div>}
        {u.phase === 'bid' && <div className="cute text-4xl">{t('叫地主', 'Bidding')}</div>}
        {u.phase === 'call' && <div className="cute text-3xl">{t('地主选队友…', 'Choosing partners…')}</div>}
        {u.phase === 'double' && <div className="cute text-3xl">{t('加倍吗？', 'Double?')}</div>}
        {u.table && u.phase === 'play' && <div key={u.table.cards.join()} className="pop flex flex-col items-center">
          <Row cards={u.table.cards} w={u.table.cards.length > 10 ? 34 : 50} overlap={u.table.cards.length > 10 ? 0.5 : 0.3} />
          <div className="text-xl font-black">{name(u.table.by)}{PLAY_NAME[u.table.combo.type] && ` · ${t(...PLAY_NAME[u.table.combo.type])}`}</div>
        </div>}
        {u.turn && (u.phase === 'play' || u.phase === 'bid') && <div className="cute text-2xl">{t('轮到', 'Turn:')} {name(u.turn)} ⏱ {secs(u.deadline)}</div>}
        {done && r && <div className="tvpanel px-4 py-2 pop">{u.phase === 'over' && <div className="cute text-3xl" style={{ color: '#a8540a' }}>🏆 {name([...u.order].sort((a, b) => u.scores[b] - u.scores[a])[0])}</div>}<Result u={u} by={by} t={t} /></div>}
      </div>

      <TVPanel>
        <div className="cute text-2xl"><GameIcon id="doudizhu" icon="👑" /> {t('斗地主', 'Dou Dizhu')}</div>
        <div className="text-base mb-2">{t(`${u.rules.decks} 副牌`, `${u.rules.decks} deck(s)`)}{u.rules.twin ? ` · ${t('同花色不能组合', 'no identical cards')}` : ''}</div>
        {[...u.order].sort((a, b) => u.scores[b] - u.scores[a]).map((p) => <div key={p} className="flex items-center gap-2 text-xl mb-1"><Avatar a={by[p]?.avatar} size={34} /><b className="flex-1 truncate">{by[p]?.name}</b><b>{u.scores[p]}</b></div>)}
      </TVPanel>
    </>
  )
}
