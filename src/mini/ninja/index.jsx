import { useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { Sprite } from '../../components/art/Art'
import { byIdOf, Spectator, R, RulesBox, PlayerGrid } from '../ui'
import { INK, fill, useModerator, Panel, Ranking, Feed, Headline, PhoneHead, Note } from '../sixui'
import * as E from './engine'

export const id = 'ninja', icon = '🥷', zh = '影阁夜宴', en = 'Night of the Ninja', min = 4, max = 11
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

const HOUSE_ART = { lotus: 'nj-lotus', crane: 'nj-crane', ronin: 'nj-ronin' }
const CARD_ART = { spy: 'nj-lantern', mystic: 'nj-scroll', trickster: 'nj-fan', assassin: 'nj-shuriken' }
const CARD_EMOJI = { guard: '🛡️', martyr: '🕯️' }
const TIPS = {
  spy: ['查看一人的阵营', "see one player's house"], mystic: ['查看阵营和一张牌，或调换两人阵营', 'see a house and a card, or swap two houses'],
  trickster: ['调换阵营、公开身份或偷牌', 'swap houses, expose, or steal a card'], assassin: ['刺杀一人（护卫可挡）', 'assassinate a player (a guard blocks it)'],
  guard: ['被刺杀时自动抵挡一次', 'blocks one strike on you'], martyr: ['被刺杀时得 1 荣誉', '+1 honor if you are struck down'],
}
const CardArt = ({ k, size }) => (CARD_ART[k] ? <Sprite name={CARD_ART[k]} size={size} /> : <span style={{ fontSize: size * 0.75, lineHeight: `${size}px`, textShadow: 'none' }}>{CARD_EMOJI[k]}</span>)
const house = (role, t) => (role.f === 'ronin' ? t('浪人', 'Ronin') : `${t(...E.HOUSES[role.f])} ${role.r}`)

export function Settings({ settings, set }) {
  const s = { ...E.defaults, ...settings }
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">目标荣誉 / Honor to win</div>
      <div className="flex gap-2">{[8, 10, 15].map((n) => <button key={n} onClick={() => set({ target: n })} className={`flex-1 rounded-xl py-2 font-black ${s.target === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}</button>)}</div>
    </div>
  )
}

export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="阵营 Houses">分为莲花阁与鹤鸣阁（人数单数时有一名浪人），各有家族序号，1 最高。 / Lotus and Crane houses (plus a Ronin if the count is odd), each with a rank; 1 is highest.</R>
    <R k="选牌 Draft">拿 3 张忍者牌，挑 1 张后传给左边，再挑 1 张。 / Get 3 ninja cards, keep 1, pass left, keep 1 more.</R>
    <R k="行动 Order">密探 → 通灵师 → 诈术师 → 刺客，按语音轮流行动。 / Spy → Mystic → Trickster → Assassin, as the moderator calls.</R>
    <R k="胜负 Win">存活者中序号最小的阵营获胜，每人抽 1-4 点荣誉；浪人活到最后得 1 点。 / The house with the best surviving rank wins: each member draws 1-4 honor. A surviving Ronin gets 1.</R>
  </RulesBox>
}

// press and hold so a neighbour can't read it over your shoulder
function Peek({ role, t }) {
  const [on, setOn] = useState(false)
  return (
    <button onPointerDown={() => setOn(true)} onPointerUp={() => setOn(false)} onPointerLeave={() => setOn(false)} onPointerCancel={() => setOn(false)} onContextMenu={(e) => e.preventDefault()}
      className="rounded-2xl bg-white/10 p-2 flex items-center justify-center gap-3 select-none" style={{ touchAction: 'none', minHeight: 84 }}>
      {on ? <><Sprite name={HOUSE_ART[role.f]} size={68} /><span className="cute text-2xl">{house(role, t)}</span></> : <span className="font-black">👁 {t('按住查看阵营', 'Hold to see your house')}</span>}
    </button>
  )
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [mode, setMode] = useState(null)
  const [first, setFirst] = useState(null)
  const key = `${u.round}-${u.phase}-${u.act?.pid}-${u.act?.type}`
  const [k0, setK0] = useState(key)
  if (k0 !== key) { setK0(key); setMode(null); setFirst(null) }
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), who = (p) => by[p]?.name || '?'
  const living = u.order.filter((p) => u.alive[p]), others = living.filter((p) => p !== me.pid)
  const type = u.act?.type
  const modes = type === 'mystic' ? [['peek', t('窥探', 'Read')], ['swap', t('调换阵营', 'Swap houses')]] : type === 'trickster' ? [['reveal', t('公开身份', 'Expose')], ['steal', t('偷牌', 'Steal')], ['swap', t('调换阵营', 'Swap houses')]] : []
  const cur = mode || modes[0]?.[0]
  const pick = (to) => {
    if (cur !== 'swap') return send({ a: 'act', mode: cur, to })
    if (!first) return setFirst(to)
    if (to === first) return setFirst(null)
    setFirst(null)
    send({ a: 'act', mode: 'swap', to: first, to2: to })
  }
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <PhoneHead left={t(`第 ${u.round} 回合`, `Round ${u.round}`)} right={<>🪙 {u.scores[me.pid]}/{u.target}</>} deadline={u.deadline} />
      <Peek role={m.role} t={t} />
      {!u.alive[me.pid] && u.phase === 'act' && <Note>💀 {t('你已出局，静待结果', 'You are out. Watch the night unfold')}</Note>}

      {u.phase === 'draft' && <>
        <Note hot={m.picked == null}>{m.picked == null ? t(`挑一张忍者牌（第 ${u.pick} 次）`, `Keep one card (pick ${u.pick})`) : t('已选好，等其他人…', 'Picked. Waiting…')}</Note>
        {m.picked == null && m.hand.map((c, i) => (
          <button key={i} onClick={() => send({ a: 'pick', i })} className="rounded-2xl bg-white/10 p-2 flex items-center gap-3 text-left">
            <CardArt k={c} size={60} /><span><b className="text-lg">{t(...E.NAMES[c])}</b><br /><span className="text-sm">{t(...TIPS[c])}</span></span>
          </button>
        ))}
      </>}

      {u.phase === 'act' && (m.mine ? <>
        <Note hot>{t(`轮到你：${E.NAMES[type][0]}`, `Your move: ${E.NAMES[type][1]}`)}</Note>
        <div className="text-center text-sm">{t(...TIPS[type])}</div>
        {modes.length > 0 && <div className="flex gap-2">{modes.map(([k, label]) => <button key={k} onClick={() => { setMode(k); setFirst(null) }} className={`flex-1 rounded-xl py-2 font-black text-sm ${cur === k ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{label}</button>)}</div>}
        {cur === 'swap' && <div className="text-center text-sm font-black">{first ? t(`已选 ${who(first)}，再选一人`, `${who(first)} + one more`) : t('选两名玩家', 'Pick two players')}</div>}
        <PlayerGrid players={pub.players} ids={cur === 'swap' ? living : others} picked={first} onPick={pick} cols={3} />
        <button onClick={() => send({ a: 'skip' })} className="underline text-sm py-1">{t('放弃行动', 'Skip')}</button>
      </> : <Note>{t(`${E.NAMES[type][0]}行动中…`, `${E.NAMES[type][1]} is acting…`)}</Note>)}

      {(u.phase === 'result' || u.phase === 'over') && u.result && <div className="rounded-2xl bg-white/10 p-3 text-center">
        <div className="cute text-2xl">{u.result.winner ? t(`${E.HOUSES[u.result.winner][0]}胜！`, `${E.HOUSES[u.result.winner][1]} wins!`) : t('无人胜出', 'No winner')}</div>
        <div className="font-black">{u.result.tokens[me.pid] ? t(`你获得 ${u.result.tokens[me.pid]} 荣誉`, `You earn ${u.result.tokens[me.pid]} honor`) : t('这局没有荣誉', 'No honor this time')}</div>
      </div>}

      {m.intel.length > 0 && <div className="rounded-2xl bg-white/10 p-2 text-sm font-bold">
        <div>🔍 {t('你的情报（可能已被调换）', 'What you learned (may be out of date)')}</div>
        {m.intel.map((x, i) => <div key={i} className="flex items-center gap-1"><Sprite name={HOUSE_ART[x.f]} size={24} />{who(x.who)}: {house(x, t)}{x.card && ` · ${t(...E.NAMES[x.card])}`}</div>)}
      </div>}

      <div className="mt-auto flex justify-center gap-3 pt-1">
        {m.cards.map((c, i) => <div key={i} className="rounded-2xl bg-white/10 px-3 py-2 flex flex-col items-center"><CardArt k={c} size={52} /><b className="text-sm">{t(...E.NAMES[c])}</b></div>)}
      </div>
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), n = u.order.length
  useModerator(u.events, name)
  const w = n <= 4 ? 200 : n <= 10 ? 188 : 156 // one row up to 5, never more than two
  return (
    <>
      <style>{'@keyframes nj-flip { 0% { transform: rotateY(90deg) scale(1.15) } 100% { transform: rotateY(0) scale(1) } }'}</style>
      <Headline deadline={u.deadline}>
        {u.phase === 'draft' && t(`第 ${u.round} 回合 · 挑选忍者牌（${u.picked.length}/${n}）`, `Round ${u.round} · Draft (${u.picked.length}/${n})`)}
        {u.phase === 'act' && <><CardArt k={u.act.type} size={44} /> {t(`${E.NAMES[u.act.type][0]} · ${name(u.act.pid)}`, `${E.NAMES[u.act.type][1]} · ${name(u.act.pid)}`)}</>}
        {u.phase === 'result' && (u.result.winner ? t(`🏆 ${E.HOUSES[u.result.winner][0]}赢下这一夜！`, `🏆 The ${E.HOUSES[u.result.winner][1]} house wins!`) : t('今夜无人胜出', 'No house wins'))}
        {u.phase === 'over' && t('🏆 夜宴落幕', '🏆 The night is over')}
      </Headline>
      <div className="absolute flex flex-wrap justify-center content-start gap-3" style={{ left: 5, width: 1005, top: 140 }}>
        {u.order.map((p) => {
          const alive = u.alive[p], role = u.revealed[p], acting = u.act?.pid === p, tk = u.phase === 'result' && u.result.tokens[p]
          return (
            <div key={`${p}-${alive}-${role ? role.f + role.r : ''}`} className="tvpanel flex flex-col items-center py-2 px-1" style={{ width: w, height: 236, animation: 'nj-flip .5s ease-out', boxShadow: acting ? '0 0 0 6px #f6a81f' : undefined }}>
              <span style={{ filter: alive ? 'none' : 'grayscale(1)', opacity: alive ? 1 : 0.6 }}><Avatar a={by[p]?.avatar} size={70} /></span>
              <b className="text-lg truncate w-full text-center">{name(p)}</b>
              <div className="flex items-center justify-center gap-1 font-black"><Sprite name="nj-pouch" size={26} />{u.scores[p]}{tk ? <span className="text-emerald-300"> +{tk}</span> : null}</div>
              <div className="flex-1 flex flex-col items-center justify-center">
                {role ? <><Sprite name={HOUSE_ART[role.f]} size={60} /><b className="text-sm">{house(role, t)}</b></> : <span className="rounded-xl flex items-center justify-center" style={{ width: 46, height: 62, background: INK, color: '#f6c667', textShadow: 'none', fontSize: 26 }}>?</span>}
              </div>
              <b className="text-sm" style={{ color: alive ? '#2b8a5a' : '#c8473a' }}>{alive ? t('存活', 'Alive') : t('💀 出局', '💀 Out')}</b>
            </div>
          )
        })}
      </div>
      <Panel id="ninja" icon="🥷" title={t('影阁夜宴', 'Night of the Ninja')}>
        <div className="text-sm font-bold">{t(`先到 ${u.target} 荣誉`, `First to ${u.target} honor`)}</div>
        <Ranking order={u.order} scores={u.scores} by={by} />
        {n <= 7 && <Feed events={u.events} name={name} t={t} />}
      </Panel>
      {n > 7 && <Headline top={660}><span className="text-2xl">{u.events.length ? fill(t(u.events.at(-1).zh, u.events.at(-1).en), u.events.at(-1), name) : ''}</span></Headline>}
    </>
  )
}
