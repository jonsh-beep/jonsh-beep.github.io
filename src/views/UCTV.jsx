import { Card } from '../components'
import { Avatar } from '../components/art/Avatars'
import { ROLE } from './UCPhone'
import { word as say, UC_EN } from '../data/english/words'

export default function UCTV({ v, t, name }) {
  const u = v.uc
  const left = u.speakDeadline ? Math.max(0, Math.ceil((u.speakDeadline - Date.now()) / 1000)) : 0
  const players = v.players.filter((p) => u.players.some((x) => x.id === p.id))
  const info = Object.fromEntries(u.players.map((p) => [p.id, p]))
  const votesFor = (id) => (u.lastVotes ? Object.values(u.lastVotes).filter((x) => x === id).length : 0)
  const title = { reveal: t('🙈 请在手机上看词', '🙈 Check your word on your phone'), speak: t('🎤 轮流发言', '🎤 Speaking round'), vote: t('🗳️ 投票时间', '🗳️ Vote time'), guess: t('⬜ 白板猜词', '⬜ Mr. White guesses'), result: t('📢 投票结果', '📢 Vote result'), over: t('🏁 游戏结束', '🏁 Game over') }[u.phase]
  const winner = { civ: t('平民获胜 🎉', 'Civilians win 🎉'), spy: t('卧底获胜 🕵️', 'Undercover wins 🕵️'), white: t('白板获胜 ⬜', 'Mr. White wins ⬜') }[u.winner]
  return (
    <>
      <div className="absolute cute text-4xl" style={{ left: 40, top: 62 }}>{title} <span className="text-xl opacity-70 ml-2">{t('第', 'R')}{u.round}{t('轮', '')}</span></div>

      <div className="absolute flex flex-wrap gap-4 justify-center content-start" style={{ left: 30, top: 125, width: 900, height: 400 }}>
        {players.map((p) => {
          const x = info[p.id]
          const speaking = u.speaker === p.id
          const order = u.order.indexOf(p.id)
          const out = !x.alive
          return (
            <div key={p.id} className={`relative tvpanel rounded-[1.75rem] p-3 w-[205px] text-center transition ${speaking ? 'border-amber-300 scale-105 bob' : 'border-amber-500'} ${out ? 'opacity-60' : ''}`} style={{ background: speaking ? '#fff0c4' : undefined }}>
              <div className="text-5xl">{out ? '👻' : <Avatar a={p.avatar} size={64} />}</div>
              <div className="font-extrabold text-xl truncate">{p.name}</div>
              <div className="h-7 text-base font-black">
                {out && x.role && <span className="text-rose-300">❌ {ROLE[x.role][2]} {t(ROLE[x.role][0], ROLE[x.role][1])}</span>}
                {!out && u.phase === 'reveal' && (u.seen.includes(p.id) ? <span className="text-emerald-300">✅ {t('已看词', 'Seen')}</span> : <span className="opacity-60">⏳</span>)}
                {!out && u.phase === 'vote' && (u.voted.includes(p.id) ? <span className="text-emerald-300">🗳️ {t('已投', 'Voted')}</span> : <span className="opacity-60">⏳</span>)}
                {!out && u.phase === 'over' && x.role && <span>{ROLE[x.role][2]} {t(ROLE[x.role][0], ROLE[x.role][1])}</span>}
              </div>
              {u.phase === 'over' && <div className="text-2xl font-black">{x.word ? '「' + say(t, x.word, UC_EN) + '」' : t('（没有词）', '(no word)')}</div>}
              {(u.phase === 'result' || u.phase === 'over') && votesFor(p.id) > 0 && <div className="absolute -top-3 -right-3 bg-rose-500 text-[#35165f] rounded-full w-11 h-11 flex items-center justify-center font-black text-lg pop border-2 border-white">{votesFor(p.id)}🗳</div>}
              {u.phase === 'speak' && order >= 0 && <div className="absolute -top-3 -left-3 bg-white text-[#35165f] rounded-full w-9 h-9 flex items-center justify-center font-black border-2 border-amber-300">{order + 1}</div>}
              {speaking && <div className="text-amber-200 font-black text-lg">🎤 ⏱ {left}s</div>}
            </div>
          )
        })}
      </div>

      <div className="absolute text-center" style={{ left: 30, top: 540, width: 900 }}>
        {u.phase === 'reveal' && <div className="cute text-3xl">{t('按住手机上的按钮看词，看完点「我看完了」', 'Hold the phone button to see your word, then confirm')} ({u.seen.length}/{players.length})</div>}
        {u.phase === 'speak' && <div className="cute text-4xl text-amber-300 pop" key={u.speaker}>🎤 {t('轮到', "It's")} {name(u.speaker)} {t('发言！', 'to speak!')}</div>}
        {u.phase === 'vote' && <div className="cute text-3xl">{u.note === 'tie-revote' ? <span className="text-amber-300">{t('⚖️ 平票！平局的人再投一次', '⚖️ Tie! Re-vote among tied players')}</span> : t('手机上秘密投票…', 'Vote secretly on your phones…')} ({u.voted.length}/{players.filter((p) => info[p.id].alive).length})</div>}
        {u.phase === 'guess' && <div className="cute text-3xl text-amber-300 pop">⬜ {name(u.elim.id)} {t('是白板！正在猜平民的词…', 'is Mr. White! Guessing the civilians’ word…')}</div>}
        {u.phase === 'result' && (u.elim
          ? <div className="cute text-4xl text-rose-200 pop">{name(u.elim.id)} {t('出局！身份：', 'is out! Identity: ')}<span className="text-amber-300">{ROLE[u.elim.role][2]} {t(ROLE[u.elim.role][0], ROLE[u.elim.role][1])}</span></div>
          : <div className="cute text-3xl pop">{t('再次平票，无人出局', 'Tied again – nobody is out')}</div>)}
        {u.phase === 'over' && <div className="pop tvpanel inline-block px-8 py-3">
          <div className="cute text-5xl" style={{ color: '#a8540a' }}>{winner}</div>
          <div className="flex gap-10 justify-center mt-2">
            <div><div className="text-xl font-black">{t('平民词', 'Civilian word')}</div><div className="cute text-5xl" style={{ color: '#1f7a4d' }}>{say(t, u.pair[0], UC_EN)}</div></div>
            <div><div className="text-xl font-black">{t('卧底词', 'Undercover word')}</div><div className="cute text-5xl" style={{ color: '#c4303c' }}>{say(t, u.pair[1], UC_EN)}</div></div>
          </div>
        </div>}
      </div>

      <div className="tvpanel absolute p-4" style={{ left: 960, top: 64, width: 305, bottom: 20, }}>
        <h3 className="text-2xl mb-2">🕵️ {t('本局设置', 'This game')}</h3>
        <div className="text-lg">{t('玩家', 'Players')} {players.length} · {t('卧底', 'Undercover')} {u.spyCount}{u.hasWhite ? ' + ' + t('白板', 'Mr. White') : ''}</div>
        <div className="text-lg opacity-80">{t('存活', 'Alive')} {u.players.filter((p) => p.alive).length}/{u.players.length}</div>
        {u.phase === 'speak' && (
          <div className="mt-3">
            <div className="font-black mb-1">{t('发言顺序', 'Speaking order')}</div>
            {u.order.map((id, i) => <div key={id} className={`text-lg py-0.5 ${i === u.turn ? 'text-amber-300 font-black' : i < u.turn ? 'opacity-40 line-through' : ''}`}>{i + 1}. {name(id)} {i === u.turn && '🎤'}</div>)}
          </div>
        )}
        {(u.phase === 'result' || u.phase === 'over') && u.lastVotes && (
          <div className="mt-3">
            <div className="font-black mb-1">🗳️ {t('谁投了谁', 'Who voted whom')}</div>
            {Object.entries(u.lastVotes).map(([a, b]) => <div key={a} className="text-base">{name(a)} → {name(b)}</div>)}
          </div>
        )}
        <div className="absolute bottom-3 left-4 right-4 text-xs opacity-60">{t('词库', 'Words')} {v.ucUsed}/{v.ucTotal}{v.ucNote === 'reset' && ' · ' + t('词库已用完，已重新开始', 'bank exhausted – restarted')}</div>
      </div>
    </>
  )
}
