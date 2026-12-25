import { useEffect, useRef } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, Who, R, TVPanel } from '../ui'
import { say } from '../../utils/voiceModerator'
import * as E from './engine'
import Board, { Die, COL, COLOR_NAME, CRANE } from './Board'
import { Sprite } from '../../components/art/Art'

export const id = 'ludo', icon = '✈️', zh = '妖灵飞行棋', en = 'Spirit Flying Chess', min = 2, max = 4
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

export function Settings({ settings, set }) {
  const s = { ...E.defaults, ...settings }
  const Btn = ({ on, onClick, children }) => <button onClick={onClick} className={`flex-1 rounded-xl py-2 px-1 font-black text-sm ${on ? 'bg-amber-400 text-[#24292e]' : 'bg-white/15'}`}>{children}</button>
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">起飞点数 / Take off on</div>
      <div className="flex gap-2"><Btn on={s.takeoff === '56'} onClick={() => set({ takeoff: '56' })}>5 / 6</Btn><Btn on={s.takeoff === '6'} onClick={() => set({ takeoff: '6' })}>只限 6 (6 only)</Btn></div>
      <div className="font-bold">几架到家获胜 / Planes home to win</div>
      <div className="flex gap-2">{[2, 4].map((n) => <Btn key={n} on={s.goal === n} onClick={() => set({ goal: n })}>{n}</Btn>)}</div>
    </div>
  )
}

export function Rules({ big }) {
  return (
    <div className={`flex flex-col ${big ? 'text-xl gap-3' : 'text-base gap-3'}`}>
      <R k="目标 Goal">最先让 2 架（或 4 架，看设置）飞机到达终点的人获胜。 / First to bring 2 planes home (or 4, per settings) wins.</R>
      <R k="起飞 Take off">掷出 5 或 6（可设为只限 6）才能起飞。掷出 6 再掷一次；连续三个 6，本回合走过的飞机回机场。 / Roll 5 or 6 (or 6 only) to take off. A 6 rolls again; three in a row sends the planes you moved back.</R>
      <R k="跳格 Jump">停在自己颜色的格子，向前跳到下一个同色格。停在虚线起点可沿航线直飞。 / Land on your colour to hop to the next one; land on the dashed line to fly across.</R>
      <R k="撞机 Knock">停到别人飞机所在的格子，把对方撞回机场。 / Land on a rival plane to send it back to its airfield.</R>
      <R k="到家 Home">终点需要正好的点数，多出的步数会倒退。 / Home needs an exact roll; extra steps bounce back.</R>
    </div>
  )
}

function message(u, t, name) {
  if (u.phase === 'over') return t('飞行结束！', 'Game over!')
  if (u.note === 'triple') return t('三个六！打回老家', 'Three sixes! Back to base')
  if (u.note === 'none') return u.die === 6 ? t('走不了，再掷一次', 'No move — roll again') : t('没有能走的飞机', 'No plane can move')
  if (u.phase === 'move') return t('选一架飞机', 'Pick a plane')
  return u.streak ? t('六！再掷一次', 'A six! Roll again') : t('掷骰子吧', 'Roll the die')
}

const Icon = ({ n }) => <Sprite name={n} size="1.5em" style={{ display: 'inline-block', verticalAlign: '-0.3em' }} />
const PLACE = (p, t) => (p < 0 ? t('在机场', 'At the airfield') : p === 0 ? t('起飞点', 'Take-off spot') : p === 56 ? <><Icon n="lu-flag" /> {t('已到家', 'Home')}</> : p > 50 ? t(`终点跑道 差${56 - p}`, `Home lane, ${56 - p} left`) : t(`航线上 差${56 - p}`, `Flying, ${56 - p} left`))

