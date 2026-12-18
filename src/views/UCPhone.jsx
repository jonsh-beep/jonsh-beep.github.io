import { useEffect, useState } from 'react'
import { Avatar } from '../components/art/Avatars'
import { LangToggle, RulesOverlay } from '../components'
import { useT } from '../i18n'
import { allGames } from '../mini/registry'

export const ROLE = { civ: ['平民', 'Civilian', '🙂'], spy: ['卧底', 'Undercover', '🕵️'], white: ['白板', 'Mr. White', '⬜'] }

export function GamePicker({ pub, me, send }) {
  const { t } = useT()
  return (
    <div className="grid grid-cols-3 gap-2">
      {allGames().map((g) => (
        <button key={g.id} disabled={!me.isHost || pub.stage !== 'lobby'} onClick={() => send({ type: 'hostGame', game: g.id })}
          className={`rounded-2xl py-2 px-1 text-sm font-black border-4 leading-tight ${pub.game === g.id ? 'bg-amber-400 text-[#35165f] border-white' : 'bg-white/10 border-transparent opacity-70'}`}><div className="text-2xl">{g.icon}</div>{t(g.zh, g.en)}</button>
      ))}
    </div>
  )
}

export function UCLobby({ pub, me, send }) {
  const { t } = useT()
  const mine = pub.players.find((p) => p.id === me.pid)
  const s = pub.ucSettings
  const [open, setOpen] = useState(false)
  const [ca, setCa] = useState(''), [cb, setCb] = useState('')
  return (
    <div className="flex-1 flex flex-col p-4 gap-3 overflow-auto">
      <div className="flex justify-between items-center"><div className="text-xl font-black"><Avatar a={mine?.avatar} size="1.3em" /> {mine?.name} {me.isHost && '👑'}</div><LangToggle /></div>
      <GamePicker pub={pub} me={me} send={send} />
      <div className="rounded-3xl bg-white/10 p-4 text-center">
        <div className="text-5xl">🕵️</div>
        <div className="cute text-2xl mt-1">{t('谁是卧底', 'Undercover')}</div>
        <div className="opacity-80 mt-1">{t('已加入', 'Joined')} {pub.players.length} {t('人（至少 3 人）', 'players (min 3)')}</div>
        <div className="opacity-70 text-sm mt-1">{t('卧底', 'Undercover')} {s.spies}{s.white ? ' + ' + t('白板', 'Mr. White') : ''}</div>
      </div>
      <div className="text-sm opacity-80">{pub.players.map((p) => p.avatar + p.name).join('  ')}</div>
      {me.isHost && (
        <div className="mt-auto">
          <button onClick={() => setOpen(!open)} className="btn bg-indigo-600 w-full">👑 {t('房主控制', 'Host Controls')} {open ? '▾' : '▴'}</button>
          {open && (
            <div className="rounded-3xl bg-white/10 p-3 mt-2 flex flex-col gap-2">
              <div className="font-bold">{t('卧底人数', 'Undercover players')}</div>
              <div className="flex gap-2">{[1, 2, 3].map((n) => <button key={n} onClick={() => send({ type: 'hostUcSettings', spies: n, white: s.white })} className={`flex-1 rounded-xl py-2 font-black ${s.spies === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}</button>)}</div>
              <button onClick={() => send({ type: 'hostUcSettings', spies: s.spies, white: !s.white })} className={`rounded-xl py-2 font-black ${s.white ? 'bg-emerald-500 text-[#35165f]' : 'bg-white/15'}`}>⬜ {t('白板', 'Mr. White')}: {s.white ? t('开', 'On') : t('关', 'Off')}</button>
              <div className="font-bold mt-1">✏️ {t('自定义词组（下一局使用一次）', 'Custom word pair (used once)')}</div>
              <div className="flex gap-2">
                <input value={ca} onChange={(e) => setCa(e.target.value)} placeholder={t('平民词', 'Civilian')} className="w-full rounded-xl bg-black/30 px-3 py-2" />
                <input value={cb} onChange={(e) => setCb(e.target.value)} placeholder={t('卧底词', 'Undercover')} className="w-full rounded-xl bg-black/30 px-3 py-2" />
              </div>
              <button onClick={() => send({ type: 'hostUcCustom', a: ca, b: cb })} className="rounded-xl bg-white/20 py-2 font-bold">{pub.ucCustom ? '✅ ' + t('已设置', 'Set') : t('设置', 'Set')}</button>
              <div className="flex items-center gap-2 mt-1"><span className="text-sm opacity-80">{t('词库已用', 'Words used')} {pub.ucUsed}/{pub.ucTotal}</span>
                <button onClick={() => confirm(t('重置词库记录？', 'Reset word history?')) && send({ type: 'hostUcReset' })} className="ml-auto px-3 py-1 rounded-lg bg-rose-600 text-[#35165f] font-black text-sm">{t('重置词库记录', 'Reset History')}</button></div>
              <div className="font-bold mt-1">{t('踢出玩家', 'Kick players')}</div>
              {pub.players.filter((p) => p.id !== me.pid).map((p) => (
                <div key={p.id} className="flex items-center gap-2"><span><Avatar a={p.avatar} size="1.3em" /> {p.name} {!p.connected && '📴'}</span><button disabled={!p.connected} onClick={() => send({ type: 'hostTransfer', pid: p.id })} className="ml-auto px-3 py-1 rounded-lg bg-amber-400 text-[#35165f] font-black text-sm disabled:opacity-40">{t('设为房主', 'Make host')}</button><button onClick={() => send({ type: 'hostKick', pid: p.id })} className="px-3 py-1 rounded-lg bg-rose-600 text-[#35165f] font-black text-sm">{t('踢出', 'Kick')}</button></div>
              ))}
              <button disabled={!pub.canStart} onClick={() => send({ type: 'hostRules' })} className="btn bg-emerald-500">{t('下一步：规则', 'Next: Rules')}</button>
              {!pub.canStart && <div className="text-sm opacity-70">{t('至少 3 人，且平民人数必须多于卧底方', 'Need 3+ players, civilians must outnumber the undercover side')}</div>}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function UCGame({ pub, me, send }) {
  const { t } = useT()
  const u = pub.uc
  const mine = me.uc
  const [peek, setPeek] = useState(false)
  const [rules, setRules] = useState(false)
  const [guess, setGuess] = useState('')
  const [myVote, setMyVote] = useState(null)
  const [, tick] = useState(0)
  useEffect(() => { const i = setInterval(() => tick((x) => x + 1), 500); return () => clearInterval(i) }, [])
  useEffect(() => { if (!u?.voted.includes(me.pid)) setMyVote(null) }, [u?.voted.length, u?.phase, u?.round])
  if (!u || !mine) return <div className="flex-1 flex items-center justify-center opacity-70 p-6 text-center">{t('这局你是围观群众，等下一局～', 'You are spectating this game.')}</div>
  const byId = Object.fromEntries(pub.players.map((p) => [p.id, p]))
  const nm = (id) => (byId[id] ? byId[id].avatar + ' ' + byId[id].name : '?')
  const alivePlayers = u.players.filter((p) => p.alive)
  const myTurn = u.speaker === me.pid
  const left = u.speakDeadline ? Math.max(0, Math.ceil((u.speakDeadline - Date.now()) / 1000)) : 0
  const voted = u.voted.includes(me.pid)
  const cands = (u.candidates || alivePlayers.map((p) => p.id)).filter((id) => id !== me.pid)
  const seen = u.seen.includes(me.pid)
  const peekProps = { onPointerDown: () => setPeek(true), onPointerUp: () => setPeek(false), onPointerLeave: () => setPeek(false), onPointerCancel: () => setPeek(false), onContextMenu: (e) => e.preventDefault() }
  const hostBtn = { reveal: t('强制开始发言', 'Force start'), speak: t('跳过当前发言人', 'Skip speaker'), vote: t('强制结算投票', 'Force tally'), guess: t('跳过猜词', 'Skip guess'), result: t('下一轮 ▶', 'Next round ▶') }[u.phase]
  return (
    <div className="flex-1 flex flex-col p-3 gap-3 overflow-auto relative">
      <button onClick={() => setRules(true)} className="absolute top-2 right-2 w-9 h-9 rounded-full bg-white/15 font-black z-10">?</button>
      {rules && <RulesOverlay game="undercover" onClose={() => setRules(false)} />}
      <div className="flex items-center gap-2">
        <span className="text-4xl bob"><Avatar a={byId[me.pid]?.avatar} size="1.3em" /></span>
        <div><div className="font-bold">{byId[me.pid]?.name} {!mine.alive && '👻'}</div><div className="text-sm opacity-80">{t('第', 'Round ')}{u.round}{t('轮', '')}</div></div>
      </div>

      <button {...peekProps} className="rounded-[2rem] bg-white/15 border-4 border-dashed border-white/40 py-5 px-3 flex flex-col items-center gap-1 touch-none min-h-[120px] justify-center">
        {peek
          ? mine.white
            ? <div className="cute text-3xl text-amber-300 pop">⬜ {t('你是白板！没有词', 'You are Mr. White – no word!')}</div>
            : <div className="cute text-5xl text-amber-300 pop">{mine.word}</div>
          : <div className="cute text-3xl opacity-70">🙈 {t('按住看词', 'Hold to see word')}</div>}
        <div className="text-xs opacity-60">{t('别让别人看到', 'keep it secret')}</div>
      </button>

      {u.phase === 'reveal' && (
        <div className="rounded-3xl bg-white/10 p-3 text-center flex flex-col gap-2">
          <div>{t('记住你的词，然后点确认', 'Memorise your word, then confirm')} ({u.seen.length}/{pub.players.length})</div>
          <button disabled={seen} onClick={() => send({ type: 'ucSeen' })} className="btn bg-emerald-500">{seen ? t('已确认 ✓', 'Confirmed ✓') : t('我看完了', "I've seen it")}</button>
        </div>
      )}

      {u.phase === 'speak' && (
        <div className="rounded-3xl bg-white/10 p-3 flex flex-col gap-2">
          <div className="font-bold">🎤 {t('发言顺序', 'Speaking order')}</div>
          <div className="flex flex-wrap gap-2">{u.order.map((id, i) => <span key={id} className={`px-3 py-1 rounded-full ${i === u.turn ? 'bg-amber-400 text-[#35165f] font-black' : i < u.turn ? 'opacity-40 line-through' : 'bg-white/15'}`}>{i + 1}. {nm(id)}</span>)}</div>
          {myTurn
            ? <div className="rounded-2xl bg-amber-400/25 border-4 border-amber-400 p-3 pop text-center"><div className="cute text-2xl text-amber-300">{t('轮到你发言啦！', 'Your turn to speak!')} ⏱ {left}s</div><button onClick={() => send({ type: 'ucDone' })} className="btn bg-emerald-500 w-full mt-2">{t('说完了 ✓', 'Done ✓')}</button></div>
            : <div className="text-center opacity-80">{t('请听', 'Listen to')} {nm(u.speaker)} ⏱ {left}s</div>}
        </div>
      )}

      {u.phase === 'vote' && (
        <div className="rounded-3xl bg-white/10 p-3 flex flex-col gap-2">
          <div className="font-bold">🗳️ {t('秘密投票：谁是卧底？', 'Secret vote: who is the undercover?')} ({u.voted.length}/{alivePlayers.length})</div>
          {u.note === 'tie-revote' && <div className="text-amber-300 font-bold">{t('平票！只能投给平局的人', 'Tie! Vote among the tied players')}</div>}
          {!mine.alive ? <div className="opacity-70 text-center">{t('你已出局，围观中 👀', 'You are out – spectating 👀')}</div>
            : voted ? <div className="text-center text-emerald-300 font-black">{t('已投票', 'Voted')} ✓ {myVote ? nm(myVote) : ''}</div>
            : <div className="grid grid-cols-2 gap-2">{cands.map((id) => <button key={id} onClick={() => { setMyVote(id); send({ type: 'ucVote', target: id }) }} className="btn bg-rose-500 !text-base !py-3">{nm(id)}</button>)}</div>}
        </div>
      )}

      {u.phase === 'guess' && (
        <div className="rounded-3xl bg-white/10 p-3 flex flex-col gap-2 text-center">
          <div className="cute text-2xl">⬜ {t('白板被投出：', 'Mr. White is out: ')}{nm(u.elim.id)}</div>
          {u.elim.id === me.pid
            ? <><div>{t('猜猜平民的词，猜对直接获胜！', "Guess the civilians' word – win if right!")}</div>
              <input value={guess} onChange={(e) => setGuess(e.target.value)} className="rounded-xl bg-black/30 px-3 py-3 text-2xl text-center" />
              <button disabled={!guess.trim()} onClick={() => send({ type: 'ucGuess', text: guess })} className="btn bg-emerald-500">{t('提交', 'Submit')}</button></>
            : <div className="opacity-80">{t('等待白板猜词…', 'Waiting for the guess…')}</div>}
        </div>
      )}

      {u.phase === 'result' && (
        <div className="rounded-3xl bg-white/10 p-3 text-center pop">
          {u.elim
            ? <><div className="cute text-3xl">{nm(u.elim.id)} {t('出局！', 'is out!')}</div><div className="text-xl mt-1">{ROLE[u.elim.role][2]} {t(ROLE[u.elim.role][0], ROLE[u.elim.role][1])}</div>
              {u.guess && !u.guess.ok && u.guess.text && <div className="opacity-80 text-sm mt-1">{t('白板猜的是', 'Guessed')}「{u.guess.text}」{t('，错了', ' – wrong')}</div>}</>
            : <div className="cute text-2xl">{t('再次平票，无人出局', 'Tied again – nobody is out')}</div>}
        </div>
      )}

      {u.phase === 'over' && (
        <div className="rounded-3xl bg-amber-400/20 border-4 border-amber-400 p-3 text-center pop">
          <div className="cute text-3xl text-amber-300">{{ civ: t('平民获胜 🎉', 'Civilians win 🎉'), spy: t('卧底获胜 🕵️', 'Undercover wins 🕵️'), white: t('白板获胜 ⬜', 'Mr. White wins ⬜') }[u.winner]}</div>
          <div className="mt-1">{t('你的身份', 'You were')}：{mine.role && ROLE[mine.role][2]} {mine.role && t(ROLE[mine.role][0], ROLE[mine.role][1])}</div>
          <div className="mt-1 text-sm opacity-90">{t('平民词', 'Civilian')}: <b>{u.pair[0]}</b> · {t('卧底词', 'Undercover')}: <b>{u.pair[1]}</b></div>
        </div>
      )}

      {me.isHost && (
        <div className="mt-auto flex flex-col gap-2">
          {u.phase === 'over'
            ? <><button onClick={() => send({ type: 'hostUcAgain' })} className="btn bg-emerald-500">{t('再来一局（新词）', 'Play again (new words)')}</button>
              <button onClick={() => send({ type: 'hostLobby' })} className="rounded-xl bg-white/10 py-2 text-sm">{t('回到大厅', 'Back to lobby')}</button></>
            : <><button onClick={() => send({ type: 'hostUcNext' })} className="btn bg-amber-400">{hostBtn}</button>
              <button onClick={() => confirm(t('结束游戏回到大厅？', 'End game and go to lobby?')) && send({ type: 'hostLobby' })} className="rounded-xl bg-white/10 py-2 text-sm">{t('回到大厅', 'Back to lobby')}</button></>}
        </div>
      )}
    </div>
  )
}
