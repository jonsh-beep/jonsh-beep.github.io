import { Avatar } from '../../components/art/Avatars'
import { Sprite } from '../../components/art/Art'
import { byIdOf, Spectator, R, RulesBox } from '../ui'
import { INK, useModerator, Panel, Feed, PhoneHead, Note } from '../sixui'
import { secs } from '../ui'
import * as E from './engine'

export const id = 'istanbul', icon = '🐫', zh = '灵市跑商', en = 'Spirit Bazaar', min = 2, max = 5
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

const DOT = ['#e8564b', '#3f7fd6', '#3f9d5a', '#e8a22a', '#8b5cf6']
// painted icons (gd-*) sized to sit in a line of text
const Ic = ({ k, size = '1.35em', style }) => <Sprite name={`gd-${k}`} size={size} style={{ display: 'inline-block', verticalAlign: '-0.3em', ...style }} />
const goods = (g, cap) => E.GOODS.map((k) => <span key={k} className="whitespace-nowrap"><Ic k={k} />{g[k]}{cap ? `/${cap}` : ''}</span>)
const Ruby = ({ n, goal }) => <span className="whitespace-nowrap">{Array.from({ length: Math.max(n, goal) }, (_, i) => <Ic key={i} k="gem" style={i < n ? undefined : { filter: 'grayscale(1)', opacity: 0.3 }} />)}</span>

// the changing price printed on a stall
function tag(u, k, t) {
  if (k === 'gem') return <><Ic k="coin" />{u.gem} → <Ic k="gem" /></>
  if (k === 'palace') return <>{E.GOODS.map((g) => <span key={g} className="mr-1"><Ic k={g} />{u.tribute[g]}</span>)}→ <Ic k="gem" /></>
  if (k === 'small' || k === 'large') return E.GOODS.filter((g) => u.demand[k][g]).map((g) => <span key={g} className="mr-1"><Ic k={g} />{u.demand[k][g]}</span>)
  return t(E.TILES[k][3], E.TILES[k][4])
}

