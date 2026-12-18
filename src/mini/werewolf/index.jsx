import { useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import * as E from './engine'
import { secs, byIdOf, TVPanel, PlayerGrid, Spectator, RulesBox, R } from '../ui'

export const id = 'werewolf', icon = '🐺', zh = '狼人杀', en = 'Werewolf', min = 5, max = 12
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

const ROLE = { wolf: ['🐺', '狼人', 'Werewolf', '每晚和同伴选一个人杀掉。白天装作好人！', 'Pick a victim each night. Blend in by day!'], seer: ['🔮', '预言家', 'Seer', '每晚查验一个人是不是狼人。', 'Each night learn if one player is a wolf.'], guard: ['🛡️', '守卫', 'Guard', '每晚守护一个人，让他当晚不会死（不能连续两晚守同一人）。', 'Protect one player each night (not the same one twice in a row).'], villager: ['🧑‍🌾', '村民', 'Villager', '没有技能，靠发言和投票找出狼人。', 'No power – use discussion and votes to find the wolves.'] }
const EM = { wolf: '🐺', seer: '🔮', guard: '🛡️', villager: '🧑‍🌾' }

export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="阵营 Teams">好人（村民、预言家、守卫）找出所有狼人；狼人要杀到人数和好人一样多。 / Good team finds all wolves; wolves win when they equal the rest.</R>
    <R k="夜晚 Night">所有人手机都会出现「选择」界面（村民是假的，防止偷看）。狼人选目标、预言家查验、守卫守护。 / Everyone sees a picker (villagers' is a decoy so nobody can tell roles apart). Wolves kill, seer checks, guard protects.</R>
    <R k="白天 Day">电视公布昨晚的死讯。大家当面讨论，然后手机投票放逐一人，被放逐者亮出身份。 / The TV announces deaths. Talk it out in person, then vote someone out – their role is revealed.</R>
    <R k="注意 Tip">身份很私密：请按住手机上的按钮才查看，别让别人看到屏幕！ / Hold to peek at your role – hide your screen!</R>
  </RulesBox>
}

const SeerLog = ({ m, by, t }) => (m.role === 'seer' && m.seerLog.length > 0 ? <div className="rounded-xl bg-white/10 p-2 text-sm">{m.seerLog.map((l, i) => <div key={i}>🔮 {by[l.pid]?.name}：{l.wolf ? '🐺 ' + t('狼人！', 'WOLF!') : '👍 ' + t('好人', 'Good')}</div>)}</div> : null)

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [peek, setPeek] = useState(false)
  const [decoy, setDecoy] = useState(null)
  const [picked, setPicked] = useState(null)
  const key = u?.phase + u?.round
  const [k0, setK0] = useState(key)
  if (k0 !== key) { setK0(key); setDecoy(null); setPicked(null) }
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players)
  const r = ROLE[m.role]
  const aliveIds = u.order.filter((i) => u.alive[i])
  const pk = { onPointerDown: () => setPeek(true), onPointerUp: () => setPeek(false), onPointerLeave: () => setPeek(false), onPointerCancel: () => setPeek(false), onContextMenu: (e) => e.preventDefault() }
  const real = u.phase === 'night' && m.alive && m.role !== 'villager'
  const mine = m.role === 'wolf' ? m.wolfVotes[me.pid] : picked
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <button {...pk} className="rounded-3xl bg-white/15 border-4 border-dashed border-white/40 py-3 touch-none">
        {peek ? <div className="pop"><div className="text-5xl">{r[0]}</div><div className="cute text-3xl text-amber-300">{t(r[1], r[2])}</div><div className="text-sm px-2 opacity-90">{t(r[3], r[4])}</div>{m.mates && <div className="text-sm mt-1">🐺 {m.mates.map((x) => by[x]?.name).join(' · ')}</div>}</div> : <div className="cute text-2xl opacity-70">🙈 {t('按住查看身份', 'Hold to see your role')}</div>}
      </button>
      <div className="flex"><div className="cute text-xl">{u.phase === 'night' ? '🌙' : '☀️'} {t('第', 'Day ')}{u.round}{t('天', '')}</div><div className="ml-auto font-black text-amber-300">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</div></div>
      {!m.alive && u.phase !== 'over' && <div className="rounded-2xl bg-white/10 p-3 text-center">💀 {t('你已出局，请安静旁观（不要透露信息）', "You're out – watch quietly (no hints!)")}</div>}
      {u.phase === 'night' && m.alive && <>
        <div className="cute text-xl text-center">{real ? (m.role === 'wolf' ? t('🐺 选择今晚要杀的人', "Choose tonight's victim") : m.role === 'seer' ? t('🔮 选择要查验的人', 'Choose someone to check') : t('🛡️ 选择要守护的人', 'Choose someone to protect')) : t('🌙 夜深了…选一个人（假装行动）', 'Night… pick someone (decoy)')}</div>
        <PlayerGrid players={pub.players} ids={aliveIds} cols={3} picked={real ? mine : decoy} onPick={(id) => { if (real) { setPicked(id); send({ a: 'night', target: id }) } else setDecoy(id) }} skip={real && m.role === 'seer' ? [me.pid] : real && m.role === 'guard' && m.lastGuard ? [m.lastGuard] : []} />
        {m.role === 'wolf' && <div className="text-xs opacity-70 text-center">{t('同伴选择', 'Pack picks')}: {Object.entries(m.wolfVotes).map(([w, x]) => `${by[w]?.name}→${by[x]?.name}`).join('  ') || '—'}</div>}
      </>}
      <SeerLog m={m} by={by} t={t} />
      {u.phase === 'day' && <div className="rounded-2xl bg-white/10 p-3 text-center">☀️ {u.deaths.length ? `${t('昨晚死亡', 'Died last night')}：${u.deaths.map((d) => by[d]?.name).join('、')}` : t('平安夜，没人死亡', 'Peaceful night')}<div className="opacity-80 text-sm mt-1">{t('当面讨论！然后投票', 'Discuss in person, then vote')}</div></div>}
      {u.phase === 'vote' && m.alive && <><div className="cute text-xl text-center">🗳️ {t('投票放逐谁？', 'Who to banish?')} ({u.votedCount}/{aliveIds.length})</div>
        <PlayerGrid players={pub.players} ids={aliveIds} cols={3} skip={[me.pid]} picked={m.vote} onPick={(id) => send({ a: 'vote', target: id })} />
        <button onClick={() => send({ a: 'vote', target: 'skip' })} className={`rounded-xl py-2 font-black ${m.vote === 'skip' ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{t('弃票', 'Abstain')}</button></>}
      {u.phase === 'result' && <div className="rounded-2xl bg-white/10 p-3 text-center">{u.eliminated ? `${by[u.eliminated.pid]?.name} ${t('被放逐，身份是', 'was banished – ')}${EM[u.eliminated.role]}${t(ROLE[u.eliminated.role][1], ROLE[u.eliminated.role][2])}` : t('平票，无人出局', 'Tie – nobody out')}</div>}
      {u.phase === 'over' && <div className="rounded-2xl bg-amber-400/20 border-4 border-amber-400 p-3 text-center pop"><div className="cute text-3xl text-amber-300">{u.winner === 'good' ? t('好人获胜 🎉', 'Good wins 🎉') : t('狼人获胜 🐺', 'Wolves win 🐺')}</div><div className="text-sm mt-1">{u.order.map((i) => `${EM[u.roles[i]]}${by[i]?.name}`).join('  ')}</div></div>}
    </div>
  )
}

export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players)
  const night = u.phase === 'night'
  return <>
    <div className="absolute inset-0 pointer-events-none" style={{ background: night ? 'rgba(10,10,40,.55)' : 'transparent', transition: 'background 1s' }} />
    <div className="absolute cute text-4xl" style={{ left: 40, top: 66 }}>{night ? '🌙' : '☀️'} {t('第', 'Day ')}{u.round}{t('天', '')} · {{ night: t('夜晚', 'Night'), day: t('讨论', 'Discuss'), vote: t('投票', 'Vote'), result: t('结果', 'Result'), over: t('结束', 'Over') }[u.phase]}</div>
    <div className="absolute cute text-4xl text-amber-300" style={{ left: 700, top: 66 }}>{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</div>
    <div className="absolute grid grid-cols-4 gap-4" style={{ left: 40, width: 860, top: 160 }}>
      {u.order.map((id) => <div key={id} className={`rounded-3xl py-3 text-center border-4 ${u.alive[id] ? 'border-white/30 bg-white/10' : 'border-transparent bg-black/30 opacity-50'}`}><div className="text-5xl">{u.alive[id] ? <Avatar a={by[id]?.avatar} size={64} /> : '💀'}</div><div className="font-extrabold truncate px-1">{by[id]?.name}</div>{u.roles && <div className="text-2xl">{EM[u.roles[id]]}</div>}</div>)}
    </div>
    <div className="absolute text-center cute" style={{ left: 40, width: 860, top: 540 }}>
      {night && <div className="text-4xl">🌙 {t('天黑请闭眼…', 'Night falls – eyes closed…')}<div className="text-xl opacity-70 mt-2">{t('所有人保持安静，用手机行动', 'Stay quiet, act on your phones')}</div></div>}
      {u.phase === 'day' && <div className="text-4xl pop">☀️ {u.deaths.length ? <>{t('昨晚死亡', 'Died last night')}：<span className="text-rose-300">{u.deaths.map((d) => name(d)).join('、')}</span> 💀</> : t('平安夜 🕊️', 'A peaceful night 🕊️')}<div className="text-xl opacity-70 mt-2">{t('请当面讨论，谁是狼人？', 'Discuss! Who is the wolf?')}</div></div>}
      {u.phase === 'vote' && <div className="text-4xl">🗳️ {u.votedCount}/{u.order.filter((i) => u.alive[i]).length} {t('已投票', 'voted')}</div>}
      {u.phase === 'result' && <div className="text-4xl pop">{u.eliminated ? <><Avatar a={by[u.eliminated.pid]?.avatar} size="1.3em" />{name(u.eliminated.pid)} {t('被放逐！身份', 'banished – ')}{EM[u.eliminated.role]}</> : t('平票，无人出局', 'Tie – nobody out')}</div>}
      {u.phase === 'over' && <div className="text-6xl pop text-amber-300">{u.winner === 'good' ? t('🎉 好人获胜！', '🎉 Good wins!') : t('🐺 狼人获胜！', '🐺 Wolves win!')}</div>}
    </div>
    <TVPanel>
      <div className="cute text-2xl mb-2">🐺 {t('本局配置', 'Setup')}</div>
      <div className="text-lg opacity-90">{u.counts.n}{t('人', ' players')} · 🐺×{u.counts.wolves} 🔮×1 {u.hasGuard ? '🛡️×1 ' : ''}🧑‍🌾×{u.counts.n - u.counts.wolves - 1 - (u.hasGuard ? 1 : 0)}</div>
      <div className="mt-3 text-lg">{t('存活', 'Alive')}：{u.order.filter((i) => u.alive[i]).length}/{u.counts.n}</div>
      {u.votes && <div className="mt-3 text-sm opacity-90">{Object.entries(u.votes).map(([a, b]) => <div key={a}><Avatar a={by[a]?.avatar} size="1.3em" />{by[a]?.name} → {b === 'skip' ? '—' : by[b]?.name}</div>)}</div>}
    </TVPanel>
  </>
}
