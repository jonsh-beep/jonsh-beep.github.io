import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import { secs, byIdOf, Spectator, Who, R, TVPanel } from '../ui'
import { say } from '../../utils/voiceModerator'
import * as E from './engine'
import { DimCard, Art, INFO } from './art'

export const id = 'dimsum', icon = '🥟', zh = '妖灵茶点', en = 'Spirit Dim Sum', min = 2, max = 5
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

export function Settings({ settings, set }) {
  const s = { ...E.defaults, ...settings }
  return (
    <div className="flex flex-col gap-1">
      <div className="font-bold">选牌时间 / Pick timer</div>
      <div className="flex gap-2">{[20, 30, 45].map((n) => <button key={n} onClick={() => set({ secs: n })} className={`flex-1 rounded-xl py-2 font-black ${s.secs === n ? 'bg-amber-400 text-[#24292e]' : 'bg-white/15'}`}>{n}s</button>)}</div>
    </div>
  )
}

export function Rules({ big }) {
  return (
    <div className={`flex flex-col ${big ? 'text-xl gap-3' : 'text-base gap-3'}`}>
      <R k="玩法 Play">大家同时从手里选一张点心，亮牌后把剩下的手牌传给下一位。共 3 轮，总分最高者胜。 / Everyone picks one card at once, reveals, then passes the rest along. 3 rounds; most points wins.</R>
      <R k="凑套 Sets">饺子 1·3·6·10·15；抹茶 3 个得 10；莲花糕 2 个得 5。 / Dumplings score 1·3·6·10·15; 3 matcha make 10; 2 lotus cakes make 5.</R>
      <R k="包子 Buns">素包 1、叉烧包 2、蟹黄包 3。先拿秘制酱，下一个包子 ×3。 / Buns are worth 1, 2 or 3; sauce taken first triples your next bun.</R>
      <R k="面条 Noodles">每轮面最多的得 6 分，第二得 3 分。 / Most noodle bowls each round gets 6, second gets 3.</R>
      <R k="布丁 Pudding">终局结算：最多 +6，最少 −6（2 人局不扣分）。 / Scored at the end: most +6, fewest −6 (no penalty with 2).</R>
      <R k="灵筷 Chopsticks">先拿到灵筷，以后某一手可以一次拿两张，灵筷放回手牌传走。 / Once you hold chopsticks, later take two cards at once; the chopsticks go back into the hand.</R>
    </div>
  )
}

