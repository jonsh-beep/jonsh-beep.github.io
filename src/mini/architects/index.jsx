import { Avatar } from '../../components/art/Avatars'
import { byIdOf, Spectator, R, RulesBox, secs } from '../ui'
import { INK, useModerator, Panel, Ranking, Feed, PhoneHead, Note } from '../sixui'
import { Icon, Wonder } from './art'
import * as E from './engine'

export const id = 'architects', icon = '🏗️', zh = '七灵奇观：大匠', en = 'Spirit Architects', min = 2, max = 7
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

const DOT = ['#e8564b', '#3f7fd6', '#3f9d5a', '#e8a22a', '#8b5cf6', '#d9579b', '#1f9c9c']

// "3 种不同" / "2 张相同"
const need = (stage, t) => (stage.kind === 'diff' ? t(`${stage.n} 种不同材料`, `${stage.n} different`) : t(`${stage.n} 张同样材料`, `${stage.n} identical`))
const nextNeed = (me, t) => {
  const stage = E.STAGES[me.stage]
  return stage ? t(`第${me.stage + 1}阶：${need(stage, t)}`, `Stage ${me.stage + 1}: ${need(stage, t)}`) : t('奇观建成！', 'Wonder complete!')
}

function Stock({ me, size = 22 }) {
  const mats = [...E.MATS, 'gold'].filter((k) => me.mat[k] > 0), sci = E.SCIENCE.filter((k) => me.sci[k] > 0)
  if (!mats.length && !sci.length) return <span className="opacity-50">—</span>
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5">
      {mats.map((k) => <span key={k} className="whitespace-nowrap"><Icon k={k} size={size} />{me.mat[k]}</span>)}
      {sci.map((k) => <span key={k} className="whitespace-nowrap"><Icon k={k} size={size} />{me.sci[k]}</span>)}
    </span>
  )
}
const Tokens = ({ me, size = 20 }) => me.tokens.map((k, i) => <Icon key={i} k={E.TOKENS[k].icon} size={size} style={{ borderRadius: 99, background: '#ffe08a', padding: 1 }} />)

// what one draw did
function Got({ g, t, size = 26 }) {
  return (
    <span className="whitespace-nowrap">
      <Icon k={g.card} size={size} /> {t(E.CARDS[g.card].zh, E.CARDS[g.card].en)}
      {g.token && <> → {t(E.TOKENS[g.token].zh, E.TOKENS[g.token].en)}</>}
      {g.built && <b className="text-emerald-300"> {t(`建成第${g.built}阶！`, `Stage ${g.built} built!`)}</b>}
    </span>
  )
}

