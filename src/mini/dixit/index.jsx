import { useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { ART } from '../../components/art/Art'
import { byIdOf, Spectator, R, RulesBox } from '../ui'
import { useModerator, Panel, Ranking, Headline, PhoneHead, Note } from '../sixui'
import * as E from './engine'
import { tx } from '../../data/english/prompts'

export const id = 'dixit', icon = '🎴', zh = '灵境画语', en = 'Dream Stories', min = 4, max = 8
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

// a second sheet of 12 is picked up automatically once public/assets/dixit-cards-2.png exists
if (typeof Image !== 'undefined') {
  const probe = new Image()
  probe.onload = () => E.setPool(24)
  probe.src = ART('dixit-cards-2.png')
}

// card pictures are cut from the 2000x1125 sheet by position
const X = [336, 700, 1065, 1429], Y = [57, 404, 750], CW = 235, CH = 318
export function StoryCard({ card, w = 100, style }) {
  const s = w / CW, i = card % 12
  return <span aria-hidden className="block shrink-0" style={{ width: w, height: CH * s, borderRadius: w * 0.07, backgroundImage: `url(${ART(`dixit-cards-${Math.floor(card / 12) + 1}.png`)})`, backgroundSize: `${2000 * s}px ${1125 * s}px`, backgroundPosition: `-${X[i % 4] * s}px -${Y[Math.floor(i / 4)] * s}px`, boxShadow: '0 4px 10px rgba(0,0,0,.4)', ...style }} />
}

export function Settings({ settings, set }) {
  const s = { ...E.defaults, ...settings }
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">回合数 / Rounds</div>
      <div className="flex gap-2">{[4, 6, 8].map((n) => <button key={n} onClick={() => set({ rounds: n })} className={`flex-1 rounded-xl py-2 font-black ${s.rounds === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}</button>)}</div>
    </div>
  )
}

export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="出题 Clue">出题人选一张牌，给一句诗意的线索。 / The storyteller picks a card and gives a poetic clue.</R>
    <R k="配牌 Match">其他人从手牌里挑最贴切的一张混进去。 / Everyone else slips in their closest match.</R>
    <R k="投票 Vote">猜哪张是出题人的牌。 / Guess which card is the storyteller's.</R>
    <R k="计分 Score">全猜中或全猜错：出题人 0 分，其他人 +2；否则出题人和猜中者 +3，你的牌每骗到一人 +1。 / All or none guess it: storyteller 0, others +2. Otherwise storyteller and correct guessers +3, and +1 per player your card fooled.</R>
    <R k="胜利 Win">先到 20 分或打完回合数。 / First to 20 points, or the last round.</R>
  </RulesBox>
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [sel, setSel] = useState(null)
  const [text, setText] = useState('')
  const key = `${u.round}-${u.phase}`
  const [k0, setK0] = useState(key)
  if (k0 !== key) { setK0(key); setSel(null); setText('') }
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players)
  const grid = (cards, { picked, onPick, off = () => false, label }) => (
    <div className="grid grid-cols-3 gap-2 justify-items-center">
      {cards.map((c, i) => (
        <button key={i} disabled={off(i)} onClick={() => onPick(c, i)} className="relative rounded-xl p-1" style={{ background: picked === c ? '#E8833A' : 'transparent', opacity: off(i) ? 0.4 : 1 }}>
          <StoryCard card={c} w={96} />
          {label && <b className="absolute left-2 top-2 rounded-full px-2" style={{ background: '#24292e', color: '#fff' }}>{i + 1}</b>}
        </button>
      ))}
    </div>
  )
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <PhoneHead left={t(`第 ${u.round}/${u.rounds} 回合`, `Round ${u.round}/${u.rounds}`)} right={<>⭐ {u.scores[me.pid]}</>} deadline={u.deadline} />
      {u.clue && <div className="rounded-2xl bg-white/10 p-2 text-center cute text-xl">“{u.clue}”</div>}

      {u.phase === 'clue' && (m.teller ? <>
        <Note hot>{t('你是出题人：选一张牌', 'You tell the story: pick a card')}</Note>
        {grid(m.hand, { picked: sel, onPick: setSel })}
        <input value={text} maxLength={30} onChange={(e) => setText(e.target.value)} placeholder={t('写一句线索…', 'Write a clue…')} className="rounded-xl p-3 text-black text-lg border-2 border-[#7A5438] bg-white" />
        <div className="flex flex-wrap gap-1 justify-center">{[...E.TAGS.map((x) => tx(t, x)), t('听我说', 'Listen to me')].map((x) => <button key={x} onClick={() => setText(x)} className="rounded-full px-3 py-1 text-sm font-bold bg-white/15">{x}</button>)}</div>
        <button disabled={sel === null || !text.trim()} onClick={() => send({ a: 'clue', card: sel, text })} className="btn bg-emerald-500 disabled:opacity-40">{t('出题', 'Give the clue')}</button>
      </> : <Note>{t(`${by[u.teller]?.name} 正在出题…`, `${by[u.teller]?.name} is thinking of a clue…`)}</Note>)}

      {u.phase === 'match' && (m.teller ? <Note>{t('大家正在配牌…', 'Everyone is matching…')}</Note> : m.picked !== null ? <><Note>{t('已出牌，等其他人', 'Played. Waiting…')}</Note><div className="flex justify-center"><StoryCard card={m.picked} w={150} /></div></> : <>
        <Note hot>{t('挑最贴切的一张', 'Pick your best match')}</Note>
        {grid(m.hand, { picked: sel, onPick: setSel })}
        <button disabled={sel === null} onClick={() => send({ a: 'pick', card: sel })} className="btn bg-emerald-500 disabled:opacity-40">{t('出这张', 'Play it')}</button>
      </>)}

      {u.phase === 'vote' && (m.teller ? <Note>{t('大家正在猜你的牌…', 'They are guessing your card…')}</Note> : m.vote !== null ? <Note>{t('已投票', 'Voted')}</Note> : <>
        <Note hot>{t('哪张是出题人的？（号码看电视）', "Which is the storyteller's? (numbers match the TV)")}</Note>
        {grid(u.table.map((e) => e.card), { label: true, off: (i) => m.own.includes(i), onPick: (c, i) => send({ a: 'vote', i }) })}
      </>)}

      {(u.phase === 'reveal' || u.phase === 'over') && <div className="rounded-2xl bg-white/10 p-3 text-center flex flex-col items-center gap-2">
        <div className="cute text-2xl">{t(`本回合 +${u.gain[me.pid] || 0}`, `+${u.gain[me.pid] || 0} this round`)}</div>
        {u.table.filter((e) => e.story).map((e) => <StoryCard key={e.card} card={e.card} w={150} />)}
        <div className="text-sm">{t('出题人的牌', "The storyteller's card")}</div>
      </div>}
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), n = u.order.length
  useModerator(u.events, name)
  const open = u.phase === 'reveal' || u.phase === 'over'
  const rows = u.table.length > 4 ? 2 : 1, w = rows === 2 ? 150 : 190
  return (
    <>
      <Headline deadline={u.deadline}>
        {u.phase === 'clue' && t(`${name(u.teller)} 正在出题`, `${name(u.teller)} is thinking of a clue`)}
        {u.phase === 'match' && t(`“${u.clue}” · 配牌中 ${u.done.length}/${n - 1}`, `“${u.clue}” · matching ${u.done.length}/${n - 1}`)}
        {u.phase === 'vote' && t(`“${u.clue}” · 投票 ${u.done.length}/${n - 1}`, `“${u.clue}” · voting ${u.done.length}/${n - 1}`)}
        {open && `“${u.clue}” · ${name(u.teller)}`}
      </Headline>
      <div className="absolute flex flex-wrap justify-center content-center gap-x-6 gap-y-3" style={{ left: 40, width: rows === 2 ? 930 : 960, top: 125, height: 580 }}>
        {u.phase === 'clue' && <div className="tvpanel rounded-3xl px-10 py-8 self-center text-center flex flex-col items-center gap-4" style={{ width: 820 }}>
          <Avatar a={by[u.teller]?.avatar} size={150} />
          <div className="cute text-4xl">{t(`${name(u.teller)}：在手机上选一张画，说一句暗示`, `${name(u.teller)}: pick a picture on your phone and give a clue`)}</div>
          <div className="text-2xl font-black">① {t('出题', 'Clue')} → ② {t('每人配一张画', 'Everyone adds a card')} → ③ {t('猜哪张是原画', 'Vote for the original')}</div>
        </div>}
        {u.phase === 'match' && u.order.filter((p) => p !== u.teller).concat(u.teller).map((p) => {
          const ready = p === u.teller || u.done.includes(p)
          return (
            <div key={p} className="flex flex-col items-center gap-1" style={{ width: 150 }}>
              <span className="rounded-xl flex items-center justify-center text-5xl" style={{ width: 120, height: 162, background: ready ? '#4D8B74' : 'rgba(36,41,46,.35)', border: '4px solid #FAF3E3' }}>{ready ? '🎴' : '…'}</span>
              <b><Avatar a={by[p]?.avatar} size={28} /> {name(p)}</b>
            </div>)
        })}
        {(u.phase === 'vote' || open) && u.table.map((e, i) => (
          <div key={e.card} className="flex flex-col items-center gap-1" style={{ width: w + 70 }}>
            <div className="relative" style={{ borderRadius: w * 0.09, boxShadow: e.story ? '0 0 0 7px #ffd166, 0 0 30px #ffd166' : 'none' }}>
              <StoryCard card={e.card} w={w} />
              <b className="absolute -left-3 -top-3 rounded-full w-9 h-9 flex items-center justify-center text-xl" style={{ background: '#24292e', color: '#fff', border: '3px solid #FAF3E3' }}>{i + 1}</b>
            </div>
            {open && <>
              <b className="text-base text-center leading-5">{e.story && '⭐ '}{e.owners.map(name).join(' & ')}</b>
              <div className="flex justify-center flex-wrap gap-0.5" style={{ minHeight: 30 }}>{e.voters.map((p) => <span key={p} className="pop"><Avatar a={by[p]?.avatar} size={30} /></span>)}</div>
            </>}
          </div>
        ))}
      </div>
      <Panel id="dixit" icon="🎴" title={t('灵境画语', 'Dream Stories')}>
        <div className="text-sm font-bold">{t(`第 ${u.round}/${u.rounds} 回合 · 先到 20 分`, `Round ${u.round}/${u.rounds} · first to 20`)}</div>
        <Ranking order={u.order} scores={u.scores} by={by} />
      </Panel>
    </>
  )
}