const PART = [['dumpling', '饺子', 'Dumpl.'], ['matcha', '抹茶', 'Matcha'], ['lotus', '莲花糕', 'Lotus'], ['bun', '包子', 'Buns'], ['noodle', '面', 'Noodle']]
const Cards = ({ cards, w, t, fresh, gap = 3 }) => (
  <span style={{ display: 'flex', flexWrap: 'wrap', gap, alignItems: 'center' }}>
    {E.tableView(cards).map((x) => <span key={x.c} className={fresh?.includes(x.c) || fresh?.includes(x.sauce) ? 'pop' : ''}><DimCard c={x.c} w={w} boosted={x.boosted} t={t} /></span>)}
  </span>
)

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [sel, setSel] = useState([])
  const [two, setTwo] = useState(false)
  const key = `${u.round}-${u.pick}-${u.phase}`
  const [k0, setK0] = useState(key)
  if (k0 !== key) { setK0(key); setSel([]); setTwo(false) }
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), mine = me.pid
  const seats = u.seats, nextPid = seats[(seats.indexOf(mine) + 1) % seats.length]
  const need = two && m.canDouble ? 2 : 1
  const chosen = sel.filter((c) => m.hand.includes(c)).slice(-need)
  const tap = (c) => setSel(chosen.includes(c) ? chosen.filter((x) => x !== c) : [...chosen, c].slice(-need))
  const same = m.picked && m.picked.length === chosen.length && chosen.every((c) => m.picked.includes(c))
  const r = u.result
  return (
    <div className="flex-1 flex flex-col p-3 gap-3 overflow-auto">
      <div className="flex justify-between items-center font-black text-sm">
        <span>{t(`第 ${u.round}/${u.rounds} 轮`, `Round ${u.round}/${u.rounds}`)} · {t(`第 ${u.pick}/${u.handSize} 手`, `Pick ${u.pick}/${u.handSize}`)}</span>
        <span className="text-amber-300">{u.phase === 'pick' && u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span>
        <span>⭐ {u.scores[mine]} · 🍮 {u.puddings[mine]}</span>
      </div>

      {u.phase === 'pick' && <>
        <div className="text-center font-black">
          {m.picked ? <span className="text-emerald-300">✅ {t('已选好', 'Locked in')} {u.locked.length}/{seats.length}</span> : <span className="cute text-xl text-amber-300">{need === 2 ? t('选两张！', 'Pick two!') : t('选一张！', 'Pick one!')}</span>}
          <div className="text-xs opacity-80">{t('剩下的牌传给', 'The rest goes to')} <Who p={by[nextPid]} /></div>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {m.hand.map((c) => <button key={c} onClick={() => tap(c)} style={{ transform: chosen.includes(c) ? 'translateY(-5px)' : 'none' }}><DimCard c={c} w={80} sel={chosen.includes(c)} dim={!!m.picked && !m.picked.includes(c) && !chosen.includes(c)} t={t} /></button>)}
        </div>
        {m.canDouble && <button onClick={() => setTwo(!two)} className={`btn !py-2 ${two ? 'bg-amber-400' : 'bg-white/20'}`}>🥢 {two ? t('灵筷：拿两张（点此取消）', 'Chopsticks: taking two (tap to cancel)') : t('用灵筷，一次拿两张', 'Use chopsticks: take two')}</button>}
        <button disabled={chosen.length !== need || same} onClick={() => send({ a: 'pick', cards: chosen })} className="btn bg-emerald-500 !py-3">
          {same ? t('等大家选完…', 'Waiting for others…') : chosen.length === need ? (m.picked ? t('改选', 'Change pick') : t('就拿它', 'Take it')) : t('先点一张牌', 'Tap a card')}
        </button>
      </>}

      {u.phase === 'reveal' && <div className="text-center flex flex-col items-center gap-2 pop">
        <div className="cute text-2xl text-amber-300">{t('亮牌！', 'Reveal!')}</div>
        {m.picked && <div className="flex gap-2">{m.picked.map((c) => <DimCard key={c} c={c} w={90} t={t} />)}</div>}
        <div className="text-sm opacity-80">{t('马上传牌给', 'Passing your hand to')} <Who p={by[nextPid]} />…</div>
      </div>}

      {(u.phase === 'score' || u.phase === 'over') && r && <div className="rounded-2xl bg-white/10 p-3 text-center pop">
        <div className="cute text-2xl">{u.phase === 'over' ? (u.order[0] === mine ? t('🏆 你赢啦！', '🏆 You win!') : <>🏆 <Who p={by[u.order[0]]} /></>) : t(`第 ${u.round} 轮结算`, `Round ${u.round} score`)}</div>
        <div className="flex flex-wrap justify-center gap-x-3 text-sm">{PART.map(([k, a, b]) => <span key={k}>{t(a, b)} <b>{r.pts[mine][k]}</b></span>)}{r.pudding && <span>{t('布丁', 'Pudding')} <b>{r.pudding[mine]}</b></span>}</div>
        <div className="cute text-3xl mt-1">+{r.pts[mine].total + (r.pudding?.[mine] || 0)} → {u.scores[mine]}</div>
        {u.phase === 'score' && mine === pub.hostId && <button onClick={() => send({ a: 'next' })} className="btn bg-emerald-500 !py-2 mt-2 w-full">{u.round >= u.rounds ? t('看结果', 'Final result') : t('下一轮', 'Next round')}</button>}
      </div>}

      <div className="rounded-2xl bg-white/10 p-2">
        <div className="text-xs font-bold mb-1">{t('我的蒸笼', 'My steamer')} · {t('套分', 'sets')} {E.setPoints(u.table[mine]).total} · 🍜 {E.bowls(u.table[mine])}</div>
        {u.table[mine].length ? <Cards cards={u.table[mine]} w={46} t={t} gap={5} /> : <div className="text-xs opacity-60">{t('还没有点心', 'Nothing yet')}</div>}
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
      const who = e.pid ? name(e.pid) : ''
      if (e.k === 'deal' && e.round > 1) say(`第${e.round}轮，上茶点！`, `Round ${e.round}, fresh dim sum!`, { priority: 1 })
      else if (e.k === 'double') say(`${who}用了灵筷！`, `${who} uses the chopsticks!`)
      else if (e.k === 'matcha') say(`${who}凑齐一套抹茶！`, `${who} completes a matcha set!`)
      else if (e.k === 'lotus') say(`${who}的莲花糕成对了`, `${who} pairs the lotus cakes`)
      else if (e.k === 'feast') say(`${who}蟹黄包蘸酱，大丰收！`, `${who} sauces the crab bun!`, { priority: 1 })
      else if (e.k === 'score') say(`第${e.round}轮结算`, `Round ${e.round} scores`, { priority: 2 })
    }
  }, [u.events, name])
}