export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="抽牌 Draw">所有人同时选一处抽 1 张：左牌堆、右牌堆（明牌，与邻座共享）或中央暗牌。轮流决定谁先拿，明牌被抢走就拿下面那张新的。 / Everyone picks at once: your left pile, your right pile (face up, shared with that neighbour) or the face-down centre. Who draws first rotates; if the card you saw is gone you get the new top one.</R>
    <R k="建造 Build">材料留在手里，够付当前阶段就自动建成（每回合最多 1 阶），金币可当任何材料。五阶依次需要：2 种不同、2 张相同、3 种不同、3 张相同、4 种不同，得 3、4、5、6、8 分。 / Materials are kept and build the next stage by themselves (one stage a turn at most); gold is wild. Stages need 2 different, 2 same, 3 different, 3 same, 4 different, worth 3, 4, 5, 6, 8.</R>
    <R k="科学 Science">罗盘×2 = +4 分；机关×2 = 以后每阶段少需 1 张；书卷×2 = 永久 +2 护盾；三种各 1 = +8 分。 / 2 compasses: +4. 2 gears: every later stage needs 1 card less. 2 scrolls: +2 shields forever. One of each: +8.</R>
    <R k="战争 War">军事牌加护盾，部分带号角。号角满了（数量=人数，至少 3）就开战：护盾比左邻、右邻多，各得 3 分（两人局算两次）。战后号角清零，牌上的护盾用掉，兵书护盾保留。 / Military cards add shields, some add horns. When the horns fill (one per player, at least 3), score 3 for each neighbour you out-shield (with 2 players that is both sides). Then horns and card shields are spent; War Manual shields stay.</R>
    <R k="胜利 Win">有人建成第五阶，本回合结算完即结束。阶段分 + 科学分 + 战功最高者获胜。 / When anyone builds stage 5, finish that round. Most stage + progress + war points wins.</R>
  </RulesBox>
}

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), mine = u.p[me.pid], got = u.last[me.pid]
  const [leftN, rightN] = E.neighbours(u.order, me.pid)
  const source = (from) => {
    const top = from === 'mid' ? null : u.tops[E.deckOf(u.order, me.pid, from)]
    const other = from === 'left' ? leftN : from === 'right' ? rightN : null
    const on = m.pick === from
    return (
      <button key={from} disabled={!m.can} onClick={() => send({ a: 'pick', from })} className="no-outline rounded-2xl flex flex-col items-center gap-1 py-2 px-1 font-black" style={{ minHeight: 176, background: on ? '#ffe3b5' : '#FAF3E3', color: INK, textShadow: 'none', border: `4px solid ${on ? '#E8833A' : INK}`, borderBottomWidth: 7, opacity: m.pick && !on ? 0.45 : 1 }}>
        <span className="text-sm">{from === 'left' ? t('⬅ 左牌堆', '⬅ Left') : from === 'right' ? t('右牌堆 ➡', 'Right ➡') : t('中央暗牌', 'Mystery')}</span>
        <Icon k={top || 'mystery'} size={84} />
        <span className="text-sm leading-tight text-center">{top ? t(E.CARDS[top].zh, E.CARDS[top].en) : t('碰运气', 'Take a chance')}</span>
        <span className="text-xs leading-tight opacity-70 w-full truncate text-center">{other ? t(`与${by[other]?.name}共享`, `shared: ${by[other]?.name}`) : t('人人可抽', 'for all')}</span>
      </button>
    )
  }
  const scores = E.scoreOf(mine)
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <PhoneHead left={<><Icon k="laurel" /> {scores.total} {t('分', 'pts')}</>} right={<><Icon k="horn" /> {u.horns}/{u.hornMax}</>} deadline={u.deadline} />
      {u.phase !== 'over' && <Note hot={m.can}>
        {m.can ? t('选一处抽牌！', 'Pick where to draw!') : u.phase === 'pick' ? t(`已选好，等其他人 ${u.done.length}/${u.order.length}`, `Locked in · waiting ${u.done.length}/${u.order.length}`) : t('结算！看看你拿到了什么', 'Cards are in!')}
      </Note>}
      {u.phase === 'over' && <div className="rounded-2xl bg-white/10 p-3 text-center font-black">
        <div className="cute text-2xl">🏆 {t(`${by[u.winner]?.name} 获胜！`, `${by[u.winner]?.name} wins!`)}</div>
        <div className="text-sm">{t(`你：阶段 ${scores.stage} + 科学 ${scores.token} + 战功 ${scores.war} = ${scores.total}`, `You: stages ${scores.stage} + progress ${scores.token} + war ${scores.war} = ${scores.total}`)}</div>
        <Ranking order={u.order} scores={u.scores} by={by} />
      </div>}
      {u.phase === 'pick' && <div className="grid grid-cols-3 gap-2">{E.SOURCES.map(source)}</div>}
      {got && <div className="rounded-2xl bg-white/10 p-2 text-center font-black">
        <div>{u.phase === 'pick' ? t('上回合：', 'Last: ') : t('你拿到：', 'You got: ')}<Got g={got} t={t} size={u.phase === 'show' ? 40 : 24} /></div>
        {got.bumped && <div className="text-xs">{t(`${E.CARDS[got.wanted].zh}被别人先拿走了`, `${E.CARDS[got.wanted].en} was taken first`)}</div>}
      </div>}
      {u.phase === 'show' && u.war?.round === u.round && <div className="rounded-2xl bg-white/10 p-2 text-center font-black">⚔️ {t(`开战！你的护盾 ${u.war.shields[me.pid]}，战功 +${u.war.gain[me.pid]}`, `War! Your shields ${u.war.shields[me.pid]}, +${u.war.gain[me.pid]} points`)}</div>}
      <div className="rounded-2xl bg-white/10 p-2 flex gap-2 items-center">
        <Wonder k={mine.wonder} stage={mine.stage} size={176} />
        <div className="flex-1 min-w-0 flex flex-col gap-1 font-black text-sm">
          <div className="cute text-lg leading-5">{t(E.WONDERS[mine.wonder].zh, E.WONDERS[mine.wonder].en)} {mine.stage}/5</div>
          <div>{nextNeed(mine, t)}</div>
          <div className="text-base"><Stock me={mine} size={28} /></div>
          <div className="flex items-center gap-1 flex-wrap"><Icon k="shield" />{E.shieldsOf(mine)} <Tokens me={mine} /></div>
        </div>
      </div>
      <div className="rounded-2xl bg-white/10 px-2 py-1 flex justify-around font-black text-sm">
        {[[leftN, t('左邻', 'Left')], [rightN, t('右邻', 'Right')]].map(([p, label], i) => (
          <span key={i} className="flex items-center gap-1 min-w-0">{label} <Avatar a={by[p]?.avatar} size={22} /><Icon k="shield" />{E.shieldsOf(u.p[p])} · {u.p[p].stage}/5</span>
        ))}
      </div>
    </div>
  )
}

