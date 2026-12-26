import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, Who, R, RulesBox, TVPanel, PlayerGrid } from '../ui'
import { say } from '../../utils/voiceModerator'
import * as E from './engine'
import { ART as asset, Sprite } from '../../components/art/Art'

export const id = 'letter', icon = '💌', zh = '妖灵密信', en = 'Spirit Letter', min = 2, max = 6
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

const INK = '#24292e'
const BG = { 1: '#ffe0a3', 2: '#d9f29b', 3: '#d5d9df', 4: '#ffc9de', 5: '#ffc79a', 6: '#bfe4f5', 7: '#d9cbf7', 8: '#ffb4a8' }

// ---- role pictures (painted lt-* sprites) ----
const ART = Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((v) => [v, <image key={v} href={asset(`sprites/lt-${v}.webp`)} width="100" height="100" preserveAspectRatio="xMidYMid meet" />]))
export const Art = ({ v, size }) => <svg viewBox="0 0 100 100" width={size} height={size} style={{ overflow: 'visible' }}>{ART[v]}</svg>

export function CardFace({ v, t, w = 120, tip, sel }) {
  const c = E.ROLES[v]
  return (
    <span className="no-outline relative inline-flex flex-col items-center gap-1 font-black select-none" style={{ width: w, minHeight: w * 1.36, flexShrink: 0, boxSizing: 'border-box', borderRadius: w * 0.11, background: BG[v], border: `3px solid ${sel ? '#f59e0b' : INK}`, boxShadow: sel ? '0 0 0 4px #f59e0b' : '0 3px 6px rgba(0,0,0,.35)', color: INK, textShadow: 'none', padding: `${w * 0.06}px ${w * 0.05}px` }}>
      <span className="cute absolute" style={{ left: w * 0.08, top: w * 0.03, fontSize: w * 0.24, lineHeight: 1 }}>{v}</span>
      <span style={{ marginTop: w * 0.14, lineHeight: 0 }}><Art v={v} size={w * 0.62} /></span>
      <span className="text-center" style={{ fontSize: Math.max(12, w * 0.13), lineHeight: 1.1 }}>{t(c.zh, c.en)}</span>
      {tip && <span className="text-center" style={{ fontSize: 12, lineHeight: 1.25, fontWeight: 700 }}>{t(...c.tip)}</span>}
    </span>
  )
}

// small chip used in discard histories
function Chip({ v, w = 40 }) {
  return (
    <span className="no-outline relative inline-flex flex-col items-center justify-end" style={{ width: w, height: w * 1.3, boxSizing: 'border-box', borderRadius: w * 0.16, background: BG[v], border: `2px solid ${INK}`, color: INK, textShadow: 'none' }}>
      <b className="cute absolute" style={{ left: 3, top: 0, fontSize: w * 0.34, lineHeight: 1.1 }}>{v}</b>
      <Art v={v} size={w * 0.72} />
    </span>
  )
}

