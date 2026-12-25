import { useState } from 'react'
import { Avatar } from '../../components/art/Avatars'
import * as E from './engine'
import { CardImg, secs, byIdOf, TVPanel, PlayerGrid, Spectator, RulesBox, R, Who } from '../ui'

export const id = 'avalon', icon = '🏰', zh = '阿瓦隆', en = 'Avalon', min = 5, max = 10
export { defaults } from './engine'
export const create = E.create, handle = E.handle, onTimer = E.onTimer, pub = E.pub, priv = E.priv

const ROLE = { merlin: ['🧙', '梅林', 'Merlin', '你知道谁是坏人，但不能暴露！否则刺客会杀你。', 'You see the evil players – but stay hidden or the Assassin will find you!'], percival: ['🛡️', '派西维尔', 'Percival', '你能看到两位「法师」：一个是梅林，一个是莫甘娜。', 'You see two wizards: one is Merlin, one is Morgana.'], servant: ['⚔️', '忠臣', 'Loyal Servant', '你是好人，没有特殊信息。', 'Good, with no special knowledge.'], assassin: ['🗡️', '刺客', 'Assassin', '好人完成 3 个任务后，你有一次机会指认梅林。', 'If good wins 3 quests, you get one shot at Merlin.'], morgana: ['🧙‍♀️', '莫甘娜', 'Morgana', '你伪装成梅林来迷惑派西维尔。', 'You appear as Merlin to Percival.'], minion: ['😈', '爪牙', 'Minion', '你是坏人，认识你的同伴。', 'Evil – you know your allies.'] }

export function Rules({ big }) {
  return <RulesBox big={big}>
    <R k="目标 Goal">好人要成功完成 3 个任务；坏人要让 3 个任务失败，或让 5 次组队被否决。没有人会被淘汰！ / Good needs 3 successful quests; evil needs 3 failures (or 5 rejected teams). Nobody is eliminated!</R>
    <R k="组队 Team">每轮队长选出指定人数的队伍，然后所有人同时投「赞成/反对」，过半赞成才通过。投票结果会公开。 / The leader picks a team; everyone votes approve/reject publicly. Majority needed.</R>
    <R k="任务 Quest">队员在手机上秘密选「成功」或「破坏」。好人只能选成功；只要出现破坏就会失败（第 4 轮 7 人以上需要 2 张）。 / Team members secretly choose Success or Fail. Good can only succeed.</R>
    <R k="身份 Roles">梅林能看到坏人，派西维尔能看到「梅林和莫甘娜」，坏人互相认识。好人胜利后，刺客可指认梅林逆转！ / Merlin sees evil, Percival sees Merlin+Morgana, evil know each other. The Assassin can win by naming Merlin.</R>
  </RulesBox>
}
const Quests = ({ qs, cur, t }) => <div className="flex gap-2 justify-center">{qs.map((q, i) => <div key={i} className={`w-14 h-14 rounded-full flex flex-col items-center justify-center font-black border-4 ${q.result === 'success' ? 'bg-sky-500 border-sky-200' : q.result === 'fail' ? 'bg-rose-600 border-rose-300' : i === cur ? 'bg-amber-400/30 border-amber-300' : 'bg-white/10 border-white/20'}`}><div className="text-lg">{q.result === 'success' ? '✔' : q.result === 'fail' ? '✖' : q.size}</div>{q.needFails > 1 && <div className="text-[9px]">×2</div>}</div>)}</div>