// one player's building site on the TV. `side` puts the painting beside the facts instead of under the name.
function Site({ u, p, i, by, t, name, w, h, side }) {
  const me = u.p[p], got = u.last[p], waiting = u.phase === 'pick' && !u.done.includes(p)
  const art = side ? h - 22 : Math.min(h - 100, Math.round(w * 0.6))
  const head = (
    <div className="flex items-center gap-1.5">
      <span className="flex flex-col items-center"><Avatar a={by[p]?.avatar} size={side ? 30 : 34} /><span className="rounded-full" style={{ width: 22, height: 5, background: DOT[i] }} /></span>
      <span className="flex-1 min-w-0 leading-4 font-black">
        <span className="block truncate text-base">{name(p)}{u.phase === 'pick' && !waiting && ' ✓'}</span>
        <span className="block truncate text-xs">{t(E.WONDERS[me.wonder].zh, E.WONDERS[me.wonder].en)}</span>
      </span>
      <span className="font-black text-xl whitespace-nowrap"><Icon k="laurel" size={20} />{u.scores[p]}</span>
    </div>
  )
  const facts = <>
    <div className="text-xs">{E.STAGES[me.stage] ? t(`第${me.stage + 1}阶需 ${need(E.STAGES[me.stage], t)}`, `Stage ${me.stage + 1}: ${need(E.STAGES[me.stage], t)}`) : t('奇观建成！', 'Complete!')}</div>
    <div className="text-base"><Stock me={me} size={side ? 24 : 22} /></div>
    <div className="flex items-center gap-1 flex-wrap text-base"><Icon k="shield" size={22} />{E.shieldsOf(me)}{me.war > 0 && <span className="whitespace-nowrap">⚔️{me.war}</span>} <Tokens me={me} size={20} /></div>
  </>
  const drawn = got && u.phase !== 'pick' ? <Got g={got} t={t} size={22} /> : got ? <span className="opacity-60">{t('上回合 ', 'Last ')}<Icon k={got.card} size={20} /></span> : null
  return (
    <div className="tvpanel flex px-2 py-2 overflow-hidden" style={{ width: w, height: h, borderRadius: 20, flexDirection: side ? 'row' : 'column', gap: side ? 8 : 2, boxShadow: u.winner === p ? '0 0 0 6px #f6a81f' : u.phase === 'pick' && !waiting ? '0 0 0 4px #3d9970' : undefined }}>
      {side ? <>
        <Wonder k={me.wonder} stage={me.stage} size={art} />
        <div className="flex-1 min-w-0 flex flex-col justify-between font-black leading-5">
          {head}{facts}
          <div className="text-xs font-black leading-6" style={{ minHeight: 24 }}>{drawn}</div>
        </div>
      </> : <>
        {head}
        <div className="flex-1 flex items-center gap-2 min-h-0">
          <Wonder k={me.wonder} stage={me.stage} size={art} />
          <div className="flex-1 min-w-0 flex flex-col gap-1 font-black text-sm leading-5">{facts}</div>
        </div>
        <div className="text-xs font-black truncate text-center" style={{ height: 24 }}>{drawn}</div>
      </>}
    </div>
  )
}