export function Settings({ settings, set }) {
  const s = { ...E.defaults, ...settings }
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">胜利灵玉数 / Rubies to win</div>
      <div className="flex gap-2">{[3, 4, 5].map((n) => <button key={n} onClick={() => set({ goal: n })} className={`flex-1 rounded-xl py-2 font-black ${s.goal === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}</button>)}</div>
    </div>
  )
}

export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="移动 Move">商人每回合走 1-2 格（上下左右，可以拐弯）。 / Move your merchant 1-2 stalls, up, down or sideways; you may turn a corner.</R>
    <R k="助手 Assistants">到达时放下 1 名助手才能用摊位；那里已有你的助手则收回。去灵泉召回全部。 / Drop an assistant to use a stall, or pick up the one already there. The Fountain recalls all.</R>
    <R k="交易 Trade">装货、集市卖货换铜钱，再到宝石商、王宫、大灵庙换灵玉。 / Load goods, sell them for coins, then trade for rubies at the Gem Dealer, Palace or Great Shrine.</R>
    <R k="胜利 Win">最先集齐目标灵玉（默认 5 颗）。 / First to the target number of rubies (5).</R>
  </RulesBox>
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), s = u.p[me.pid], here = u.grid[s.pos]
  const label = (pick) => {
    if (here === 'black' || here === 'changer') return <><Ic k={pick} /> {t(E.GOOD_INFO[pick][0], E.GOOD_INFO[pick][1])}</>
    if (here === 'shrine') return <><Ic k={pick} />×2 → <Ic k="helper" />+1</>
    if (here === 'great') return <><Ic k={pick} />×3 → <Ic k="gem" /></>
    if (here === 'gem') return <><Ic k="coin" />{u.gem} → <Ic k="gem" /></>
    if (here === 'cart') return <><Ic k="coin" />6 {t('扩车', 'bigger cart')}</>
    return <>{t('进贡换', 'Pay tribute for')} <Ic k="gem" /></>
  }
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <PhoneHead left={<><Ic k="coin" /> {s.coins} · <Ic k="helper" />×{s.stack}</>} right={<Ruby n={s.rubies} goal={u.goal} />} deadline={u.deadline} />
      <div className="rounded-2xl bg-white/10 p-2 flex justify-around font-black">{goods(s.goods, s.cap)}</div>
      {u.phase !== 'over' && <Note hot={m.mine}>{m.mine ? (u.phase === 'move' ? t('点一个发亮的摊位', 'Tap a lit stall') : `${t(E.TILES[here][0], E.TILES[here][1])}`) : t(`${by[u.turn]?.name} 的回合`, `${by[u.turn]?.name}'s turn`)}</Note>}
      {m.mine && u.phase === 'act' && <div className="flex flex-col gap-2">
        {m.options.map((o) => <button key={o} onClick={() => send({ a: 'do', pick: o })} className="btn bg-emerald-500">{label(o)}</button>)}
        <button onClick={() => send({ a: 'skip' })} className="underline text-sm">{t('不交易', 'Do nothing')}</button>
      </div>}
      <div className="grid grid-cols-4 gap-1">
        {u.grid.map((k, i) => {
          const can = m.moves.includes(i)
          return (
            <button key={i} disabled={!can} onClick={() => send({ a: 'move', to: i })} className="no-outline rounded-lg flex flex-col items-center justify-start text-center font-black relative px-0.5 pt-1 pb-1" style={{ minHeight: 112, background: can ? '#ffe3b5' : '#FAF3E3', color: INK, textShadow: 'none', border: `3px solid ${can ? '#E8833A' : i === s.pos ? '#4D8B74' : 'rgba(122,84,56,.45)'}`, opacity: m.mine && u.phase === 'move' && !can && i !== s.pos ? 0.6 : 1 }}>
              <Sprite name={`st-${k}`} w="86%" h={50} />
              <span className="leading-tight" style={{ fontSize: 12 }}>{t(E.TILES[k][0], E.TILES[k][1])}</span>
              {/* what you get by going there */}
              <span className="leading-tight font-bold" style={{ fontSize: 11, color: '#7a4a1e' }}>{tag(u, k, t)}</span>
              {s.drops.includes(i) && <span className="absolute left-0 top-0"><Ic k="helper" size={18} /></span>}
              {i === s.pos && <span className="absolute right-0 top-0"><Avatar a={by[me.pid]?.avatar} size={20} /></span>}
            </button>
          )
        })}
      </div>
      {m.moves.length === 0 && m.mine && u.phase === 'move' && <button onClick={() => send({ a: 'pass' })} className="btn bg-white/20">{t('无处可走，跳过', 'No move, pass')}</button>}
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players)
  useModerator(u.events, name)
  return (
    <>
      <div className="absolute flex flex-col gap-2" style={{ left: 12, width: 278, top: 66 }}>
        {u.order.map((p, i) => {
          const s = u.p[p], turn = u.turn === p && u.phase !== 'over'
          return (
            <div key={p} className="tvpanel flex items-center gap-2 px-2 py-1" style={{ height: 118, borderRadius: 20, boxShadow: turn ? '0 0 0 5px #f6a81f' : undefined }}>
              <span className="flex flex-col items-center" style={{ width: 58 }}><Avatar a={by[p]?.avatar} size={54} /><span className="rounded-full" style={{ width: 26, height: 8, background: DOT[i] }} /></span>
              <span className="min-w-0 flex-1 font-black leading-6">
                <span className="block truncate">{name(p)}{turn && <span className="text-amber-300"> ⏱{secs(u.deadline)}</span>}</span>
                <span className="block text-base"><Ruby n={s.rubies} goal={u.goal} /></span>
                <span className="block text-sm"><Ic k="coin" />{s.coins} · <Ic k="helper" />×{s.stack}</span>
                <span className="flex gap-2 text-sm">{goods(s.goods, s.cap)}</span>
              </span>
            </div>
          )
        })}
      </div>
      <div className="absolute grid gap-x-2 gap-y-1.5" style={{ left: 320, top: 64, gridTemplateColumns: 'repeat(4, 164px)' }}>
        {u.grid.map((k, i) => {
          const there = u.order.filter((p) => u.p[p].pos === i)
          const hot = u.phase !== 'over' && u.p[u.turn].pos === i
          return (
            <div key={i} className="no-outline relative flex flex-col items-center font-black" style={{ height: 136, borderRadius: 16, background: 'rgba(250,243,227,.96)', border: `3px solid ${hot ? '#E8833A' : '#7A5438'}`, boxShadow: hot ? '0 0 0 4px #E8833A' : '0 4px 0 rgba(58,38,20,.35)', color: INK, textShadow: 'none' }}>
              <Sprite name={`st-${k}`} w={150} h={92} />
              <span className="leading-tight" style={{ fontSize: 15 }}>{t(E.TILES[k][0], E.TILES[k][1])}</span>
              <span className="text-center px-1 leading-tight" style={{ fontSize: 11 }}>{tag(u, k, t)}</span>
              <span className="absolute left-1 top-1 flex flex-col gap-0.5">{u.order.map((p, j) => (u.p[p].drops.includes(i) ? <span key={p} className="rounded-full" style={{ width: 13, height: 13, background: DOT[j], border: '2px solid #fff' }} /> : null))}</span>
              <span className="absolute flex justify-end" style={{ right: 2, top: 46 }}>{there.map((p) => <span key={p} className="pop" style={{ marginLeft: there.length > 2 ? -14 : -4, filter: 'drop-shadow(0 2px 3px rgba(0,0,0,.5))' }}><Avatar a={by[p]?.avatar} size={46} /></span>)}</span>
            </div>
          )
        })}
      </div>
      <Panel id="istanbul" icon="🐫" title={t('灵市跑商', 'Spirit Bazaar')}>
        <div className="text-sm font-bold">{u.phase === 'over' ? t(`🏆 ${name(u.winner)} 获胜！`, `🏆 ${name(u.winner)} wins!`) : <>{t(`轮到 ${name(u.turn)} · 先到 ${u.goal}`, `${name(u.turn)}'s turn · first to ${u.goal}`)} <Ic k="gem" /></>}</div>
        <Feed events={u.events} name={name} t={t} n={8} />
      </Panel>
    </>
  )
}