export function Settings({ settings, set }) {
  const s = { ...E.defaults, ...settings }
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">胜利信物数 / Tokens to win</div>
      <div className="flex gap-2">{[0, 3, 4, 5, 7].map((n) => <button key={n} onClick={() => set({ target: n })} className={`flex-1 rounded-xl py-2 px-1 font-black text-sm ${s.target === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n || '自动 Auto'}</button>)}</div>
    </div>
  )
}

export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="目标 Goal">赢下回合拿信物，先集齐目标数量者胜。 / Win rounds for tokens; first to the target wins.</R>
    <R k="回合 Turn">手里 1 张，抽 1 张，打出其中 1 张并发动效果。到目标分数且单独领先才算赢，并列第一就继续打。 / Hold one, draw one, play one and use its power. To win you must reach the target and be alone in front; a tie for first plays on.</R>
    <R k="结束 Round">只剩一人，或牌堆抽完时点数最大者胜。 / Last one in wins, or the highest card when the deck runs out.</R>
    <R k="角色 Roles">1 铃铛精猜身份 · 2 萤火偷看 · 3 石敢当比大小 · 4 荷叶仙保护 · 5 风狸弃牌重抽 · 6 镜妖换牌 · 7 月姬（遇 5、6 必须打出）· 8 灵主（弃掉即出局）。 / 1 Bell Sprite guesses, 2 Firefly peeks, 3 Stone Guard compares, 4 Lotus Fairy protects, 5 Gale Fox forces a redraw, 6 Mirror Imp swaps, 7 Moon Maiden (must play with 5 or 6), 8 Spirit Heart (discard it and you are out).</R>
  </RulesBox>
}

function NoteBox({ note, by, t }) {
  const who = <Who p={by[note.who]} />
  const role = (v) => <b>{v} {t(E.ROLES[v]?.zh, E.ROLES[v]?.en)}</b>
  return (
    <div className="rounded-2xl bg-white/10 p-2 text-center text-sm">
      {note.t === 'peek' && <>👀 {t('你看到', 'You saw')} {who} {t('手里是', 'holding')} {role(note.v)}</>}
      {note.t === 'duel' && <>⚔️ {t('比大小：你的', 'Compare: your')} {role(note.mine)} vs {who} {role(note.v)}</>}
      {note.t === 'swap' && <>🔁 {t('换牌：你给了', 'Swap: you gave')} {who} {role(note.mine)}{t('，拿到', ' and got')} {role(note.v)}</>}
    </div>
  )
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [sel, setSel] = useState(null)
  const [to, setTo] = useState(null)
  const [guess, setGuess] = useState(null)
  const key = u ? `${u.round}-${u.turn}-${u.seq}` : ''
  const [k0, setK0] = useState(key)
  if (k0 !== key) { setK0(key); setSel(null); setTo(null); setGuess(null) }
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), mePid = me.pid
  const v = sel == null ? null : m.hand[sel]
  const can = (v && m.targets[v]) || []
  const blocked = (x) => m.must7 && x !== 7
  const wantTarget = v != null && can.length > 0
  const shut = u.order.filter((x) => !can.includes(x))
  const pickable = v === 5 ? u.order : u.order.filter((x) => x !== mePid)
  const ready = v != null && (!wantTarget || (to && (v !== 1 || guess)))
  const go = () => send({ a: 'play', v, ...(to ? { to } : {}), ...(v === 1 && to ? { guess } : {}) })
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="flex justify-between items-center font-black text-sm">
        <span>{t(`第 ${u.round} 局`, `Round ${u.round}`)}</span>
        <span>🂠 {u.deckCount}</span>
        <span>💌 {u.scores[mePid]}/{u.target}</span>
        <span className="text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span>
      </div>
      <div className="flex flex-wrap justify-center gap-2 text-xs">
        {u.order.map((x) => <span key={x} className="inline-flex items-center gap-1" style={{ opacity: u.out[x] ? 0.45 : 1, borderBottom: u.turn === x ? '3px solid #f6c667' : '3px solid transparent' }}><Avatar a={by[x]?.avatar} size={28} />{u.out[x] ? '✖' : u.safe[x] ? '🛡️' : ''}💌{u.scores[x]}</span>)}
      </div>

      {u.phase === 'play' && (m.mine ? <div className="cute text-xl text-center text-amber-300 pop">{t('轮到你了！选一张打出', 'Your turn! Play one card')}</div> : <div className="text-center opacity-80">{t('等待', 'Waiting for')} <Who p={by[u.turn]} />…</div>)}
      {m.out && u.phase === 'play' && <div className="text-center">{t('本局你出局了，下一局再来', 'You are out until the next round')}</div>}
      {m.safe && u.phase === 'play' && <div className="text-center">🛡️ {t('你正受荷叶保护', 'The lotus is protecting you')}</div>}
      {m.must7 && <div className="text-center text-amber-300">{t('手上有 5 或 6，必须打出月姬', 'You hold a 5 or 6: you must play the Moon Maiden')}</div>}

      {u.result && <div className="rounded-2xl bg-amber-400/20 border-4 border-amber-400 p-3 text-center pop">
        <div className="cute text-2xl">{u.phase === 'over' ? '🏆 ' : ''}{(u.phase === 'over' ? [u.result.champ] : u.result.winners).map((x) => <Who key={x} p={by[x]} />)} {u.phase === 'over' ? t('赢得比赛！', 'wins the match!') : t('赢下本局！', 'takes the round!')}</div>
        {u.phase === 'result' && mePid === pub.hostId && <button onClick={() => send({ a: 'next' })} className="btn bg-emerald-500 !py-2 mt-2 w-full">{t('下一局', 'Next round')}</button>}
      </div>}

      {m.note && <NoteBox note={m.note} by={by} t={t} />}

      <div className="flex justify-center gap-3 pt-1 items-stretch">
        {m.hand.map((c, i) => <button key={i} disabled={!m.mine || blocked(c)} onClick={() => { setSel(i); setTo(null); setGuess(null) }} className="flex" style={{ opacity: blocked(c) ? 0.45 : 1 }}><CardFace v={c} t={t} w={150} tip sel={sel === i} /></button>)}
      </div>

      {m.mine && v != null && <div className="flex flex-col gap-2">
        {wantTarget && <>
          <div className="text-center font-black">{t('选一个目标', 'Pick a player')}</div>
          <PlayerGrid players={pub.players} ids={pickable} skip={shut} picked={to} cols={3} onPick={(x) => (v === 1 ? setTo(x) : send({ a: 'play', v, to: x }))} />
        </>}
        {v === 1 && to && <>
          <div className="text-center font-black">{t('猜对方是谁？点一下再确认', 'Guess their role, then confirm')}</div>
          <div className="grid grid-cols-4 gap-2">{[2, 3, 4, 5, 6, 7, 8].map((g) => <button key={g} onClick={() => setGuess(g)} className={`rounded-xl py-2 px-1 font-black text-xs ${guess === g ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}><div className="cute text-xl">{g}</div>{t(E.ROLES[g].zh, E.ROLES[g].en)}</button>)}</div>
        </>}
        {!wantTarget && [1, 2, 3, 5, 6].includes(v) && <div className="text-center text-sm opacity-80">{t('没有可选目标，打出后无效果', 'No one can be targeted: no effect')}</div>}
        {(!wantTarget || v === 1) && <button disabled={!ready} onClick={go} className="btn bg-emerald-500 w-full">{v === 8 ? t('打出（你会出局！）', 'Play it (you will be out!)') : t('打出', 'Play')}</button>}
      </div>}

      <details className="mt-auto rounded-2xl bg-white/10 p-2 text-sm">
        <summary className="font-black">📖 {t('角色一览', 'All roles')}</summary>
        {E.VALUES.map((x) => <div key={x} className="flex gap-2 items-center py-1"><Chip v={x} w={30} /><div className="flex-1"><b>{t(E.ROLES[x].zh, E.ROLES[x].en)}</b> ×{E.copies(u.order.length)[x - 1]} · {t(...E.ROLES[x].tip)}</div></div>)}
      </details>
    </div>
  )
}

