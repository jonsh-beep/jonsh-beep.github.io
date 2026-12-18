import { useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import * as E from './engine'
import { secs, byIdOf, TVPanel, PlayerGrid, Spectator, RulesBox, R } from '../ui'

export const id = 'coup', icon = '🗡️', zh = '政变', en = 'Coup', min = 3, max = 8
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv
const N = E.NAME
const AN = { income: ['收入 +1', 'Income +1'], aid: ['外援 +2', 'Foreign Aid +2'], coup: ['政变（7币）', 'Coup (7)'], tax: ['👑 征税 +3', '👑 Tax +3'], assassinate: ['🗡️ 刺杀（3币）', '🗡️ Assassinate (3)'], steal: ['⚓ 偷窃 +2', '⚓ Steal +2'], exchange: ['📜 换牌', '📜 Exchange'] }
const CLAIM_TXT = { tax: 'duke', assassinate: 'assassin', steal: 'captain', exchange: 'ambassador' }

export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="目标 Goal">成为最后一个还有「影响力」（手牌）的人。每人有 2 张秘密角色牌和 2 枚金币。 / Be the last player with a card. You hold 2 secret characters and 2 coins.</R>
    <R k="回合 Turn">选一个行动：收入 +1、外援 +2、政变（7 币，对手必须弃一张牌；10 币以上<b>必须</b>政变）。或<b>声称</b>自己有某角色来用能力：公爵征税 +3、刺客刺杀（3 币）、队长偷 2 币、大使换牌。 / Take income, foreign aid, coup (7 coins), or CLAIM a character: Duke tax, Assassin assassinate, Captain steal, Ambassador exchange.</R>
    <R k="吹牛 Bluff">你可以谎称有任何角色！ / You may claim any character – even if you don't hold it!</R>
    <R k="质疑 Challenge">任何人可以点「质疑！」。如果你说谎，你弃一张牌；如果你说的是真话，质疑者弃一张牌（你换一张新牌）。 / Anyone can challenge. Lie caught = you lose a card; truth proven = the challenger loses one.</R>
    <R k="阻挡 Block">外援可被公爵挡；刺杀可被女伯爵挡；偷窃可被队长/大使挡（阻挡也可以被质疑）。 / Duke blocks aid, Contessa blocks assassination, Captain/Ambassador block stealing (blocks can be challenged too).</R>
  </RulesBox>
}
const CardFace = ({ c, dead, hidden }) => hidden ? <div className="w-14 h-20 rounded-lg bg-indigo-900 border-2 border-white/30 flex items-center justify-center text-2xl">🂠</div>
  : <div className={`w-14 h-20 rounded-lg border-2 flex flex-col items-center justify-center ${dead ? 'bg-black/40 border-rose-500/60 opacity-70' : 'bg-white text-[#35165f] border-amber-400'}`}><div className="text-2xl">{N[c][2]}</div><div className="text-[11px] font-black">{N[c][0]}</div></div>

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [act, setAct] = useState(null)
  const [keep, setKeep] = useState([])
  const [k0, setK0] = useState(u?.phase + u?.turn + (u?.log.length))
  if (k0 !== u?.phase + u?.turn + (u?.log.length)) { setK0(u?.phase + u?.turn + (u?.log.length)); setAct(null); setKeep([]) }
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), nm = (p) => by[p]?.avatar + ' ' + by[p]?.name
  const me_ = me.pid, alive = u.alive.includes(me_), myTurn = u.turn === me_
  const ac = u.act
  const needTarget = act && E.ACTIONS[act].target
  const targets = u.alive.filter((p) => p !== me_)
  const canClaimBlock = u.phase === 'block' && alive && (ac.a === 'aid' ? ac.actor !== me_ : ac.target === me_)
  const blockOpts = ac ? (E.ACTIONS[ac.a].block || []) : []
  const passed = u.passed.includes(me_)
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="flex"><div className="font-black text-xl">🪙 {u.coins[me_]}</div><div className="mx-auto cute text-lg">{u.turn ? `${t('轮到', 'Turn:')} ${nm(u.turn)}` : ''}</div><div className="font-black text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</div></div>
      <div className="flex gap-2 justify-center">{m.cards.map((k, i) => <div key={i}><CardFace c={k.c} dead={k.dead} /></div>)}</div>
      {!alive && u.phase !== 'over' && <div className="text-center opacity-80">💀 {t('你出局了，安静看戏', "You're out – watch quietly")}</div>}
      {ac && u.phase !== 'action' && <div className="rounded-2xl bg-white/10 p-2 text-center text-sm">{nm(ac.actor)} → {t(...AN[ac.a])} {ac.target ? '→ ' + nm(ac.target) : ''}{u.block && <div className="text-amber-300">🛡️ {nm(u.block.by)} {t('声称', 'claims')} {N[u.block.claim][2]}{t(N[u.block.claim][0], N[u.block.claim][1])}</div>}</div>}

      {u.phase === 'action' && myTurn && alive && <>
        <div className="cute text-lg text-amber-300 text-center pop">{t('选择你的行动', 'Choose your action')}{u.coins[me_] >= 10 && ' (' + t('必须政变', 'must Coup') + ')'}</div>
        <div className="grid grid-cols-2 gap-2">{Object.keys(AN).map((a) => { const def = E.ACTIONS[a]; const dis = (def.cost || 0) > u.coins[me_] || (u.coins[me_] >= 10 && a !== 'coup'); return <button key={a} disabled={dis} onClick={() => { if (def.target) setAct(a); else send({ a: 'act', act: a }) }} className={`rounded-xl py-3 px-1 text-sm font-black ${act === a ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'} ${dis ? 'opacity-40' : ''}`}>{t(...AN[a])}{def.claim && <div className="text-[10px] font-normal opacity-80">{t('声称', 'claim')} {N[def.claim][2]}{t(N[def.claim][0], N[def.claim][1])}</div>}</button> })}</div>
        {needTarget && <><div className="text-center text-sm">{t('选择目标', 'Pick a target')}</div><PlayerGrid players={pub.players} ids={targets} cols={3} onPick={(p) => send({ a: 'act', act: act, target: p })} /></>}
      </>}
      {u.phase === 'action' && !myTurn && <div className="text-center opacity-70 py-4">{t('等待', 'Waiting for')} {nm(u.turn)}…</div>}

      {u.phase === 'challenge' && alive && ac.actor !== me_ && <div className="rounded-2xl bg-rose-500/20 border-2 border-rose-400 p-3 flex flex-col gap-2">
        <div className="text-center">{nm(ac.actor)} {t('声称自己是', 'claims to be')} <b>{N[CLAIM_TXT[ac.a]][2]}{t(N[CLAIM_TXT[ac.a]][0], N[CLAIM_TXT[ac.a]][1])}</b></div>
        <div className="grid grid-cols-2 gap-2"><button disabled={passed} onClick={() => send({ a: 'challenge' })} className="btn bg-rose-500 !py-3">{t('质疑！', 'Challenge!')}</button><button disabled={passed} onClick={() => send({ a: 'pass' })} className="btn bg-white/20 !py-3">{passed ? '✓' : t('相信他', 'Let it go')}</button></div></div>}
      {u.phase === 'challenge' && ac.actor === me_ && <div className="text-center opacity-80">{t('等待其他人质疑…', 'Waiting for challenges…')}</div>}

      {u.phase === 'block' && canClaimBlock && <div className="rounded-2xl bg-sky-500/20 border-2 border-sky-400 p-3 flex flex-col gap-2">
        <div className="text-center">{t('你要阻挡吗？', 'Block this?')}</div>
        <div className="grid gap-2">{blockOpts.map((c) => <button key={c} disabled={passed} onClick={() => send({ a: 'block', claim: c })} className="btn bg-sky-500 !py-2">🛡️ {t('用', 'As')} {N[c][2]}{t(N[c][0], N[c][1])} {t('阻挡', 'block')}</button>)}<button disabled={passed} onClick={() => send({ a: 'pass' })} className="btn bg-white/20 !py-2">{passed ? '✓' : t('不阻挡', 'Allow')}</button></div></div>}
      {u.phase === 'block' && !canClaimBlock && <div className="text-center opacity-80">{t('等待阻挡…', 'Waiting for blocks…')}</div>}

      {u.phase === 'challengeblock' && alive && u.block.by !== me_ && <div className="rounded-2xl bg-rose-500/20 border-2 border-rose-400 p-3 flex flex-col gap-2">
        <div className="text-center">{nm(u.block.by)} {t('声称', 'claims')} {N[u.block.claim][2]}{t(N[u.block.claim][0], N[u.block.claim][1])}</div>
        <div className="grid grid-cols-2 gap-2"><button disabled={passed} onClick={() => send({ a: 'challenge' })} className="btn bg-rose-500 !py-3">{t('质疑！', 'Challenge!')}</button><button disabled={passed} onClick={() => send({ a: 'pass' })} className="btn bg-white/20 !py-3">{passed ? '✓' : t('相信他', 'Let it go')}</button></div></div>}

      {u.phase === 'lose' && u.lose === me_ && <div className="rounded-2xl bg-amber-400/20 border-2 border-amber-300 p-3"><div className="text-center cute text-lg mb-2">{t('选择一张牌弃掉', 'Choose a card to lose')}</div><div className="flex gap-3 justify-center">{m.cards.map((k, i) => !k.dead && <button key={i} onClick={() => send({ a: 'lose', i })}><CardFace c={k.c} /></button>)}</div></div>}
      {u.phase === 'lose' && u.lose !== me_ && <div className="text-center opacity-80">{nm(u.lose)} {t('正在选择弃牌…', 'is choosing a card to lose…')}</div>}

      {u.phase === 'exchange' && m.exch && <div className="rounded-2xl bg-amber-400/20 border-2 border-amber-300 p-3"><div className="text-center cute text-lg mb-2">{t(`保留 ${m.exch.keep} 张`, `Keep ${m.exch.keep}`)}</div><div className="flex gap-2 justify-center flex-wrap">{m.exch.options.map((c, i) => <button key={i} onClick={() => setKeep(keep.includes(i) ? keep.filter((x) => x !== i) : [...keep, i])} className={keep.includes(i) ? 'ring-4 ring-amber-300 rounded-lg' : ''}><CardFace c={c} /></button>)}</div><button disabled={keep.length !== m.exch.keep} onClick={() => send({ a: 'keep', idx: keep })} className="btn bg-emerald-500 w-full mt-2 !py-2">{t('确认', 'Confirm')}</button></div>}
      {u.phase === 'exchange' && !m.exch && <div className="text-center opacity-80">{nm(u.exch)} {t('正在换牌…', 'is exchanging…')}</div>}
      {u.phase === 'over' && <div className="rounded-2xl bg-amber-400/20 border-4 border-amber-400 p-3 text-center cute text-2xl text-amber-300 pop">🏆 {nm(u.winner)}</div>}
      <div className="text-xs opacity-70">{u.order.map((p) => `$<Avatar a={by[p]?.avatar} size="1.3em" />🪙${u.coins[p]}${u.alive.includes(p) ? '' : '💀'}`).join('  ')}</div>
    </div>
  )
}
const logLine = (l, by, name, t) => {
  const n = (p) => `${by[p]?.avatar || ''}${name(p)}`
  if (l.ev === 'act') return `${n(l.pid)} ${t(...AN[l.a])}${l.target ? ' → ' + n(l.target) : ''}`
  if (l.ev === 'block') return `🛡️ ${n(l.pid)} ${t('用', 'as')} ${N[l.c][2]}${t(N[l.c][0], N[l.c][1])} ${t('阻挡', 'blocks')}`
  if (l.ev === 'challenge') return `❗ ${n(l.pid)} ${t('质疑', 'challenged')} ${n(l.target)} → ${l.ok ? t('他有牌！质疑者输', 'had it! challenger loses') : t('他在吹牛！', 'was bluffing!')}`
  if (l.ev === 'lost') return `💀 ${n(l.pid)} ${t('失去', 'lost')} ${N[l.c][2]}${t(N[l.c][0], N[l.c][1])}`
  return ''
}
export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), ac = u.act
  const win = { challenge: t('质疑窗口：有人想质疑吗？', 'Challenge window!'), block: t('阻挡窗口', 'Block window'), challengeblock: t('质疑这次阻挡吗？', 'Challenge the block?'), lose: t('选择弃牌', 'Choosing a card to lose'), exchange: t('换牌中', 'Exchanging'), action: t('选择行动', 'Choosing an action'), over: '' }[u.phase]
  return <>
    <div className="absolute cute text-3xl" style={{ left: 40, top: 70 }}>🗡️ {u.turn ? `$<Avatar a={by[u.turn]?.avatar} size="1.3em" /> ${name(u.turn)}` : ''} · {win}</div>
    <div className="absolute cute text-3xl text-amber-300" style={{ left: 700, top: 70 }}>{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</div>
    <div className="absolute grid grid-cols-4 gap-3" style={{ left: 40, width: 860, top: 125 }}>
      {u.order.map((id) => <div key={id} className={`rounded-3xl p-2 text-center border-4 ${u.turn === id ? 'border-amber-300 bg-amber-300/15' : 'border-white/20 bg-white/10'} ${!u.alive.includes(id) ? 'opacity-50' : ''} ${ac && (ac.target === id) && u.phase !== 'action' ? 'ring-4 ring-rose-400' : ''}`}>
        <div className="text-4xl"><Avatar a={by[id]?.avatar} size="1.3em" /></div><div className="font-bold truncate text-sm">{by[id]?.name}</div>
        <div className="cute text-2xl text-amber-300">🪙 {u.coins[id]}</div>
        <div className="flex gap-1 justify-center mt-1">{u.cards[id].map((k, i) => <div key={i} className={`w-9 h-12 rounded-md flex items-center justify-center text-lg ${k.c ? (k.dead ? 'bg-black/50 border border-rose-500/60' : 'bg-white') : 'bg-indigo-900 border border-white/30'}`}>{k.c ? N[k.c][2] : '🂠'}</div>)}</div>
        {u.phase !== 'action' && u.phase !== 'lose' && u.phase !== 'exchange' && u.phase !== 'over' && ac && ac.actor !== id && u.alive.includes(id) && <div className="text-xs mt-1">{u.passed.includes(id) ? '✓' : '🤔'}</div>}
      </div>)}
    </div>
    {ac && u.phase !== 'action' && u.phase !== 'over' && <div className="absolute text-center cute text-3xl pop" style={{ left: 40, width: 860, top: 470 }}><Avatar a={by[ac.actor]?.avatar} size="1.3em" />{name(ac.actor)} → {t(...AN[ac.a])}{ac.target && <> → <Avatar a={by[ac.target]?.avatar} size="1.3em" />{name(ac.target)}</>}{u.block && <div className="text-sky-300 mt-1">🛡️ {name(u.block.by)} {t('声称', 'claims')} {N[u.block.claim][2]}{t(N[u.block.claim][0], N[u.block.claim][1])}</div>}</div>}
    {u.phase === 'over' && <div className="absolute cute text-6xl text-amber-300 text-center pop" style={{ left: 40, width: 860, top: 470 }}>🏆 <Avatar a={by[u.winner]?.avatar} size="1.3em" />{name(u.winner)}</div>}
    <TVPanel>
      <div className="cute text-2xl mb-2">📜 {t('战况', 'Log')}</div>
      <div className="text-base flex flex-col gap-2">{[...u.log].reverse().map((l, i) => <div key={i} className={i === 0 ? '' : 'opacity-70'}>{logLine(l, by, name, t)}</div>)}</div>
    </TVPanel>
  </>
}
