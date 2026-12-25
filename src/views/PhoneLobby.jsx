// The phone's lobby screen: who you are, the games of the district you are standing in, fast travel and the gamepad.
// Everything else (full catalogue, seats, host settings) lives in the drawer behind "全部游戏".
import { useState } from 'react'
import { useT } from '../i18n'
import { haptic, sfx } from '../utils/soundEngine'
import { ZONES } from '../net/valley'
import { allGames, MINI } from '../mini/registry'
import { GameIcon } from '../components/art/Art'
import { Avatar } from '../components/art/Avatars'
import { LangToggle } from '../components'
import { GameSheet, rangeOf, wishes } from './GamePicker'
import LobbyPad from './LobbyPad'

const Corner = ({ at }) => (
  <svg viewBox="0 0 30 30" aria-hidden className={`corner ${at}`}>
    <path d="M2 2h22c-2 5-8 5-9 2-3 1-3 7 1 6-1 5-9 6-10 1-4 2-2 8 2 7-1 5-4 7-6 6z" fill="#a9774f" stroke="#5d3c23" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
)

export default function PhoneLobby({ pub, me, send, children }) {
  const { t } = useT()
  const [drawer, setDrawer] = useState(false)
  const [rules, setRules] = useState(false)
  const [atEnd, setAtEnd] = useState(false)
  const mine = pub.players.find((p) => p.id === me.pid)
  const all = allGames(), byId = (id) => all.find((g) => g.id === id)
  const here = ZONES.find((z) => (pub.portals?.[z.id] || []).includes(me.pid))
  const zone = here && here.id !== 'plaza' ? here : null
  const wanted = wishes(pub.votes, pub.players)
  const count = Object.fromEntries(wanted.map((x) => [x.game.id, x.who.length]))
  // in a district: its games. Elsewhere: what people asked for first, then everything
  const games = zone ? zone.games.map(byId).filter(Boolean) : [...wanted.map((x) => x.game), ...all.filter((g) => !count[g.id])]

  const tap = (g) => {
    haptic(30); sfx.chime(4)
    if (!me.isHost) return send({ type: 'wish', game: pub.votes?.[me.pid] === g.id ? null : g.id })
    send({ type: 'hostGame', game: g.id })
    if (g.id === 'poker') setDrawer(true) // poker needs seats and buy-ins first
    else setTimeout(() => send({ type: 'hostRules' }), 150)
  }
  const teleport = (id) => { sfx.chime(4); haptic(25); send({ type: 'teleport', zone: id }) }

  // the chosen game and the one thing to do about it
  const game = byId(pub.game) || all[0]
  const [lo, hi] = rangeOf(game.id) || [1, 99]
  const counts = MINI[game.id]?.counts
  const needSeat = game.id === 'poker' && mine?.seat == null
  const short = pub.players.length < lo || (counts && !counts.includes(pub.players.length) && pub.players.length < hi)
  const action = needSeat ? { label: t('入座', 'Sit down'), go: () => setDrawer(true) }
    : !me.isHost ? { label: t('规则', 'Rules'), go: () => setRules(true) }
      : pub.canStart ? { label: t('开始 ▶', 'Start ▶'), go: () => send({ type: 'hostRules' }) }
        : short && pub.botSupport === 'full' ? { label: t('＋电脑', '+ Bots'), go: () => send({ type: 'hostFillBots' }) }
          : { label: t('设置', 'Set up'), go: () => setDrawer(true) }

  return (
    <>
      <div className="plobby">
        <header className="pl-head">
          <button className="pl-me" onClick={() => dispatchEvent(new Event('ph:profile'))}>
            <span className="pl-badge">{me.isHost && <span className="pl-crown" aria-label={t('房主', 'Host')}>👑</span>}<Avatar a={mine?.avatar} size={42} /></span>
            <b>{mine?.name}</b>
          </button>
          <LangToggle />
          <button className="pl-all" onClick={() => setDrawer(true)}>{t('全部游戏', 'All games')}</button>
        </header>

        <section className="pl-scroll">
          <Corner at="tl" /><Corner at="tr" /><Corner at="bl" /><Corner at="br" />
          <div className="pl-title">
            <span aria-hidden>🏮</span>
            <b className="cute">{zone ? t(zone.zh, zone.en) : here ? t(here.zh, here.en) : t('路上', 'On the road')}</b>
            <small>{me.isHost ? t('点一下开局', 'tap to launch') : t('点一下投票', 'tap to vote')}</small>
          </div>
          <div className="pl-rowwrap">
            <div className="pl-row" key={zone?.id || 'all'} onScroll={(e) => { const el = e.currentTarget; setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 8) }}>
              {games.map((g) => (
                <button key={g.id} className={`pl-card ${pub.game === g.id ? 'sel' : ''} ${pub.votes?.[me.pid] === g.id ? 'mine' : ''}`} onClick={() => tap(g)}>
                  <span className="art" style={{ '--zc': zone?.color || '#e9c98f' }}><GameIcon id={g.id} icon={g.icon} size={1.7} /></span>
                  <span className="name">{t(g.zh, g.en)}</span>
                  {count[g.id] > 0 && <i>{count[g.id]}</i>}
                </button>
              ))}
            </div>
            {games.length > 3 && !atEnd && <span className="pl-fade" aria-hidden>›</span>}
          </div>
        </section>

        <div className="pl-now">
          <button className="info" onClick={() => setDrawer(true)}>
            <GameIcon id={game.id} icon={game.icon} size={2} />
            <span><b>{t(game.zh, game.en)}</b><small>{t(`${pub.players.length} 人已加入 · 需 ${counts ? counts.join('/') : `${lo}–${hi}`}`, `${pub.players.length} joined · ${counts ? counts.join('/') : `${lo}–${hi}`}`)}</small></span>
          </button>
          <button className="go" onClick={action.go}>{action.label}</button>
        </div>

        <nav className="pl-strip" aria-label={t('快速传送', 'Fast travel')}>
          {ZONES.map((z) => <button key={z.id} className={here?.id === z.id ? 'on' : ''} onClick={() => teleport(z.id)}>{t(z.short, z.shortEn)}</button>)}
        </nav>

        <LobbyPad send={send} />
      </div>

      {drawer && (
        <div className="pl-drawer">
          <div className="bar"><b className="cute">{t('全部游戏', 'All games')}</b><button onClick={() => setDrawer(false)} aria-label="close">✕</button></div>
          <div className="flex-1 min-h-0 flex flex-col overflow-auto">{children}</div>
        </div>
      )}
      {rules && <GameSheet game={game} onClose={() => setRules(false)} />}
    </>
  )
}
