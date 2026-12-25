import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, Who, R, TVPanel, Scores } from '../ui'
import { Sprite } from '../../components/art/Art'
import { say } from '../../utils/voiceModerator'
import * as E from './engine'

export const id = 'guessnum', icon = '🔢', zh = '猜号码', en = 'Guess the Number', min = 2, max = 12
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

export function Settings({ settings, set }) {
  const s = { ...E.defaults, ...settings }
  const Btn = ({ on, onClick, children }) => <button onClick={onClick} className={`flex-1 rounded-xl py-2 px-1 font-black text-sm ${on ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{children}</button>
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">玩法 / Mode</div>
      <div className="flex gap-2"><Btn on={s.mode === 'bomb'} onClick={() => set({ mode: 'bomb' })}>💣 数字炸弹<br />Number bomb</Btn><Btn on={s.mode === 'code'} onClick={() => set({ mode: 'code' })}>🔐 破译密码<br />1A2B</Btn></div>
      {s.mode === 'bomb'
        ? <><div className="font-bold">范围 / Range</div><div className="flex gap-2">{[100, 500, 1000].map((n) => <Btn key={n} on={s.max === n} onClick={() => set({ max: n })}>1–{n}</Btn>)}</div></>
        : <><div className="font-bold">位数 / Digits</div><div className="flex gap-2">{[3, 4].map((n) => <Btn key={n} on={s.digits === n} onClick={() => set({ digits: n })}>{n}</Btn>)}</div></>}
      <div className="font-bold">回合 / Rounds</div>
      <div className="flex gap-2">{[3, 5, 8].map((n) => <Btn key={n} on={s.rounds === n} onClick={() => set({ rounds: n })}>{n}</Btn>)}</div>
    </div>
  )
}

export function Rules({ big }) {
  return (
    <div className={`flex flex-col ${big ? 'text-2xl gap-4' : 'text-base gap-3'}`}>
      <R k="数字炸弹 Bomb">电脑藏一个数字，轮流猜。每猜一次范围缩小，猜中的人“爆炸”，其他人各得 1 分。 / A hidden number; take turns. The range closes in; whoever hits it explodes and everyone else scores 1.</R>
      <R k="破译密码 Code">猜不重复的 3 或 4 位数。A＝数字和位置都对，B＝数字对位置错。先猜中得 3 分。 / Guess a code with no repeated digits. A = right digit, right place; B = right digit, wrong place. First to crack it scores 3.</R>
      <R k="时间 Time">每次 30 秒。 / 30 seconds a turn.</R>
    </div>
  )
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [v, setV] = useState('')
  const key = `${u.round}-${u.used}`
  const [k0, setK0] = useState(key)
  if (k0 !== key) { setK0(key); setV('') }
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players)
  const bomb = u.mode === 'bomb', len = bomb ? String(u.max).length : u.digits
  const ok = bomb ? v !== '' && Number(v) > u.lo && Number(v) < u.hi : v.length === u.digits
  const press = (d) => { if (v.length < len && (bomb || !v.includes(d))) setV(v === '0' && bomb ? d : v + d) }
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="flex justify-between font-black text-sm"><span>{t(`第 ${u.round}/${u.rounds} 回合`, `Round ${u.round}/${u.rounds}`)}</span><span className="text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span><span>⭐ {u.scores[me.pid]}</span></div>
      {u.phase === 'play' && (m.mine ? <div className="cute text-2xl text-center text-amber-300 pop">{t('轮到你猜！', 'Your guess!')}</div> : <div className="text-center opacity-80">{t('等待', 'Waiting for')} <Who p={by[u.turn]} />…</div>)}
      {bomb && u.phase === 'play' && <div className="rounded-2xl bg-white/10 p-3 text-center cute text-3xl">{u.lo + 1} ~ {u.hi - 1}</div>}
      {(u.phase === 'reveal' || u.phase === 'over') && u.result && <div className="rounded-2xl bg-amber-400/20 border-4 border-amber-400 p-3 text-center pop">
        <Sprite name={bomb ? 'gn-boom' : u.result.pid ? 'gn-chest-open' : 'gn-chest'} size={120} />
        <div className="cute text-4xl">{u.result.secret}</div>
        <div className="cute text-xl">{u.result.pid ? <><Who p={by[u.result.pid]} /> {bomb ? t('踩雷了！', 'hit the bomb!') : t('破译成功！', 'cracked it!')}</> : t('没人猜中', 'Nobody got it')}</div>
        {u.phase === 'reveal' && me.pid === pub.hostId && <button onClick={() => send({ a: 'next' })} className="btn bg-emerald-500 !py-2 mt-2 w-full">{t('下一回合', 'Next round')}</button>}
      </div>}
      {!bomb && u.history.length > 0 && <div className="rounded-2xl bg-white/10 p-2 text-sm max-h-40 overflow-auto">{[...u.history].reverse().map((h) => <div key={h.seq} className="flex items-center gap-2"><Avatar a={by[h.pid]?.avatar} size={22} /><b className="tracking-widest flex-1">{h.g ?? t('超时', 'timed out')}</b>{h.g && <b>{h.a}A {h.b}B</b>}</div>)}</div>}
      {u.phase === 'play' && <div className="flex-1 min-h-0 flex items-center justify-center">
        <Sprite name={!m.mine ? 'gn-fox' : bomb ? 'gn-bomb' : 'gn-lock'} size={150} style={{ maxHeight: '100%' }} />
      </div>}
      {u.phase === 'play' && m.mine && <div className="flex flex-col gap-2">
        <div className="rounded-2xl bg-white/10 py-2 text-center cute text-4xl tracking-widest min-h-14">{v || '·'}</div>
        <div className="grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => <button key={d} disabled={!bomb && v.includes(d)} onClick={() => press(d)} className="btn bg-white/20 !py-3 !text-2xl">{d}</button>)}
          <button onClick={() => setV(v.slice(0, -1))} className="btn bg-white/20 !py-3">⌫</button>
          <button disabled={!bomb && v.includes('0')} onClick={() => press('0')} className="btn bg-white/20 !py-3 !text-2xl">0</button>
          <button disabled={!ok} onClick={() => send({ a: 'guess', v: bomb ? Number(v) : v })} className="btn bg-emerald-500 !py-3">{t('猜！', 'Guess!')}</button>
        </div>
      </div>}
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), bomb = u.mode === 'bomb', r = u.result
  const last = u.history.at(-1)
  const seen = useRef(last?.seq || 0)
  useEffect(() => {
    if (!last || last.seq <= seen.current) return
    seen.current = last.seq
    if (u.phase !== 'play') return
    if (bomb) say(`${last.g}！范围 ${u.lo + 1} 到 ${u.hi - 1}`, `${last.g}! Between ${u.lo + 1} and ${u.hi - 1}`)
    else if (last.g) say(`${last.a} A ${last.b} B`, `${last.a} A, ${last.b} B`)
  }, [last?.seq]) // eslint-disable-line
  useEffect(() => { if (r) say(r.pid ? `${name(r.pid)}，${bomb ? '爆炸啦！' : '破译成功！'}` : '没有人猜中', r.pid ? `${name(r.pid)} ${bomb ? 'hit the bomb!' : 'cracked the code!'}` : 'Nobody got it', { priority: 1 }) }, [!!r]) // eslint-disable-line
  return (
    <>
      <Sprite name="gn-fox" size={190} className="absolute" style={{ left: 250, top: 510 }} />
      <Sprite name={r && u.phase !== 'play' ? (bomb ? 'gn-boom' : r.pid ? 'gn-unlock' : 'gn-lock') : bomb ? 'gn-bomb' : 'gn-lock'} size={r && u.phase !== 'play' ? 230 : 180} className="absolute pop" style={{ left: 100, top: 300 }} />
      <Sprite name={!bomb && r?.pid && u.phase !== 'play' ? 'gn-chest-open' : 'gn-chest'} size={170} className="absolute" style={{ left: 750, top: 540 }} />
      <div className="absolute flex flex-col items-center text-center gap-3" style={{ left: 390, top: 110, width: 530, height: 590 }}>
        <div className="cute text-3xl">{t(`第 ${u.round}/${u.rounds} 回合`, `Round ${u.round}/${u.rounds}`)} · {bomb ? t('数字炸弹', 'Number bomb') : t(`破译 ${u.digits} 位密码`, `Crack the ${u.digits}-digit code`)}</div>
        {u.phase === 'play' && <div className="cute text-3xl text-amber-300"><Avatar a={by[u.turn]?.avatar} size={60} /> {t(`${name(u.turn)} 来猜`, `${name(u.turn)} is guessing`)} ⏱ {secs(u.deadline)}</div>}
        {r && u.phase !== 'play' ? <div className="tvpanel pop px-10 py-6">
          <div className="cute" style={{ fontSize: 130, lineHeight: 1.1, color: '#c4303c' }}>{r.secret}</div>
          <div className="cute text-3xl">{r.pid ? <><Avatar a={by[r.pid]?.avatar} size={56} /> {name(r.pid)} {bomb ? t('踩雷！其他人 +1', 'hit it! Others +1') : t('破译成功 +3', 'cracked it +3')}</> : t('没人猜中', 'Nobody got it')}</div>
        </div> : bomb ? <>
          <div className="tvpanel px-10 py-6 mt-4"><div className="cute whitespace-nowrap" style={{ fontSize: u.max > 100 ? 92 : 130, lineHeight: 1.1 }}>{u.lo + 1} ~ {u.hi - 1}</div></div>
          <div className="flex flex-wrap justify-center gap-3 mt-2">{u.history.slice(-8).map((h) => <div key={h.seq} className="tvpanel flex items-center gap-2 px-3 py-1"><Avatar a={by[h.pid]?.avatar} size={40} /><b className="text-3xl">{h.g}</b></div>)}</div>
        </> : <div className="tvpanel px-6 py-3 w-[500px]">
          {u.history.length === 0 && <div className="text-3xl py-10">{t('手机上输入数字开始猜', 'Type a guess on your phone')}</div>}
          {u.history.slice(-9).map((h) => <div key={h.seq} className="flex items-center gap-4 text-3xl py-0.5"><Avatar a={by[h.pid]?.avatar} size={40} /><b className="flex-1 text-left tracking-[0.3em]">{h.g ?? t('超时', 'timed out')}</b>{h.g && <b><span style={{ color: '#1f7a4d' }}>{h.a}A</span> <span style={{ color: '#a8540a' }}>{h.b}B</span></b>}</div>)}
        </div>}
      </div>
      <TVPanel><Scores order={u.order} scores={u.scores} players={v.players} tv /></TVPanel>
    </>
  )
}
