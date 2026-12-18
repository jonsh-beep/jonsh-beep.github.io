import { useEffect, useState } from 'react'
import { Avatar } from '../components/art/Avatars'
import MapView from '../territory/MapView'
import { ZONES, COLORS, BONUS_INFO } from '../territory/map'
import { REVEAL_STEP_MS } from '../territory/engine'
import { sfx } from '../sfx'

export default function TRTV({ v, t, name }) {
  const u = v.tr
  const byId = Object.fromEntries(v.players.map((p) => [p.id, p]))
  const colorOf = (pid) => COLORS[u.order.indexOf(pid) % COLORS.length]
  const avatarOf = (pid) => byId[pid]?.avatar || '🙂'
  const ev = u.resolve?.events || []
  const evIdx = Object.fromEntries(ev.map((e, i) => [e.zone, i]))
  const resKey = u.resolve ? u.round : null
  const [idx, setIdx] = useState(0)
  useEffect(() => {
    if (resKey === null) return
    setIdx(0)
    const iv = setInterval(() => setIdx((i) => (i < ev.length ? i + 1 : i)), REVEAL_STEP_MS)
    return () => clearInterval(iv)
  }, [resKey])
  useEffect(() => {
    const e = ev[idx]
    if (resKey === null || !e) return
    if (e.trapHit.length) sfx.boom()
    else if (e.winner) sfx.raise()
    else sfx.call()
  }, [idx, resKey])

  const revealing = resKey !== null
  const owners = u.owners.map((o, zid) => (revealing && evIdx[zid] !== undefined && evIdx[zid] > idx ? ev[evIdx[zid]].prevOwner : o))
  const labels = {}
  if (revealing) ev.forEach((e, i) => {
    if (i > idx) return
    labels[e.zone] = [...e.bids].sort((a, b) => b.amount - a.amount).slice(0, 3).map((b) => ({ text: `${avatarOf(b.pid)} ${b.amount}`, color: colorOf(b.pid) }))
    if (e.defense > 0) labels[e.zone].push({ text: `🛡 ${e.defense}`, color: '#fff' })
  })
  const cur = revealing ? ev[idx] : null
  const left = u.deadline ? Math.max(0, Math.ceil((u.deadline - Date.now()) / 1000)) : 0
  const done = revealing && idx >= ev.length
  const rank = u.ranking
  const over = u.phase === 'over' && done

  return (
    <>
      <div className="absolute cute text-4xl" style={{ left: 40, top: 62 }}>
        🗺️ {t('领地争夺战', 'Territory')} <span className="text-xl opacity-70 ml-2">{t('第', 'Round ')}{u.round}/{u.rounds}{t('轮', '')}</span>
      </div>
      <div className="absolute" style={{ left: 30, top: 118, width: 900, height: 490 }}>
        <MapView owners={owners} colorOf={colorOf} avatarOf={avatarOf} labels={labels} focus={cur?.zone ?? null} className="w-full h-full" />
      </div>

      <div className="absolute text-center" style={{ left: 30, top: 618, width: 900, height: 90 }}>
        {u.phase === 'plan' && (
          <div className="cute text-3xl">🤫 {t('秘密出价中…', 'Secret bidding…')} ({u.locked.length}/{u.order.length} {t('已锁定', 'locked')}) <span className="text-amber-300 ml-3">⏱ {left}s</span></div>
        )}
        {revealing && cur && (
          <div className="pop" key={idx}>
            <div className="text-xl">📍 {t('区域', 'Zone ')}{cur.zone + 1} · {ZONES[cur.zone].points * (ZONES[cur.zone].bonus === 'double' ? 2 : 1)}{t('分', ' pts')} {ZONES[cur.zone].bonus && BONUS_INFO[ZONES[cur.zone].bonus].icon}
              {' '}· {cur.bids.map((b) => `${avatarOf(b.pid)}${name(b.pid)} ${b.amount}`).join('  vs  ')}{cur.defense > 0 && `  vs  🛡${name(cur.prevOwner)} ${cur.defense}`}</div>
            <div className="cute text-3xl mt-1">
              {cur.trapHit.length > 0 && <span className="text-rose-300 mr-3">🪤💥 {t('陷阱！', 'Trap!')} {cur.trapHit.map(name).join('、')} −3⚡</span>}
              {cur.tie && <span className="text-amber-200 mr-3">⚖️ {cur.tie.method === 'fewer' ? t('平手→领地少者胜', 'Tie → fewer zones wins') : t('平手→抛硬币', 'Tie → coin flip')}</span>}
              {cur.winner ? <span className="text-amber-300">🏆 {name(cur.winner)} {t('占领！', 'captures it!')}</span> : <span className="text-emerald-300">🛡️ {name(cur.prevOwner)} {t('守住了！', 'holds!')}</span>}
            </div>
          </div>
        )}
        {revealing && !cur && !over && <div className="cute text-3xl">{ev.length === 0 ? t('这轮没人出手…', 'Nobody made a move…') : t('✅ 结算完毕，下一轮即将开始', '✅ Round complete – next round soon')}</div>}
        {over && <div className="pop cute text-5xl text-amber-300">🏆 {name(u.winner)} {t('获胜！', 'wins!')}</div>}
      </div>

      <div className="absolute rounded-[2rem] p-4" style={{ left: 960, top: 64, width: 305, bottom: 20, background: 'rgba(255,255,255,.16)', border: '2px solid rgba(255,255,255,.2)' }}>
        <h3 className="text-2xl mb-2">📊 {t('积分榜', 'Scoreboard')}</h3>
        {rank.map((r, i) => (
          <div key={r.pid} className="flex items-center gap-2 border-t border-white/15 py-1.5 text-lg">
            <span className="w-4 h-4 rounded-full flex-none" style={{ background: colorOf(r.pid) }} />
            <span className="text-2xl">{i === 0 && r.score > 0 ? '👑' : <Avatar a={avatarOf(r.pid)} size="1.3em" />}</span>
            <span className="truncate font-extrabold flex-1">{name(r.pid)}</span>
            <span className="opacity-70 text-sm">{r.zones}{t('块', ' z')}</span>
            <span className="font-black text-amber-200 w-9 text-right">{r.score}</span>
            {u.phase === 'plan' && <span>{u.locked.includes(r.pid) ? '🔒' : '⏳'}</span>}
          </div>
        ))}
        <div className="mt-3 text-sm opacity-80 leading-6">
          <div>⚡ {t('能量地：每轮 +2', 'Energy zone: +2 / round')}</div>
          <div>🛡️ {t('护盾地：防守 +2', 'Shield zone: +2 defence')}</div>
          <div>✨ {t('双倍地：分数 ×2', 'Double zone: points ×2')}</div>
          <div>🪤 {t('陷阱：踩中 −3⚡', 'Trap: −3⚡ to bidders')}</div>
        </div>
        {over && <div className="mt-2 text-sm opacity-70">{t('平分时比剩余能量', 'Ties broken by leftover energy')}</div>}
      </div>
    </>
  )
}
