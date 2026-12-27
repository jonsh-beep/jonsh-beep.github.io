import { useState } from 'react'
import { MINI, allGames } from '../mini/registry'
import { GamePicker } from './UCPhone'
import { LangToggle, MeChip } from '../components'
import { useT } from '../i18n'
import { Avatar } from '../components/art/Avatars'
import { GameIcon, UiIcon } from '../components/art/Art'

export default function MiniLobby({ pub, me, send, panel = false }) {
  const { t } = useT()
  const G = MINI[pub.game]
  const mine = pub.players.find((p) => p.id === me.pid)
  const [open, setOpen] = useState(panel)
  const Settings = G.Settings
  return (
    <div className="flex-1 flex flex-col p-4 gap-3 overflow-auto">
      <div className="flex justify-between items-center"><MeChip p={mine} host={me.isHost} /><LangToggle /></div>
      {!panel && <GamePicker pub={pub} me={me} send={send} />}
      <div className="rounded-3xl bg-white/10 p-4 text-center">
        <div className="text-5xl"><GameIcon id={G.id} icon={G.icon} size={2} /></div>
        <div className="cute text-2xl mt-1">{t(G.zh, G.en)}</div>
        <div className="opacity-80 mt-1">{t('已加入', 'Joined')} {pub.players.length} {t('人', 'players')}（{G.min}–{G.max}）</div>
      </div>
      <div className="flex flex-wrap gap-2 text-sm">{pub.players.map((p) => <span key={p.id} className="flex items-center gap-1 rounded-full bg-white/15 pl-1 pr-3 py-0.5"><Avatar a={p.avatar} size={26} />{p.name}</span>)}</div>
      {me.isHost && (
        <div className="mt-auto">
          {!panel && <button onClick={() => setOpen(!open)} className="btn bg-indigo-600 w-full"><UiIcon name="crown" /> {t('房主控制', 'Host Controls')} {open ? '▾' : '▴'}</button>}
          {open && (
            <div className="rounded-3xl bg-white/10 p-3 mt-2 flex flex-col gap-2">
              {Settings && <Settings settings={pub.mgSettings} set={(s) => send({ type: 'hostMgSettings', settings: s })} />}
              <div className="font-bold mt-1">🤖 {t('电脑玩家', 'Computer players')} {pub.botSupport === 'full' ? <span className="text-emerald-600 text-xs">· {t('支持', 'bots OK')}</span> : <span className="text-rose-600 text-xs">· {t('需真人游玩', 'Humans only')}</span>}</div>
              {pub.botSupport === 'full' && <div className="flex gap-2 flex-wrap">
                <button disabled={pub.players.length >= G.max} onClick={() => send({ type: 'hostAddBot' })} className="btn bg-sky-500 flex-1">＋ {t('添加电脑', 'Add Bot')}</button>
                <button disabled={!pub.botCount} onClick={() => send({ type: 'hostRemoveBots' })} className="btn bg-rose-400 flex-1">－ {t('移除电脑', 'Remove Bots')}</button>
                {pub.players.length < G.min && <button onClick={() => send({ type: 'hostFillBots' })} className="btn bg-amber-400 w-full">⚡ {t('一键补齐人数', 'Auto-fill to minimum')}</button>}
              </div>}
              <div className="font-bold mt-1">{t('踢出玩家', 'Kick players')}</div>
              {pub.players.filter((p) => p.id !== me.pid).map((p) => (
                <div key={p.id} className="flex items-center gap-2"><span><Avatar a={p.avatar} size="1.3em" /> {p.name} {!p.connected && '📴'}</span><button disabled={!p.connected || p.bot} onClick={() => send({ type: 'hostTransfer', pid: p.id })} className="ml-auto px-3 py-1 rounded-lg bg-amber-400 text-[#35165f] font-black text-sm disabled:opacity-40">{t('设为房主', 'Make host')}</button><button onClick={() => send({ type: 'hostKick', pid: p.id })} className="px-3 py-1 rounded-lg bg-rose-600 text-[#35165f] font-black text-sm">{t('踢出', 'Kick')}</button></div>
              ))}
              <button disabled={!pub.canStart} onClick={() => send({ type: 'hostRules' })} className="btn bg-emerald-500">{t('下一步：规则', 'Next: Rules')}</button>
              {!pub.canStart && <div className="text-sm opacity-70">{t('需要', 'Need')} {G.min}–{G.max} {t('位玩家', 'players')}</div>}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// on screens that only run a clock: everyone taps this and the game moves on at once
function ReadyBar({ skip, mine, send, t }) {
  const count = `${skip.on.length}/${skip.ids.length}`
  return (
    <div className="p-3 pt-1 pb-2 shrink-0">
      <button onClick={() => send({ type: 'skipWait', on: !mine })} aria-pressed={mine} className={`btn w-full !py-3 ${mine ? 'bg-amber-400' : 'bg-sky-500'}`}>{mine ? t(`已准备 ${count} · 等大家`, `Ready ${count} · waiting for the others`) : t(`✓ 准备好了，继续 ${count}`, `✓ Ready, carry on ${count}`)}</button>
    </div>
  )
}

export function MiniGame({ pub, me, send }) {
  const { t } = useT()
  const G = MINI[pub.game]
  const Phone = G.Phone
  if (!pub.mg) return <div className="flex-1 flex items-center justify-center opacity-70">{t('加载中…', 'Loading…')}</div>
  return (
    <div className="flex-1 flex flex-col overflow-hidden relative">
      <Phone pub={pub} me={me} send={(m) => send({ type: 'mg', ...m })} t={t} />
      {pub.skip?.ids.includes(me.pid) && <ReadyBar skip={pub.skip} mine={pub.skip.on.includes(me.pid)} send={send} t={t} />}
      {me.isHost && (
        <div className="p-3 pt-0 flex gap-2">
          {pub.mg.phase === 'over'
            ? <><button onClick={() => send({ type: 'hostMgAgain' })} className="btn bg-emerald-500 flex-1 !py-2">{t('再来一局', 'Play again')}</button>
              <button onClick={() => send({ type: 'hostLobby' })} className="rounded-xl bg-white/10 px-4 text-sm">{t('大厅', 'Lobby')}</button></>
            : <><button onClick={() => send({ type: 'mg', a: 'next' })} className="btn bg-amber-400 flex-1 !py-2 !text-base">👑 {t('跳过 / 下一步', 'Skip / next')}</button>
              <button onClick={() => confirm(t('结束游戏回到大厅？', 'End game and go to lobby?')) && send({ type: 'hostLobby' })} className="rounded-xl bg-white/10 px-4 text-sm">{t('大厅', 'Lobby')}</button></>}
        </div>
      )}
    </div>
  )
}