function Deck({ u, k, label, faces }) {
  return (
    <div className="tvpanel flex flex-col items-center justify-center font-black" style={{ width: 128, height: 112, borderRadius: 18 }}>
      <span className="flex items-center gap-0.5 text-sm" style={{ height: 24 }}>{faces}</span>
      <Icon k={k} size={60} />
      <span className="text-xs leading-4 text-center">{label}</span>
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), n = u.order.length
  useModerator(u.events, name)
  const cols = n <= 3 ? n : n === 4 ? 2 : 4
  const rows = Math.ceil(n / cols)
  const w = cols === 4 ? 246 : cols === 3 ? 328 : 494
  const h = rows === 1 ? 420 : 222
  return (
    <>
      <div className="absolute flex flex-wrap justify-center content-center" style={{ left: 5, width: 1008, top: 60, height: 452, gap: 8 }}>
        {u.order.map((p, i) => <Site key={p} u={u} p={p} i={i} by={by} t={t} name={name} w={w} h={h} side={cols === 2 && rows === 2} />)}
      </div>
      {u.phase !== 'over'
        ? <div className="absolute flex justify-center gap-2" style={{ left: 5, width: 1008, top: 518 }}>
          {u.tops.map((k, i) => <Deck key={i} u={u} k={k} label={t(E.CARDS[k].zh, E.CARDS[k].en)} faces={<><Avatar a={by[u.order[i]]?.avatar} size={22} />⇄<Avatar a={by[u.order[(i + 1) % n]]?.avatar} size={22} /></>} />)}
          <Deck u={u} k="mystery" label={t('中央暗牌', 'Mystery')} faces={t('人人可抽', 'Everyone')} />
        </div>
        : <div className="tvpanel absolute px-3 py-2 text-center font-black" style={{ left: 8, width: 1002, top: 514, height: 108, borderRadius: 20 }}>
          <div className="cute text-2xl">🏆 {t(`${name(u.winner)} 是本局大匠！`, `${name(u.winner)} is the master architect!`)}</div>
          <div className="flex justify-center gap-3 mt-1">
            {u.order.map((p) => {
              const s = E.scoreOf(u.p[p])
              return (
                <span key={p} className="flex flex-col items-center text-sm leading-5" style={{ width: 128 }}>
                  <span className="flex items-center gap-1 text-base"><Avatar a={by[p]?.avatar} size={24} />{s.total}</span>
                  <span className="whitespace-nowrap"><Icon k="brick" />{s.stage} <Icon k="compass" />{s.token} <Icon k="shield" />{s.war}</span>
                </span>
              )
            })}
          </div>
        </div>}
      <Panel id="architects" icon="🏗️" title={t('大匠', 'Architects')}>
        <div className="font-black text-sm">
          {u.phase === 'pick' && <>{t(`第 ${u.round} 回合 · 已选 ${u.done.length}/${n}`, `Round ${u.round} · ${u.done.length}/${n} chosen`)} <span className="text-amber-300">⏱ {secs(u.deadline)}</span></>}
          {u.phase === 'show' && t(`第 ${u.round} 回合结算`, `Round ${u.round} results`)}
          {u.phase === 'over' && t('🏆 最终得分', '🏆 Final score')}
        </div>
        <div className="font-black text-sm mt-1">{t('战争号角', 'War horns')} {u.horns}/{u.hornMax}</div>
        <div className="flex flex-wrap gap-0.5 mb-1">
          {Array.from({ length: u.hornMax }, (_, i) => <Icon key={i} k="horn" size={26} style={i < u.horns ? undefined : { filter: 'grayscale(1)', opacity: 0.3 }} />)}
        </div>
        {u.phase === 'show' && u.war?.round === u.round
          ? <div className="pop">
            <div className="cute text-xl">⚔️ {t('开战！', 'War!')}</div>
            {u.order.map((p) => <div key={p} className="flex items-center gap-1 font-black text-sm leading-7"><Avatar a={by[p]?.avatar} size={22} /><span className="flex-1 truncate">{name(p)}</span><Icon k="shield" />{u.war.shields[p]}<span className="w-8 text-right">+{u.war.gain[p]}</span></div>)}
          </div>
          : <Ranking order={u.order} scores={u.scores} by={by} />}
        <Feed events={u.events} name={name} t={t} n={n <= 4 ? 4 : 2} />
      </Panel>
    </>
  )
}