const LEGEND = ['dumpling', 'matcha', 'lotus', 'noodle2', 'bun2', 'sauce', 'pudding', 'chop']
const LEGEND_NAME = { noodle2: ['面条', 'Noodles'], bun2: ['包子', 'Buns'] }

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players), r = u.result, seats = u.seats, n = seats.length
  useCalls(u, name)
  const scoring = (u.phase === 'score' || u.phase === 'over') && r
  const rowH = Math.min(150, Math.floor(640 / n))
  const y0 = 66 + Math.floor((640 - n * rowH) / 2)
  const top = [...u.order].sort((a, b) => u.scores[b] - u.scores[a])
  return (
    <>
      {!scoring && seats.map((p, i) => (
        <div key={p} className="tvpanel absolute flex items-center gap-2" style={{ left: 16, top: y0 + i * rowH, width: 902, height: rowH - 8, padding: '0 10px', boxSizing: 'border-box' }}>
          <div className="flex items-center gap-2 shrink-0" style={{ width: 186 }}>
            <Avatar a={by[p]?.avatar} size={54} />
            <div className="min-w-0 leading-tight">
              <div className="font-black text-lg truncate">{by[p]?.name}</div>
              <div className="cute text-2xl">⭐{u.scores[p]} <span className="text-base">🍮{u.puddings[p]}</span></div>
              <div className="text-xs font-bold whitespace-nowrap">{u.phase === 'pick' ? (u.locked.includes(p) ? `✅ ${t('选好了', 'ready')}` : `🤔 ${t('挑选中', 'picking')}`) : ' '}{u.history[p].map((s, k) => <span key={k}> · R{k + 1}:{s}</span>)}</div>
            </div>
          </div>
          <div className="flex-1 min-w-0"><Cards cards={u.table[p]} w={u.table[p].length > 10 ? 58 : 64} t={t} fresh={u.phase === 'reveal' ? u.last?.[p] : null} /></div>
        </div>
      ))}

      {scoring && <div className="tvpanel absolute p-4 text-center pop" style={{ left: 30, top: 90, width: 876 }}>
        <div className="cute text-4xl mb-2">{u.phase === 'over' ? <>🏆 {name(u.order[0])} {t('是今天的茶点大王！', 'is the dim sum champion!')}</> : t(`第 ${u.round} 轮结算`, `Round ${u.round} scores`)}</div>
        <table className="w-full text-xl font-black">
          <thead><tr className="text-base"><th />{PART.map(([k, a, b]) => <th key={k}>{t(a, b)}</th>)}{r.pudding && <th>{t('布丁', 'Pudding')}</th>}<th>{t('本轮', 'Round')}</th><th>{t('总分', 'Total')}</th></tr></thead>
          <tbody>{top.map((p) => <tr key={p}>
            <td className="text-left py-1"><span className="flex items-center gap-2"><Avatar a={by[p]?.avatar} size={46} /><span className="truncate" style={{ maxWidth: 150 }}>{by[p]?.name}</span></span></td>
            {PART.map(([k]) => <td key={k}>{r.pts[p][k]}</td>)}
            {r.pudding && <td>{r.pudding[p] > 0 ? '+' : ''}{r.pudding[p]} <span className="text-sm">🍮{u.puddings[p]}</span></td>}
            <td>+{r.pts[p].total + (r.pudding?.[p] || 0)}</td>
            <td className="cute text-3xl">{u.scores[p]}</td>
          </tr>)}</tbody>
        </table>
      </div>}

      <TVPanel>
        <div className="cute text-2xl">🥟 {t('妖灵茶点', 'Spirit Dim Sum')}</div>
        <div className="text-lg font-black">{t(`第 ${u.round}/${u.rounds} 轮 · 第 ${u.pick}/${u.handSize} 手`, `Round ${u.round}/${u.rounds} · Pick ${u.pick}/${u.handSize}`)}</div>
        <div className="cute text-3xl my-1">
          {u.phase === 'pick' && <>{t('选点心', 'Pick!')} ⏱ {secs(u.deadline)}</>}
          {u.phase === 'reveal' && t('亮牌！传给下一位 ↓', 'Reveal! Pass it on ↓')}
          {u.phase === 'score' && t('结算中', 'Scoring')}
          {u.phase === 'over' && t('打烊啦！', 'Closing time!')}
        </div>
        <div className="flex flex-col gap-1">
          {LEGEND.map((k) => <div key={k} className="flex items-center gap-2 rounded-xl px-2 py-0.5" style={{ background: INFO[k].bg }}>
            <Art k={k} size={36} />
            <div className="leading-tight"><div className="font-black text-base">{t(...(LEGEND_NAME[k] || [INFO[k].zh, INFO[k].en]))}</div><div className="text-sm font-bold">{k === 'bun2' ? t('1·2·3分', '1·2·3 pts') : t(...INFO[k].tip)}</div></div>
          </div>)}
        </div>
      </TVPanel>
    </>
  )
}
