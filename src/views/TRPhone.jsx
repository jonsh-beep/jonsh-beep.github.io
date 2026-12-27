import { Who } from '../mini/ui'
import { useEffect, useState } from 'react'
import { Avatar } from '../components/art/Avatars'
import MapView from '../territory/MapView'
import { ZONES, COLORS, BONUS_INFO } from '../territory/map'
import { TRAP_COST } from '../territory/engine'
import { GamePicker } from './UCPhone'
import { LangToggle, RulesOverlay, MeChip } from '../components'
import { useT } from '../i18n'
import { UiIcon } from '../components/art/Art'

export function TRLobby({ pub, me, send, panel = false }) {
  const { t } = useT()
  const mine = pub.players.find((p) => p.id === me.pid)
  const [open, setOpen] = useState(panel)
  return (
    <div className="flex-1 flex flex-col p-4 gap-3 overflow-auto">
      <div className="flex justify-between items-center"><MeChip p={mine} host={me.isHost} /><LangToggle /></div>
      {!panel && <GamePicker pub={pub} me={me} send={send} />}
      <div className="rounded-3xl bg-white/10 p-4 text-center">
        <div className="text-5xl">🗺️</div>
        <div className="cute text-2xl mt-1">{t('领地争夺战', 'Territory')}</div>
        <div className="opacity-80 mt-1">{t('已加入', 'Joined')} {pub.players.length} {t('人（2–8 人）', 'players (2–8)')}</div>
        <div className="opacity-70 text-sm mt-1">{pub.trSettings.rounds} {t('轮', 'rounds')}</div>
      </div>
      <div className="text-sm opacity-80">{pub.players.map((p) => <span key={p.id} className="mr-2"><Who p={p} /></span>)}</div>
      {me.isHost && (
        <div className="mt-auto">
          {!panel && <button onClick={() => setOpen(!open)} className="btn bg-indigo-600 w-full"><UiIcon name="crown" /> {t('房主控制', 'Host Controls')} {open ? '▾' : '▴'}</button>}
          {open && (
            <div className="rounded-3xl bg-white/10 p-3 mt-2 flex flex-col gap-2">
              <div className="font-bold">{t('回合数', 'Rounds')}</div>
              <div className="flex gap-2">{[6, 7, 8].map((n) => <button key={n} onClick={() => send({ type: 'hostTrSettings', rounds: n })} className={`flex-1 rounded-xl py-2 font-black ${pub.trSettings.rounds === n ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`}>{n}</button>)}</div>
              <div className="font-bold mt-1">{t('踢出玩家', 'Kick players')}</div>
              {pub.players.filter((p) => p.id !== me.pid).map((p) => (
                <div key={p.id} className="flex items-center gap-2"><span><Avatar a={p.avatar} size="1.3em" /> {p.name} {!p.connected && '📴'}</span><button disabled={!p.connected} onClick={() => send({ type: 'hostTransfer', pid: p.id })} className="ml-auto px-3 py-1 rounded-lg bg-amber-400 text-[#35165f] font-black text-sm disabled:opacity-40">{t('设为房主', 'Make host')}</button><button onClick={() => send({ type: 'hostKick', pid: p.id })} className="px-3 py-1 rounded-lg bg-rose-600 text-[#35165f] font-black text-sm">{t('踢出', 'Kick')}</button></div>
              ))}
              <button disabled={!pub.canStart} onClick={() => send({ type: 'hostRules' })} className="btn bg-emerald-500">{t('下一步：规则', 'Next: Rules')}</button>
              {!pub.canStart && <div className="text-sm opacity-70">{t('需要 2–8 位玩家', 'Need 2–8 players')}</div>}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function TRGame({ pub, me, send }) {
  const { t } = useT()
  const u = pub.tr, m = me.tr
  const [bids, setBids] = useState({})
  const [trap, setTrap] = useState(null)
  const [sel, setSel] = useState(null)
  const [rules, setRules] = useState(false)
  const [, tick] = useState(0)
  useEffect(() => { const i = setInterval(() => tick((x) => x + 1), 500); return () => clearInterval(i) }, [])
  useEffect(() => { setBids({}); setTrap(null); setSel(null) }, [u?.round, u?.phase === 'plan'])
  if (!u || !m) return <div className="flex-1 flex items-center justify-center opacity-70 p-6 text-center">{t('这局你是围观群众～', 'You are spectating this game.')}</div>
  const byId = Object.fromEntries(pub.players.map((p) => [p.id, p]))
  const nm = (id) => (id && byId[id] ? <Who p={byId[id]} /> : '')
  const colorOf = (id) => COLORS[u.order.indexOf(id) % COLORS.length]
  const legal = new Set(m.legal)
  const planning = u.phase === 'plan' && !m.locked
  const myBids = m.locked ? m.bids : bids
  const myTrap = m.locked ? m.trap : trap
  const spent = Object.values(myBids).reduce((s, n) => s + n, 0) + (myTrap !== null ? TRAP_COST : 0)
  const left = u.phase === 'plan' ? m.energy - spent : m.energy // after the reveal the server has already charged the bids
  const labels = Object.fromEntries(Object.entries(myBids).filter(([, n]) => n > 0).map(([z, n]) => [z, [{ text: '⚡' + n, color: '#fff7c2' }]]))
  const traps = new Set([...m.trapZones, ...(myTrap !== null ? [myTrap] : [])])
  const z = sel !== null ? ZONES[sel] : null
  const owner = z ? u.owners[z.id] : null
  const mineZone = owner === me.pid
  const bid = z ? myBids[z.id] || 0 : 0
  const setBid = (n) => setBids((b) => { const x = { ...b }; if (n <= 0) delete x[z.id]; else x[z.id] = n; return x })
  const secs = u.deadline ? Math.max(0, Math.ceil((u.deadline - Date.now()) / 1000)) : 0
  const myRank = u.ranking.findIndex((r) => r.pid === me.pid) + 1
  return (
    <div className="flex-1 flex flex-col p-3 gap-2 overflow-auto relative">
      <button onClick={() => setRules(true)} className="absolute top-2 right-2 w-9 h-9 rounded-full bg-white/15 font-black z-10">?</button>
      {rules && <RulesOverlay game="territory" onClose={() => setRules(false)} />}
      <div className="flex items-center gap-2 pr-10">
        <span className="text-4xl bob"><Avatar a={byId[me.pid]?.avatar} size="1.3em" /></span>
        <div className="flex-1"><div className="font-bold">{byId[me.pid]?.name}</div><div className="text-sm opacity-80">{t('第', 'Round ')}{u.round}/{u.rounds}{t('轮', '')} {u.phase === 'plan' && `· ⏱ ${secs}s`}</div></div>
        <div className="text-right"><div className="text-3xl font-black text-amber-300 leading-none">⚡{left}</div><div className="text-xs opacity-70">{t('本轮可用', 'available')} ({t('每轮+', '+')}{m.income})</div></div>
      </div>

      <div className="rounded-3xl bg-white/10 p-1" style={{ borderRadius: 24 }}>
        <MapView owners={u.owners} colorOf={colorOf} avatarOf={(id) => byId[id]?.avatar} selected={sel} legal={planning ? legal : null} labels={labels} traps={traps} onZone={(id) => setSel(id)} className="w-full" />
      </div>

      {u.phase === 'plan' && (
        m.locked ? (
          <div className="rounded-3xl bg-white/10 p-3 text-center">
            <div className="cute text-2xl text-emerald-300">🔒 {t('已锁定！', 'Locked in!')}</div>
            <div className="opacity-80 text-sm">{t('等待其他人…', 'Waiting for others…')} ({u.locked.length}/{u.order.length})</div>
          </div>
        ) : (
          <>
            <div className="rounded-3xl bg-white/10 p-3 flex flex-col gap-2">
              {!z ? <div className="text-center opacity-80">{t('👆 点地图上的区域来出价（亮的是你能出价的）', '👆 Tap a zone to bid (bright ones are reachable)')}</div> : (
                <>
                  <div className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full" style={{ background: owner ? colorOf(owner) : '#eafaf1' }} />
                    <b>{t('区域', 'Zone ')}{z.id + 1}</b>
                    <span>{z.points * (z.bonus === 'double' ? 2 : 1)}{t('分', ' pts')}</span>
                    {z.bonus && <span className="text-sm opacity-90">{BONUS_INFO[z.bonus].icon} {t(BONUS_INFO[z.bonus].zh, BONUS_INFO[z.bonus].en)}</span>}
                    <span className="ml-auto text-sm">{nm(owner)}</span>
                  </div>
                  {legal.has(z.id) ? (
                    <>
                      <div className="text-sm opacity-80">{mineZone ? t('这是你的领地：出价 = 防守加固（被攻击且守住才扣能量）', 'Your zone: a bid here is a defence (only paid if attacked & held)') : t('进攻：出价最高者占领，输了不扣能量', 'Attack: highest bid wins; you only pay if you win')}</div>
                      <div className="flex items-center gap-3 justify-center">
                        <button onClick={() => setBid(bid - 1)} className="btn bg-white/20 !py-1 !px-5 text-2xl">−</button>
                        <div className="text-4xl font-black w-16 text-center">{bid}</div>
                        <button disabled={left < 1} onClick={() => setBid(bid + 1)} className="btn bg-amber-400 !py-1 !px-5 text-2xl">+</button>
                        <button disabled={left < 3} onClick={() => setBid(bid + 3)} className="btn bg-amber-400 !py-1 !px-3 text-lg">+3</button>
                      </div>
                      {mineZone && (m.trapZones.includes(z.id)
                        ? <div className="text-center text-sm opacity-80">🪤 {t('这里已有你的陷阱', 'You already have a trap here')}</div>
                        : <button disabled={myTrap !== z.id && (myTrap !== null || left < TRAP_COST)} onClick={() => setTrap(myTrap === z.id ? null : z.id)} className={`rounded-xl py-2 font-black ${myTrap === z.id ? 'bg-rose-500 text-[#35165f]' : 'bg-white/20'} disabled:opacity-40`}>🪤 {myTrap === z.id ? t('取消陷阱', 'Remove trap') : t(`放置陷阱（-${TRAP_COST}⚡）`, `Place trap (-${TRAP_COST}⚡)`)}</button>)}
                    </>
                  ) : <div className="text-center opacity-80">{t('和你的领地不相邻，不能出价', 'Not adjacent to your territory')}</div>}
                </>
              )}
            </div>
            <button onClick={() => send({ type: 'tLock', bids, trap })} className="btn bg-emerald-500">🔒 {t('锁定出价', 'Lock in')} ({t('用', 'use')} {spent}⚡)</button>
          </>
        )
      )}

      {u.phase === 'reveal' && <div className="rounded-3xl bg-white/10 p-4 text-center pop"><div className="text-4xl">📺</div><div className="cute text-2xl">{t('看电视！正在揭晓…', 'Watch the TV – revealing!')}</div></div>}

      {u.phase === 'over' && (
        <div className="rounded-3xl bg-amber-400/20 border-4 border-amber-400 p-3 text-center pop">
          <div className="cute text-3xl text-amber-300">{u.winner === me.pid ? '🏆 ' + t('你赢啦！', 'You win!') : t('游戏结束', 'Game over')}</div>
          <div className="mt-1">{t('你的名次', 'Your rank')}：#{myRank}</div>
          {u.ranking.map((r, i) => <div key={r.pid} className="text-sm">{i + 1}. {nm(r.pid)} — {r.score}{t('分', ' pts')}</div>)}
        </div>
      )}

      {me.isHost && (
        <div className="mt-auto flex flex-col gap-2 pt-2">
          {u.phase === 'over'
            ? <><button onClick={() => send({ type: 'hostTrAgain' })} className="btn bg-emerald-500">{t('再来一局', 'Play again')}</button>
              <button onClick={() => send({ type: 'hostLobby' })} className="rounded-xl bg-white/10 py-2 text-sm">{t('回到大厅', 'Back to lobby')}</button></>
            : <><button onClick={() => send({ type: 'hostTrNext' })} className="btn bg-amber-400 !py-2">{u.phase === 'plan' ? t('强制结算（未锁定算弃权）', 'Force reveal') : t('跳到下一轮 ▶', 'Next round ▶')}</button>
              <button onClick={() => confirm(t('结束游戏回到大厅？', 'End game and go to lobby?')) && send({ type: 'hostLobby' })} className="rounded-xl bg-white/10 py-2 text-sm">{t('回到大厅', 'Back to lobby')}</button></>}
        </div>
      )}
    </div>
  )
}