export function Phone({ pub, me, send, t }) {
  const u = pub.mg, m = me.mg
  const [peek, setPeek] = useState(false)
  const [sel, setSel] = useState([])
  const key = u?.phase + u?.q + u?.rejects
  const [k0, setK0] = useState(key)
  if (k0 !== key) { setK0(key); setSel([]) }
  if (!m) return <Spectator t={t} />
  const by = byIdOf(pub.players), nm = (p) => <Who key={p} p={by[p]} />
  const r = ROLE[m.role]
  const pk = { onPointerDown: () => setPeek(true), onPointerUp: () => setPeek(false), onPointerLeave: () => setPeek(false), onPointerCancel: () => setPeek(false), onContextMenu: (e) => e.preventDefault() }
  const amLeader = u.leader === me.pid
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto">
      <button {...pk} className="rounded-3xl bg-white/15 border-4 border-dashed border-white/40 py-2 touch-none">
        {peek ? <div className="pop"><CardImg n={'av-' + m.role} w={140} style={{ margin: '0 auto' }} /><div className="cute text-2xl text-amber-300 mt-1">{t(r[1], r[2])}</div><div className="text-xs px-2 opacity-90">{t(r[3], r[4])}</div>
          {m.seen.length > 0 && <div className="text-sm mt-1">{m.seen.map((s) => `${s.k === 'evil' ? '😈' : s.k === 'wizard' ? '🧙' : '🤝'} ${by[s.p]?.name}`).join('  ')}</div>}</div>
          : <div className="cute text-xl opacity-70">🙈 {t('按住查看身份', 'Hold to see your role')}</div>}
      </button>
      <Quests qs={u.quests} cur={u.q} t={t} />
      <div className="text-center text-sm opacity-80">{t('队长', 'Leader')}：{u.leader ? nm(u.leader) : ''} · {t('被否决', 'Rejects')} {u.rejects}/5 · <span className="text-amber-300 font-black">{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</span></div>

      {u.phase === 'team' && (amLeader ? <>
        <div className="cute text-lg text-amber-300 text-center">{t('你是队长！选', 'You lead! Pick')} {u.size} {t('人', 'players')}</div>
        <PlayerGrid players={pub.players} ids={u.order} cols={3} picked={null} onPick={(p) => setSel(sel.includes(p) ? sel.filter((x) => x !== p) : [...sel, p])} />
        <div className="text-center text-sm">{sel.map((p) => <Avatar key={p} a={by[p]?.avatar} size="1.5em" />)} ({sel.length}/{u.size})</div>
        <button disabled={sel.length !== u.size} onClick={() => send({ a: 'team', team: sel })} className="btn bg-emerald-500">{t('提交队伍', 'Propose team')}</button></>
        : <div className="text-center opacity-80 py-4">{nm(u.leader)} {t('正在组队…', 'is choosing a team…')}</div>)}

      {(u.phase === 'vote' || u.phase === 'votereveal' || u.phase === 'quest') && <div className="rounded-2xl bg-white/10 p-2 text-center text-sm">{t('队伍', 'Team')}：{u.team.map((p) => <span key={p} className="mr-2">{nm(p)}</span>)}</div>}
      {u.phase === 'vote' && <>
        <div className="cute text-lg text-center">🗳️ {t('是否赞成这个队伍？', 'Approve this team?')} ({u.voted.length}/{u.order.length})</div>
        <div className="grid grid-cols-2 gap-3"><button onClick={() => send({ a: 'vote', v: 'yes' })} className={`btn ${m.vote === 'yes' ? 'bg-amber-400' : 'bg-emerald-500'}`}>👍 {t('赞成', 'Approve')}</button><button onClick={() => send({ a: 'vote', v: 'no' })} className={`btn ${m.vote === 'no' ? 'bg-amber-400' : 'bg-rose-500'}`}>👎 {t('反对', 'Reject')}</button></div></>}
      {u.phase === 'votereveal' && u.votes && <div className="text-center cute text-xl text-rose-300">{t('队伍被否决', 'Team rejected')}</div>}
      {u.phase === 'quest' && (m.onTeam
        ? <><div className="cute text-lg text-center text-amber-300">{t('任务进行中：秘密选择', 'Secret choice')}</div><div className="grid grid-cols-2 gap-3"><button onClick={() => send({ a: 'play', v: 'success' })} className={`btn ${m.play === 'success' ? 'bg-amber-400' : 'bg-sky-500'}`}>✔ {t('成功', 'Success')}</button><button disabled={!m.evil} onClick={() => send({ a: 'play', v: 'fail' })} className={`btn ${m.play === 'fail' ? 'bg-amber-400' : 'bg-rose-600'} ${!m.evil ? 'opacity-30' : ''}`}>✖ {t('破坏', 'Fail')}</button></div>{!m.evil && <div className="text-xs text-center opacity-70">{t('好人只能选成功', 'Good can only choose Success')}</div>}</>
        : <div className="text-center opacity-80 py-4">{t('任务进行中…', 'Quest in progress…')} {u.played}/{u.team.length}</div>)}
      {u.phase === 'questresult' && <div className="text-center cute text-2xl pop">{u.quests.filter((q) => q.result).slice(-1).map((q, i) => <span key={i}>{q.result === 'success' ? '✔ ' + t('任务成功！', 'Quest succeeded!') : `✖ ${t('任务失败！', 'Quest failed!')} (${q.fails} ${t('张破坏', 'fail')})`}</span>)}</div>}
      {u.phase === 'snipe' && (m.role === 'assassin' ? <><div className="cute text-lg text-center text-rose-300">🗡️ {t('指认梅林！', 'Name Merlin!')}</div><PlayerGrid players={pub.players} ids={u.order.filter((p) => p !== me.pid)} cols={3} onPick={(p) => send({ a: 'snipe', target: p })} /></> : <div className="text-center cute text-xl py-4">🗡️ {t('刺客正在寻找梅林…', 'The Assassin hunts Merlin…')}</div>)}
      {u.phase === 'over' && <div className="rounded-2xl bg-amber-400/20 border-4 border-amber-400 p-3 text-center pop"><div className="cute text-3xl text-amber-300">{u.winner === 'good' ? t('好人获胜 🎉', 'Good wins 🎉') : t('坏人获胜 😈', 'Evil wins 😈')}</div><div className="text-sm mt-1">{u.order.map((p) => `${ROLE[u.roles[p]][0]}${by[p]?.name}`).join('  ')}</div></div>}
    </div>
  )
}
export function TV({ v, t, name }) {
  const u = v.mg, by = byIdOf(v.players)
  const title = { team: t('队长组队', 'Team building'), vote: t('全员投票', 'Team vote'), votereveal: t('投票结果：否决', 'Vote result: rejected'), quest: t('任务进行中', 'Quest in progress'), questresult: t('任务结果', 'Quest result'), snipe: t('刺客出手！', 'Assassin strikes!'), over: t('游戏结束', 'Game over') }[u.phase]
  const lq = [...u.quests].reverse().find((q) => q.result)
  return <>
    <div className="absolute cute text-3xl" style={{ left: 40, top: 66, color: '#fff', textShadow: '0 2px 0 #24292e, 0 0 6px #24292e' }}>🏰 {title}</div>
    <div className="absolute cute text-3xl text-amber-300" style={{ left: 700, top: 66, color: '#fff', textShadow: '0 2px 0 #24292e, 0 0 6px #24292e' }}>{u.deadline ? `⏱ ${secs(u.deadline)}s` : ''}</div>
    <div className="absolute" style={{ left: 0, top: 0 }}>{u.quests.map((q, i) => <div key={i} style={{ position: 'absolute', left: [211, 429, 650, 867, 1088][i] - 48, top: 372 }} className={`w-24 h-24 rounded-full flex flex-col items-center justify-center cute border-8 ${q.result === 'success' ? 'bg-sky-500 border-sky-200' : q.result === 'fail' ? 'bg-rose-600 border-rose-300' : i === u.q && u.phase !== 'over' ? 'bg-amber-400/30 border-amber-300 bob' : 'bg-white/10 border-white/20'}`}><div className="text-4xl">{q.result === 'success' ? '✔' : q.result === 'fail' ? '✖' : q.size}</div>{q.needFails > 1 && !q.result && <div className="text-xs">{t('需2张破坏', '2 fails')}</div>}</div>)}</div>
    <div className="absolute flex gap-2 items-center rounded-full px-3 py-1 tvpanel" style={{ left: 40, top: 108 }}>{[1, 2, 3, 4, 5].map((i) => <div key={i} className={`w-8 h-8 rounded-full text-center font-black ${i <= u.rejects ? 'bg-rose-500' : 'bg-white/10'}`}>{i}</div>)}<span className="ml-2 opacity-70">{t('连续否决', 'rejected teams')}</span></div>
    <div className="absolute flex gap-3 justify-center" style={{ left: 40, width: 1200, top: 520 }}>
      {u.order.map((id) => <div key={id} style={{ width: 120 }} className={`rounded-3xl py-1 text-center border-4 ${u.team.includes(id) ? 'border-amber-300 bg-amber-300/20' : 'border-white/20 bg-white/10'} ${u.leader === id ? 'ring-4 ring-sky-300' : ''}`}>
        <div className="text-4xl"><Avatar a={by[id]?.avatar} size="1.3em" />{u.leader === id && '👑'}</div><div className="font-bold truncate text-sm px-1">{by[id]?.name}</div>
        <div className="text-xl">{u.votes && u.votes[id] ? (u.votes[id] === 'yes' ? '👍' : '👎') : u.phase === 'vote' ? (u.voted.includes(id) ? '🗳️' : '🤔') : ''}{u.roles && ` ${{ merlin: '🧙', percival: '🛡️', servant: '⚔️', assassin: '🗡️', morgana: '🧙‍♀️', minion: '😈' }[u.roles[id]]}`}{u.sniped === id && '🎯'}</div>
      </div>)}
    </div>
    <div className="absolute text-center cute pop" style={{ left: 40, width: 1200, top: 648, color: '#fff', textShadow: '0 2px 0 #24292e, 0 0 6px #24292e' }}>
      {u.phase === 'team' && <div className="text-3xl">👑 {name(u.leader)}：{t('请选择', 'pick')} {u.size} {t('人出任务', 'for the quest')}</div>}
      {u.phase === 'vote' && <div className="text-3xl">🗳️ {u.voted.length}/{u.order.length}</div>}
      {u.phase === 'quest' && <div className="text-3xl">🛡️ {t('队员正在秘密选择…', 'Team is choosing secretly…')} {u.played}/{u.team.length}</div>}
      {u.phase === 'questresult' && lq && <div className="text-5xl">{lq.result === 'success' ? <span className="text-sky-300">✔ {t('任务成功！', 'SUCCESS!')}</span> : <span className="text-rose-300">✖ {t('任务失败！', 'FAIL!')} · {lq.fails} {t('张破坏', 'sabotage')}</span>}</div>}
      {u.phase === 'snipe' && <div className="text-4xl text-rose-300">🗡️ {t('刺客正在指认梅林…', 'The Assassin chooses…')}</div>}
      {u.phase === 'over' && <div className="text-5xl text-amber-300">{u.winner === 'good' ? t('🎉 好人获胜！', '🎉 Good wins!') : t('😈 坏人获胜！', '😈 Evil wins!')}<div className="text-xl mt-2 opacity-80">{u.why === 'merlin' ? t('刺客找到了梅林', 'The Assassin found Merlin') : u.why === 'rejects' ? t('5 次组队被否决', '5 rejected teams') : u.why === 'quests' ? t('3 次任务失败', '3 failed quests') : t('刺客没有找到梅林', 'Merlin survived')}</div></div>}
    </div>
    <div className="absolute rounded-xl px-3 py-1 tvpanel text-xs" style={{ right: 20, top: 108, maxWidth: 360 }}>🏰 {u.order.length}{t('人', ' players')} · 🧙{t('梅林', 'Merlin')} 🛡️{t('派西维尔', 'Percival')} 🗡️{t('刺客', 'Assassin')} 🧙‍♀️{t('莫甘娜', 'Morgana')}</div>
  </>
}