// ---- TV ----
function eventText(e, name, t) {
  const who = e.pid ? name(e.pid) : '', to = e.to ? name(e.to) : ''
  const role = (v) => t(E.ROLES[v].zh, E.ROLES[v].en)
  const text = {
    deal: () => t(`第 ${e.round} 局开始`, `Round ${e.round}`),
    play: () => t(`${who} 打出 ${role(e.v)}${to ? ` → ${to}` : ''}${e.guess ? `，猜${role(e.guess)}` : ''}`, `${who} played ${role(e.v)}${to ? ` → ${to}` : ''}${e.guess ? `, guessing ${role(e.guess)}` : ''}`),
    hit: () => t(`猜中了！`, `Good guess!`),
    miss: () => t(`${to} 摇摇头：没猜中`, `${to}: wrong guess`),
    tie: () => t(`${who} 和 ${to} 打平`, `${who} and ${to} tie`),
    drop: () => t(`${who} 弃掉 ${role(e.v)}`, `${who} discards ${role(e.v)}`),
    out: () => t(`✖ ${who} 出局`, `✖ ${who} is out`),
    round: () => t(`💌 ${who} 赢下本局`, `💌 ${who} takes the round`),
    win: () => t(`🏆 ${who} 赢得比赛`, `🏆 ${who} wins`),
  }[e.k]
  return text ? text() : ''
}

