import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, Who, R, RulesBox, TVPanel, PlayerGrid } from '../ui'
import { Sprite, GameIcon } from '../../components/art/Art'
import { say } from '../../utils/voiceModerator'
import * as E from './engine'

export const id = 'kitten', icon = '🙀', zh = '炸毛小黑', en = 'Frazzled Cat', min = 2, max = 5
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

const INK = '#24292e'
const CARD = {
  boom: { zh: '炸毛猫', en: 'Frazzled Cat', bg: '#ffb4a2' },
  nip: { zh: '猫薄荷', en: 'Catnip', bg: '#bfe8a8', tip: ['摸到炸毛猫时自动使用', 'used automatically on a frazzled cat'] },
  skip: { zh: '开溜', en: 'Slip Away', bg: '#a9dcef', tip: ['不抽牌，结束一个回合', 'end a turn without drawing'] },
  attack: { zh: '挠一爪', en: 'Scratch', bg: '#f9c27b', tip: ['不抽牌，下家连走两回合', 'next player takes two turns'] },
  peek: { zh: '偷看', en: 'Peek', bg: '#d8c6f5', tip: ['偷看牌堆顶 3 张', 'see the top 3 cards'] },
  shuffle: { zh: '打乱', en: 'Shuffle', bg: '#ffe38f', tip: ['洗牌', 'shuffle the deck'] },
  favor: { zh: '讨要', en: 'Favour', bg: '#ffc7d9', tip: ['让一位玩家给你一张牌', 'someone gives you a card'] },
  nope: { zh: '喵不行', en: 'No Way', bg: '#c9cfd6', tip: ['否决别人的行动牌', 'cancel an action card'] },
  fish: { zh: '小鱼干', en: 'Dried Fish', bg: '#fdf0d0', tip: ['凑一对偷牌', 'pair up to steal'] },
  yarn: { zh: '毛线球', en: 'Yarn', bg: '#fdf0d0', tip: ['凑一对偷牌', 'pair up to steal'] },
  bell: { zh: '铃铛', en: 'Bell', bg: '#fdf0d0', tip: ['凑一对偷牌', 'pair up to steal'] },
  lantern: { zh: '小灯笼', en: 'Lantern', bg: '#fdf0d0', tip: ['凑一对偷牌', 'pair up to steal'] },
  mooncake: { zh: '月饼', en: 'Mooncake', bg: '#fdf0d0', tip: ['凑一对偷牌', 'pair up to steal'] },
}
const ORDER = ['nip', 'nope', 'skip', 'attack', 'peek', 'shuffle', 'favor', ...E.SNACKS]

// ---- card pictures (cut from the painted sheet, public/assets/sprites/kt-*) ----
const PIC = { boom: 'puff', nip: 'catnip', skip: 'sneak', attack: 'swipe', peek: 'peek', shuffle: 'shuffle', favor: 'beg', nope: 'nope', fish: 'fish', yarn: 'yarn', bell: 'bell', lantern: 'lantern', mooncake: 'mooncake' }

// the black cat spirit with every hair standing on end, in a burst
export function FrazzledCat({ size = 80 }) {
  return (
    <span className="relative inline-block" style={{ width: size, height: size }}>
      <Sprite name="kt-boom" size={size} style={{ position: 'absolute', left: 0, top: 0 }} />
      <Sprite name="kt-puff" size={size * 0.82} style={{ position: 'absolute', left: size * 0.09, top: size * 0.09 }} />
    </span>
  )
}

const Art = ({ k, size }) => <Sprite name={`kt-${PIC[k]}`} size={size} />

export function CardFace({ k, t, w = 72, count = 1, dim }) {
  const c = CARD[k]
  return (
    <span className="no-outline relative inline-flex flex-col items-center justify-center gap-1 font-black select-none" style={{ width: w, height: w * 1.36, flexShrink: 0, boxSizing: 'border-box', borderRadius: w * 0.14, background: c.bg, border: `3px solid ${INK}`, boxShadow: '0 3px 5px rgba(0,0,0,.35)', color: INK, textShadow: 'none', opacity: dim ? 0.5 : 1 }}>
      <Art k={k} size={w * 0.82} />
      <span className="text-center" style={{ fontSize: Math.max(10, w * 0.16), lineHeight: 1.05, padding: '0 2px' }}>{t(c.zh, c.en)}</span>
      {count > 1 && <span className="absolute rounded-full" style={{ right: -6, top: -6, background: INK, color: '#fff', fontSize: 13, lineHeight: '20px', minWidth: 24, padding: '0 3px' }}>×{count}</span>}
    </span>
  )
}