function hints(v, t, crane) {
  const out = []
  const add = (icon, label) => out.push(<span key={label} className="whitespace-nowrap mr-1"><Icon n={icon} /> {label}</span>)
  if (v.takeoff) add('lu-ribbon', t('起飞', 'Take off'))
  if (v.to === 56) add('lu-flag', t('到家！', 'Home!'))
  if (v.knock) add('lu-burst', t(`撞回 ${v.knock} 架`, `Knock ${v.knock}`))
  if (v.flew) add(crane, t('走航线', 'Fly'))
  else if (v.jumped) add(crane, t('跳格', 'Jump'))
  if (v.bounced) out.push(<span key="b">↩️ {t('倒退', 'Bounce')}</span>)
  return out.length ? out : t('前进', 'Move')
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), mine = me.pid, c = u.color[mine]
  const winner = u.winner
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <div className="flex justify-between items-center font-black text-sm">
        <span className="inline-flex items-center gap-1"><span style={{ width: 16, height: 16, borderRadius: 99, background: COL[c], border: '2px solid #fff', display: 'inline-block' }} />{t(`${COLOR_NAME[c][0]}方`, COLOR_NAME[c][1])}</span>
        <span><Icon n="lu-flag" /> {u.scores[mine]}/{u.rules.goal}</span>
        <span className="text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span>
      </div>

      {u.phase === 'over' ? <div className="rounded-2xl bg-white/10 p-3 text-center pop">
        <div className="cute text-3xl">{winner === mine ? t('🏆 你赢啦！', '🏆 You win!') : <>🏆 <Who p={by[winner]} /></>}</div>
      </div> : <>
        <div className="text-center font-black">
          {m.mine ? <span className="cute text-xl text-amber-300">{message(u, t)}</span> : <span className="opacity-80">{t('等待', 'Waiting for')} <Who p={by[u.turn]} /> · {message(u, t)}</span>}
        </div>
        <div className="flex items-center justify-center gap-3">
          <Die n={u.die} roll={u.rollN} size={72} />
          {m.mine && u.phase === 'roll' && <button onClick={() => send({ a: 'roll' })} className="btn bg-rose-500 flex-1 !py-5 !text-2xl"><Icon n="lu-dice" /> {t('掷骰子', 'Roll')}</button>}
        </div>
        {m.mine && u.phase === 'move' && <div className="grid grid-cols-2 gap-2">
          {[0, 1, 2, 3].map((i) => {
            const v = m.previews.find((x) => x.i === i)
            return (
              <button key={i} disabled={!v} onClick={() => send({ a: 'move', i })} className="rounded-2xl p-2 text-left font-black disabled:opacity-40" style={{ background: v ? '#fff1b8' : '#e8e2d0', color: '#24292e', border: '3px solid #24292e', minHeight: 62 }}>
                <div className="text-base"><Icon n={CRANE[c]} /> {i + 1} <span className="text-xs font-bold">{PLACE(u.tokens[mine][i], t)}</span></div>
                <div className="text-sm">{v ? hints(v, t, CRANE[c]) : '—'}</div>
              </button>
            )
          })}
        </div>}
      </>}

      <div className="mx-auto w-full" style={{ maxWidth: 360, aspectRatio: '1 / 1' }}>
        <Board u={u} by={by} me={mine} onToken={(i) => send({ a: 'move', i })} />
      </div>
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
      const who = name(e.pid)
      if (e.k === 'roll' && e.v === 6 && u.note !== 'triple') say('六！再来一次', 'A six! Roll again')
      else if (e.k === 'takeoff') say(`${who}起飞啦！`, `${who} takes off!`)
      else if (e.k === 'fly') say(`${who}走航线！`, `${who} takes the flight line!`)
      else if (e.k === 'knock') say(`${who}撞回了${e.victims.map(name).join('和')}！`, `${who} knocks back ${e.victims.map(name).join(' and ')}!`, { priority: 2 })
      else if (e.k === 'home') say(`${who}有一架飞机到家了！`, `${who} brings a plane home!`, { priority: 1 })
      else if (e.k === 'triple') say(`${who}连掷三个六，打回老家！`, `Three sixes! ${who}'s planes go back!`, { priority: 2 })
    }
  }, [u.events, u.note, name])
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), cur = u.phase === 'over' ? u.winner : u.turn
  useCalls(u, name)
  return (
    <>
      <div className="absolute no-outline" style={{ left: 22, top: 68, width: 640, height: 640, filter: 'drop-shadow(0 8px 10px rgba(0,0,0,.35))' }}>
        <Board u={u} by={by} names />
      </div>

      <div className="absolute flex flex-col items-center text-center gap-3" style={{ left: 672, top: 110, width: 248 }}>
        <div className="tvpanel w-full p-3 flex flex-col items-center" style={{ borderTop: `14px solid ${COL[u.color[cur]]}` }}>
          <Avatar a={by[cur]?.avatar} size={96} />
          <div className="cute text-3xl truncate w-full">{name(cur)}</div>
          <div className="text-lg font-black">{u.phase === 'over' ? t('🏆 获胜！', '🏆 wins!') : t(`${COLOR_NAME[u.color[cur]][0]}方回合`, `${COLOR_NAME[u.color[cur]][1]}'s turn`)}</div>
        </div>
        <Die n={u.die} roll={u.rollN} size={150} />
        <div className="cute text-3xl text-amber-300">{message(u, t)}</div>
        {u.deadline && u.phase !== 'wait' && <div className="text-2xl font-black">⏱ {secs(u.deadline)}</div>}
      </div>

      <TVPanel>
        <div className="cute text-2xl"><Icon n="lu-red" /> {t('妖灵飞行棋', 'Spirit Flying Chess')}</div>
        <div className="text-base mb-2">{u.rules.takeoff === '6' ? t('掷 6 起飞', 'Take off on 6') : t('掷 5/6 起飞', 'Take off on 5/6')} · {t(`${u.rules.goal} 架到家获胜`, `${u.rules.goal} home wins`)}</div>
        {u.order.map((p) => (
          <div key={p} className="flex items-center gap-2 text-xl mb-2 rounded-2xl px-2 py-1" style={{ background: p === cur ? '#ffe9a8' : 'transparent', border: `3px solid ${COL[u.color[p]]}` }}>
            <Avatar a={by[p]?.avatar} size={44} />
            <b className="flex-1 truncate">{by[p]?.name}</b>
            <span className="whitespace-nowrap">{Array.from({ length: u.rules.goal }, (_, i) => <span key={i} style={{ display: 'inline-block', width: 18, height: 18, marginLeft: 3, borderRadius: 99, border: '2.5px solid #24292e', background: i < u.scores[p] ? COL[u.color[p]] : '#fff' }} />)}</span>
          </div>
        ))}
        <div className="text-base mt-3 leading-snug font-bold">
          <div><Icon n="lu-green" /> {t('踩到自己颜色：跳到下一个同色格', 'Your colour: hop to the next one')}</div>
          <div><Icon n="lu-blue" /> {t('踩到虚线起点：直飞对面', 'Dashed line: fly across')}</div>
          <div><Icon n="lu-burst" /> {t('踩到别人：撞回机场', 'Land on a rival: send it home')}</div>
          <div><Icon n="lu-dice" /> {t('掷 6 再来，三个 6 受罚', '6 rolls again; three 6s punished')}</div>
        </div>
      </TVPanel>
    </>
  )
}