function useCalls(u, name) {
  const last = useRef(u.events.at(-1)?.seq || 0)
  useEffect(() => {
    for (const e of u.events) {
      if (e.seq <= last.current) continue
      last.current = e.seq
      const who = e.pid ? name(e.pid) : ''
      if (e.k === 'play') say(`${who}打出${E.ROLES[e.v].zh}${e.guess ? `，猜${E.ROLES[e.guess].zh}` : ''}`, `${who} plays ${E.ROLES[e.v].en}${e.guess ? `, guessing ${E.ROLES[e.guess].en}` : ''}`)
      else if (e.k === 'hit') say('猜中了！', 'Spot on!', { priority: 1 })
      else if (e.k === 'miss') say('没猜中', 'Wrong guess')
      else if (e.k === 'out') say(`${who}出局了`, `${who} is out`, { priority: 1 })
      else if (e.k === 'round') say(`${who}赢下本局`, `${who} takes the round`, { priority: 2 })
      else if (e.k === 'win') say(`${who}赢得比赛！`, `${who} wins the match!`, { priority: 2 })
    }
  }, [u.events, name])
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), r = u.result
  useCalls(u, name)
  const recent = u.events.slice(-3)
  return (
    <>
      <div className="absolute grid grid-cols-3 gap-3" style={{ left: 30, width: 880, top: 74 }}>
        {u.order.map((p) => {
          const out = u.out[p], turn = u.turn === p, won = r?.winners.includes(p)
          return (
            <div key={p} className="tvpanel p-2 flex flex-col gap-1" style={{ height: 190, boxSizing: 'border-box', overflow: 'hidden', outline: won || turn ? '6px solid #f6a81f' : 'none', opacity: out ? 0.6 : 1 }}>
              <div className="flex items-center gap-2">
                <span style={{ filter: out ? 'grayscale(1)' : 'none' }}><Avatar a={by[p]?.avatar} size={50} /></span>
                <div className="min-w-0 flex-1 leading-tight">
                  <div className="font-black text-lg truncate">{by[p]?.name}</div>
                  <div className="font-black text-sm">{out ? t('✖ 出局', '✖ Out') : u.safe[p] ? t('🛡️ 保护中', '🛡️ Protected') : turn ? `${t('出牌中', 'Playing')} ⏱ ${secs(u.deadline)}` : t('在场', 'In')}</div>
                </div>
                <div className="font-black text-lg">💌{u.scores[p]}</div>
              </div>
              <div className="flex flex-wrap gap-1 items-center">
                {u.discards[p].map((c, i) => <Chip key={i} v={c} w={u.discards[p].length > 6 ? 30 : 38} />)}
                {r?.hands[p] != null && <span className="inline-flex items-center gap-1 pop"><b className="text-sm">{t('手牌', 'Held')}</b><Chip v={r.hands[p]} w={46} /></span>}
              </div>
            </div>
          )
        })}
      </div>

      <div className="absolute flex items-center gap-4" style={{ left: 30, width: 880, top: 500, height: 200 }}>
        <div className="flex flex-col items-center gap-1" style={{ width: 150 }}>
          <span className="no-outline inline-flex items-center justify-center" style={{ width: 100, height: 134, borderRadius: 14, background: '#7a2f4a', border: `3px solid ${INK}`, boxShadow: '6px 6px 0 #4d1d30' }}><Sprite name="lt-back" size={86} /></span>
          <div className="cute text-2xl">{t(`牌堆 ${u.deckCount}`, `Deck ${u.deckCount}`)}</div>
        </div>
        <div className="flex-1 flex flex-col items-center text-center gap-1">
          <div className={`cute ${u.phase === 'over' ? 'text-5xl text-amber-300' : 'text-3xl'}`}>
            {u.phase === 'play' ? <>{t('轮到', 'Turn:')} {name(u.turn)}</> : <>{u.phase === 'over' ? '🏆 ' : '💌 '}{(u.phase === 'over' ? [r.champ] : r.winners).map(name).join(t('、', ' & '))} {u.phase === 'over' ? t('赢得比赛！', 'wins the match!') : t('赢下本局！', 'takes the round!')}</>}
          </div>
          {recent.map((e, i) => <div key={e.seq} className={i === recent.length - 1 ? 'text-2xl font-black pop' : 'text-lg'} style={{ opacity: i === recent.length - 1 ? 1 : 0.7 }}>{eventText(e, name, t)}</div>)}
        </div>
        {u.faceUp.length > 0 && <div className="flex flex-col items-center gap-1"><div className="flex gap-1">{u.faceUp.map((c, i) => <Chip key={i} v={c} w={44} />)}</div><div className="text-base">{t('公开移出', 'Removed')}</div></div>}
      </div>

      <TVPanel>
        <div className="cute text-2xl">💌 {t('妖灵密信', 'Spirit Letter')}</div>
        <div className="text-base mb-2">{t(`第 ${u.round} 局 · 先拿 ${u.target} 枚信物`, `Round ${u.round} · first to ${u.target}`)}</div>
        <div className="flex flex-col gap-1">
          {E.VALUES.map((x) => {
            const all = E.copies(u.order.length)[x - 1]
            const used = [...u.faceUp, ...u.order.flatMap((p) => u.discards[p])].filter((c) => c === x).length
            return (
              <div key={x} className="flex items-center gap-2" style={{ opacity: used >= all ? 0.4 : 1 }}>
                <Chip v={x} w={36} />
                <div className="flex-1 min-w-0 leading-tight"><div className="font-black text-base">{t(E.ROLES[x].zh, E.ROLES[x].en)}</div><div className="text-xs">{t(...E.ROLES[x].tip)}</div></div>
                <b className="text-base">{Math.max(0, all - used)}/{all}</b>
              </div>
            )
          })}
        </div>
      </TVPanel>
    </>
  )
}