function CardBack({ w = 90, style }) {
  return <Sprite name="kt-back" w={w} h={w * 1.36} style={style} />
}

export function Settings({ settings, set }) {
  const s = { ...E.defaults, ...settings }
  const Btn = ({ on, onClick, children }) => <button onClick={onClick} className={`flex-1 rounded-xl py-2 px-1 font-black text-sm ${on ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{children}</button>
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">起手牌（另加 1 张猫薄荷）/ Starting cards (+1 catnip)</div>
      <div className="flex gap-2">{[4, 6].map((n) => <Btn key={n} on={s.hand === n} onClick={() => set({ hand: n })}>{n}</Btn>)}</div>
      <div className="font-bold">否决时间 / Cancel window</div>
      <div className="flex gap-2">{[3, 5, 8].map((n) => <Btn key={n} on={s.wait === n} onClick={() => set({ wait: n })}>{n}s</Btn>)}</div>
    </div>
  )
}

export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="目标 Goal">最后一个没有出局的人获胜。 / Be the last player standing.</R>
    <R k="回合 Turn">想出几张行动牌都行，最后抽 1 张结束回合（「开溜」「挠一爪」不用抽就结束）。 / Play any number of action cards, then draw one to end your turn (Slip Away and Scratch end it without drawing).</R>
    <R k="炸毛 Boom">抽到炸毛猫就出局；有猫薄荷则自动安抚，再把它偷偷塞回牌堆任意位置。 / Draw a frazzled cat and you are out, unless catnip saves you; then you secretly hide the cat back in the deck.</R>
    <R k="行动 Cards">开溜、挠一爪（下家走两回合）、偷看顶 3 张、打乱、讨要（对方挑一张给你）。 / Slip Away, Scratch (next player takes two turns), Peek at 3, Shuffle, Favour (they choose a card for you).</R>
    <R k="对子 Pair">两张一样的牌，随机偷别人一张。 / Two matching cards steal a random card.</R>
    <R k="否决 Cancel">别人出牌后有几秒，可用「喵不行」取消；也能再否决回来。 / A few seconds after a card is played, “No Way” cancels it, and can itself be cancelled.</R>
  </RulesBox>
}

const Label = ({ k, t }) => <b>{t(CARD[k].zh, CARD[k].en)}</b>

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [pick, setPick] = useState(null)
  const [pos, setPos] = useState(0)
  const key = u ? `${u.seq}-${u.phase}` : ''
  const [k0, setK0] = useState(key)
  if (k0 !== key) { setK0(key); setPick(null); setPos(0) }
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), mePid = me.pid, p = u.pending
  const who = (pid) => <Who p={by[pid]} />
  const counts = m.hand.reduce((o, k) => ({ ...o, [k]: (o[k] || 0) + 1 }), {})
  const kinds = ORDER.filter((k) => counts[k])
  const giving = u.phase === 'favor' && u.favor.from === mePid
  const placing = u.phase === 'place' && u.placing === mePid
  const spot = Math.min(pos, u.deckCount)
  const targets = u.order.filter((x) => x !== mePid && u.alive.includes(x))
  const noCards = targets.filter((x) => !u.counts[x])
  const canSteal = targets.length > noCards.length
  const tap = (k) => {
    if (giving) return send({ a: 'give', k })
    if (k === 'nope' && m.canNope) return send({ a: 'nope', n: p.nopes })
    if (!m.mine) return
    if (E.SOLO.includes(k)) return send({ a: 'play', k })
    if (k === 'favor' && canSteal) return setPick({ a: 'play', k })
    if (E.SNACKS.includes(k) && counts[k] >= 2 && canSteal) return setPick({ a: 'pair', k })
  }
  const live = (k) => giving || (k === 'nope' && m.canNope) || (m.mine && (E.SOLO.includes(k) || (k === 'favor' && canSteal) || (E.SNACKS.includes(k) && counts[k] >= 2 && canSteal)))
  const pairs = m.mine && canSteal ? kinds.filter((k) => counts[k] >= 2 && !E.SNACKS.includes(k)) : []
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="flex justify-between items-center font-black text-sm">
        <span>🂠 {t(`牌堆 ${u.deckCount}`, `Deck ${u.deckCount}`)}</span>
        <span>🙀 ×{u.bombs}</span>
        <span className="text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span>
      </div>
      <div className="flex flex-wrap justify-center gap-2 text-xs">
        {u.order.map((x) => <span key={x} className="inline-flex items-center gap-1" style={{ opacity: u.alive.includes(x) ? 1 : 0.45, borderBottom: u.turn === x ? '3px solid #f6c667' : '3px solid transparent' }}><Avatar a={by[x]?.avatar} size={28} />{u.alive.includes(x) ? u.counts[x] : '💀'}</span>)}
      </div>

      {!m.alive && u.phase !== 'over' && <div className="flex flex-col items-center gap-2 py-6 text-center"><FrazzledCat size={120} /><div className="cute text-2xl">{t('你被炸毛了，安静看戏', 'You got frazzled. Enjoy the show')}</div></div>}

      {m.mine && <div className="cute text-xl text-center text-amber-300 pop">{t('轮到你了！', 'Your turn!')}{u.turns > 1 && t(`（还要走 ${u.turns} 回合）`, ` (${u.turns} turns)`)}</div>}
      {u.phase === 'turn' && !m.mine && <div className="text-center opacity-80">{t('等待', 'Waiting for')} {who(u.turn)}…</div>}

      {u.phase === 'nope' && <div className="rounded-2xl bg-white/10 p-3 flex flex-col gap-2 text-center">
        <div>{who(p.by)} {t('打出', 'played')} {p.kind === 'pair' && t('一对', 'a pair of ')}<Label k={p.card} t={t} />{p.to && <> → {who(p.to)}</>}</div>
        {p.nopes > 0 && <div className="cute text-xl text-rose-400">{p.nopes % 2 ? t('被否决了！', 'Cancelled!') : t('又生效了！', 'Back on!')}</div>}
        {m.alive && p.last !== mePid && <div className="grid grid-cols-2 gap-2">
          <button disabled={!m.canNope} onClick={() => send({ a: 'nope', n: p.nopes })} className="btn bg-rose-500 !py-3 !px-1">{t('喵不行！', 'No Way!')}</button>
          <button disabled={!m.canPass} onClick={() => send({ a: 'pass' })} className="btn bg-white/20 !py-3 !px-1">{m.canPass ? t('让它过', 'Let it go') : '✓'}</button>
        </div>}
      </div>}

      {u.phase === 'favor' && <div className={`text-center ${giving ? 'cute text-xl text-amber-300' : 'opacity-80'}`}>{giving ? <>{t('点一张牌送给', 'Tap a card to give to')} {who(u.favor.to)}</> : <>{who(u.favor.from)} {t('正在挑一张牌给', 'is picking a card for')} {who(u.favor.to)}…</>}</div>}

      {placing && <div className="rounded-2xl bg-white/10 p-3 flex flex-col items-center gap-2 text-center">
        <div className="flex items-center gap-2"><FrazzledCat size={56} /><b>{t('猫薄荷救了你！把炸毛猫藏回去', 'Saved! Now hide the frazzled cat')}</b></div>
        <div className="cute text-2xl">{spot === 0 ? t('最上面（下一张）', 'Top (next card)') : spot === u.deckCount ? t('最底下', 'Bottom') : t(`从上面数第 ${spot + 1} 张`, `Card ${spot + 1} from the top`)}</div>
        <input type="range" aria-label={t('位置', 'Position')} min={0} max={u.deckCount} value={spot} onChange={(e) => setPos(Number(e.target.value))} className="w-full" style={{ height: 36, accentColor: '#e8665a' }} />
        <div className="grid grid-cols-3 gap-2 w-full">
          <button onClick={() => setPos(0)} className="btn bg-white/20 !py-2 !px-1 !text-sm">{t('最上面', 'Top')}</button>
          <button onClick={() => setPos(Math.floor(Math.random() * (u.deckCount + 1)))} className="btn bg-white/20 !py-2 !px-1 !text-sm">{t('随机', 'Random')}</button>
          <button onClick={() => setPos(u.deckCount)} className="btn bg-white/20 !py-2 !px-1 !text-sm">{t('最底下', 'Bottom')}</button>
        </div>
        <button onClick={() => send({ a: 'place', pos: spot })} className="btn bg-emerald-500 w-full">{t('藏好了', 'Hide it')}</button>
      </div>}
      {u.phase === 'place' && !placing && <div className="text-center opacity-80">{who(u.placing)} {t('正在偷偷藏炸毛猫…', 'is hiding the cat…')}</div>}

      {m.peek && m.alive && <div className="rounded-2xl bg-white/10 p-2 text-center">
        <div className="text-sm font-black mb-1">👀 {t('牌堆顶（左边先抽）', 'Top of the deck (left is next)')}</div>
        <div className="flex justify-center gap-2">{m.peek.map((k, i) => <CardFace key={i} k={k} t={t} w={66} />)}</div>
      </div>}

      {m.note && m.alive && <div key={m.note.seq} className="text-center text-sm pop">{m.note.t === 'draw' ? t('你刚抽到', 'You drew') : m.note.t === 'got' ? t('你拿到了', 'You received') : t('你失去了', 'You lost')} <Label k={m.note.k} t={t} /></div>}

      {u.phase === 'over' && <div className="rounded-2xl bg-amber-400/20 border-4 border-amber-400 p-3 text-center cute text-2xl text-amber-300 pop">🏆 {who(u.winner)} {t('获胜！', 'wins!')}</div>}

      {pick && <div className="rounded-2xl bg-white/10 p-2 flex flex-col gap-2">
        <div className="text-center font-black">{pick.a === 'pair' ? t('偷谁一张牌？', 'Steal from whom?') : t('向谁讨要？', 'Ask whom?')}</div>
        <PlayerGrid players={pub.players} ids={targets} skip={noCards} cols={3} onPick={(to) => { send({ ...pick, to }); setPick(null) }} />
        <button onClick={() => setPick(null)} className="underline text-sm">{t('取消', 'Cancel')}</button>
      </div>}

      <div className="mt-auto" />
      {pairs.length > 0 && <div className="flex flex-wrap gap-2 justify-center">{pairs.map((k) => <button key={k} onClick={() => setPick({ a: 'pair', k })} className="btn bg-white/20 !py-2 !px-3 !text-sm">{t(`用一对${CARD[k].zh}偷牌`, `Steal with 2× ${CARD[k].en}`)}</button>)}</div>}
      {m.mine && <button onClick={() => send({ a: 'draw' })} className="btn bg-sky-500 !py-3 w-full">{t('抽牌（结束回合）', 'Draw (ends turn)')}</button>}
      {m.alive && <div className="grid grid-cols-4 gap-2 justify-items-center pt-1">
        {kinds.map((k) => <button key={k} onClick={() => tap(k)} className="flex flex-col items-center"><CardFace k={k} t={t} w={72} count={counts[k]} dim={(m.mine || giving) && !live(k)} /></button>)}
      </div>}
      {m.alive && m.mine && <div className="text-xs opacity-70 text-center">{kinds.filter((k) => CARD[k].tip && !E.SNACKS.includes(k)).map((k) => `${t(CARD[k].zh, CARD[k].en)}: ${t(...CARD[k].tip)}`).join(' · ')}{kinds.some((k) => E.SNACKS.includes(k)) && ` · ${t('零食玩具牌：凑一对偷牌', 'snacks and toys: pair up to steal')}`}</div>}
    </div>
  )
}

// ---- TV ----
function useCalls(u, name) {
  const last = useRef(u.events.at(-1)?.seq || 0)
  useEffect(() => {
    for (const e of u.events) {
      if (e.seq <= last.current) continue
      last.current = e.seq
      const who = e.pid ? name(e.pid) : ''
      if (e.k === 'boom') say(`${who}炸毛了，出局！`, `${who} got frazzled and is out!`, { priority: 2 })
      else if (e.k === 'defuse') say(`${who}用猫薄荷稳住了！`, `${who} calms the cat with catnip!`, { priority: 1 })
      else if (e.k === 'attacked') say(`${who}要走两回合`, `${who} takes two turns`, { priority: 1 })
      else if (e.k === 'nope') say(`${who}：喵，不行！`, `${who} says no way!`, { priority: 1 })
      else if (e.k === 'play') say(`${who}打出${CARD[e.card].zh}`, `${who} plays ${CARD[e.card].en}`)
      else if (e.k === 'pair') say(`${who}要偷${name(e.to)}的牌`, `${who} is raiding ${name(e.to)}`)
      else if (e.k === 'win') say(`${who}笑到了最后！`, `${who} is the last one standing!`, { priority: 2 })
    }
  }, [u.events, name])
}

function eventText(e, name, t) {
  const who = e.pid ? name(e.pid) : '', to = e.to ? name(e.to) : '', c = e.card ? t(CARD[e.card].zh, CARD[e.card].en) : ''
  const text = {
    deal: () => t('发牌完毕', 'Cards dealt'),
    play: () => t(`${who} 打出 ${c}${to ? ` → ${to}` : ''}`, `${who} played ${c}${to ? ` → ${to}` : ''}`),
    pair: () => t(`${who} 用一对${c}偷 ${to}`, `${who} uses 2× ${c} on ${to}`),
    nope: () => t(`${who}：喵，不行！`, `${who}: No way!`),
    blocked: () => t(`${c} 被否决了`, `${c} was cancelled`),
    attacked: () => t(`${who} 要走两回合`, `${who} takes two turns`),
    peeked: () => t(`${who} 偷看了牌堆`, `${who} peeked`),
    shuffled: () => t('牌堆打乱了', 'Deck shuffled'),
    steal: () => t(`${who} 从 ${to} 偷到一张`, `${who} stole a card from ${to}`),
    gave: () => t(`${to} 给了 ${who} 一张`, `${to} gave ${who} a card`),
    draw: () => t(`${who} 抽了一张`, `${who} drew`),
    defuse: () => t(`${who} 用猫薄荷稳住`, `${who} used catnip`),
    hide: () => t(`${who} 藏好了炸毛猫`, `${who} hid the cat`),
    boom: () => t(`💥 ${who} 炸毛出局`, `💥 ${who} is out`),
    win: () => t(`🏆 ${who} 获胜`, `🏆 ${who} wins`),
  }[e.k]
  return text ? text() : ''
}

function Flash({ f, by, name, t }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none" style={{ zIndex: 40, background: f.saved ? 'radial-gradient(circle, rgba(70,140,80,.92), rgba(20,50,30,.85))' : 'radial-gradient(circle, rgba(210,70,50,.95), rgba(60,10,10,.9))', animation: 'kitten-flash 2.8s ease-out forwards' }}>
      <style>{'@keyframes kitten-flash { 0% { opacity: 0; filter: brightness(3) } 5% { opacity: 1 } 14% { filter: brightness(1) } 20% { filter: brightness(2) } 28% { filter: brightness(1) } 82% { opacity: 1 } 100% { opacity: 0; visibility: hidden } }'}</style>
      <div className="shake flex flex-col items-center gap-3">
        <FrazzledCat size={f.saved ? 300 : 380} />
        <div className="cute text-6xl"><Avatar a={by[f.pid]?.avatar} size="1.2em" /> {name(f.pid)}</div>
        <div className="cute text-6xl">{f.saved ? t('猫薄荷！稳住了', 'Catnip saves the day!') : t('炸毛啦！出局！', 'FRAZZLED! Out!')}</div>
      </div>
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), p = u.pending
  useCalls(u, name)
  const c = p && t(CARD[p.card].zh, CARD[p.card].en)
  return (
    <>
      <div className="absolute flex justify-center gap-2" style={{ left: 25, width: 885, top: 74 }}>
        {u.order.map((x) => {
          const alive = u.alive.includes(x), turn = u.turn === x
          return (
            <div key={x} className="tvpanel flex flex-col items-center py-2 px-1" style={{ width: 170, outline: turn ? '6px solid #f6a81f' : 'none', opacity: alive ? 1 : 0.55 }}>
              <span style={{ filter: alive ? 'none' : 'grayscale(1)' }}><Avatar a={by[x]?.avatar} size={72} /></span>
              <div className="font-black text-lg truncate w-full text-center">{by[x]?.name}</div>
              <div className="font-black text-base">{alive ? t(`${u.counts[x]} 张牌`, `${u.counts[x]} cards`) : t('💀 出局', '💀 Out')}</div>
              <div className="font-black text-sm" style={{ minHeight: 20 }}>{turn && (u.turns > 1 ? t(`还要走 ${u.turns} 回合`, `${u.turns} turns left`) : t('行动中', 'playing'))}</div>
            </div>
          )
        })}
      </div>

      <div className="absolute flex flex-col items-center gap-2" style={{ left: 130, width: 220, top: 262 }}>
        <div className="relative" style={{ width: 127, height: 170 }}>
          {[2, 1, 0].map((i) => <CardBack key={i} w={115} style={{ position: 'absolute', left: i * 6, top: i * 6 }} />)}
        </div>
        <div className="cute text-3xl">{t(`牌堆 ${u.deckCount}`, `Deck ${u.deckCount}`)}</div>
        <div className="cute text-2xl text-amber-300">🙀 {t(`藏着 ${u.bombs} 只`, `${u.bombs} hiding`)}</div>
      </div>
      <div className="absolute flex flex-col items-center gap-2" style={{ left: 430, width: 420, top: 262 }}>
        <div className="flex justify-center items-end" style={{ height: 170 }}>
          {u.discard.length ? u.discard.map((k, i) => <span key={u.discardCount - u.discard.length + i} className={i === u.discard.length - 1 ? 'pop' : ''} style={{ marginLeft: i ? -45 : 0, transform: `rotate(${(i - u.discard.length + 1) * 6}deg)` }}><CardFace k={k} t={t} w={i === u.discard.length - 1 ? 120 : 100} /></span>) : <span className="cute text-2xl opacity-70">—</span>}
        </div>
        <div className="cute text-2xl">{t(`弃牌堆 ${u.discardCount}`, `Discards ${u.discardCount}`)}</div>
      </div>

      <div className="absolute flex flex-col items-center justify-center text-center gap-2" style={{ left: 30, width: 880, top: 562, height: 145 }}>
        {u.phase === 'turn' && <div className="cute text-4xl">{t('轮到', 'Turn:')} {name(u.turn)} <span className="text-amber-300">⏱ {secs(u.deadline)}</span></div>}
        {u.phase === 'nope' && <><div className="cute text-4xl">{name(p.by)} · {p.kind === 'pair' && t('一对', '2× ')}{c}{p.to && ` → ${name(p.to)}`}</div>
          <div className="cute text-3xl text-amber-300">{p.nopes === 0 ? t('要否决吗？', 'Anyone cancel it?') : p.nopes % 2 ? t('被否决了！还能再反对', 'Cancelled! Counter it?') : t('又生效了！', 'Back on!')} ⏱ {secs(u.deadline)}</div></>}
        {u.phase === 'favor' && <div className="cute text-4xl">{name(u.favor.from)} {t('正在挑一张牌给', 'is picking a card for')} {name(u.favor.to)}</div>}
        {u.phase === 'place' && <div className="cute text-4xl">{name(u.placing)} {t('正在偷偷藏炸毛猫…', 'is hiding the cat…')} ⏱ {secs(u.deadline)}</div>}
        {u.phase === 'over' && <div className="cute text-6xl text-amber-300 pop">🏆 <Avatar a={by[u.winner]?.avatar} size="1.3em" /> {name(u.winner)} {t('获胜！', 'wins!')}</div>}
      </div>

      <TVPanel>
        <div className="cute text-2xl mb-2"><GameIcon id="kitten" icon="🙀" /> {t('炸毛小黑', 'Frazzled Cat')}</div>
        <div className="flex flex-col gap-2 text-lg">{[...u.events].reverse().map((e, i) => <div key={e.seq} className="flex items-center gap-1" style={{ opacity: i ? 0.65 : 1 }}>{e.card && <Sprite name={`kt-${PIC[e.card]}`} size={34} />}<span>{eventText(e, name, t)}</span></div>)}</div>
      </TVPanel>

      {u.flash && <Flash key={u.flash.seq} f={u.flash} by={by} name={name} t={t} />}
    </>
  )
}
