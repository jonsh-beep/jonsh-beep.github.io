// The phone's lobby screen: who you are, a scrolling shelf of games (tap one to read its rules and choose it),
// and the gamepad. Under the shelf: the chosen game (tap for its rules), 👑 host controls, start or add computer players.
import { Fragment, useState } from 'react'
import { useT } from '../i18n'
import { haptic, sfx } from '../utils/soundEngine'
import { ZONES } from '../net/valley'
import { allGames, MINI } from '../mini/registry'
import { GameIcon, UiIcon } from '../components/art/Art'
import { Avatar } from '../components/art/Avatars'
import { LangToggle } from '../components'
import { GameSheet, fitsCount, needText, rangeOf, wishes } from './GamePicker'
import LobbyPad from './LobbyPad'
import { CATEGORIES } from '../mini/categories'
import { ranking } from '../net/stats'

const Corner = ({ at }) => (
  <svg viewBox="0 0 30 30" aria-hidden className={`corner ${at}`}>
    <path d="M2 2h22c-2 5-8 5-9 2-3 1-3 7 1 6-1 5-9 6-10 1-4 2-2 8 2 7-1 5-4 7-6 6z" fill="#a9774f" stroke="#5d3c23" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
)

export default function PhoneLobby({ pub, me, send, call, children }) {
  const { t } = useT()
  const [drawer, setDrawer] = useState(null) // 'all' = every game, 'host' = straight to this game's controls
  const [open, setOpen] = useState(null) // the game whose rules are on screen
  const [atEnd, setAtEnd] = useState(false)
  const [tab, setTab] = useState('all') // all, one of the categories, or the ranking
  const mine = pub.players.find((p) => p.id === me.pid)
  const all = allGames(), byId = (id) => all.find((g) => g.id === id)
  const here = ZONES.find((z) => (pub.portals?.[z.id] || []).includes(me.pid))
  const zone = here && here.id !== 'plaza' ? here : null
  const wanted = wishes(pub.votes, pub.players)
  const count = Object.fromEntries(wanted.map((x) => [x.game.id, x.who.length]))
  // wished-for games come first; inside a district, that district's games get their own shelf on top
  const everything = [...wanted.map((x) => x.game), ...all.filter((g) => !count[g.id])]
  const local = zone ? zone.games.map(byId).filter(Boolean) : []
  const shelf = CATEGORIES.find((c) => c.id === tab)
  const shelves = shelf ? [everything.filter((g) => shelf.games.includes(g.id))] : local.length ? [local, everything.filter((g) => !local.includes(g))] : [everything]
  const ranked = ranking(pub.stats).filter((r) => byId(r.id))
  // games this many people cannot start go to the bottom of the shelf
  const n = pub.players.length
  const away = shelves.flat().filter((g) => !fitsCount(g.id, n))

  const look = (g) => { haptic(20); sfx.chime(4); setOpen(g.id) }
  const want = (id) => { send({ type: 'wish', game: pub.votes?.[me.pid] === id ? null : id }); setOpen(null) }
  const choose = (id) => {
    haptic(30); sfx.chime(4); setOpen(null)
    send({ type: 'hostGame', game: id })
    if (id === 'poker') setDrawer('host') // poker needs seats and buy-ins first
  }
  const card = (g, color, off) => (
    <button key={g.id} className={`pl-card ${off ? 'off' : ''} ${pub.game === g.id ? 'sel' : ''} ${pub.votes?.[me.pid] === g.id ? 'mine' : ''}`} onClick={() => look(g)}>
      <span className="art" style={{ '--zc': color }}><GameIcon id={g.id} icon={g.icon} size={1.7} /></span>
      <span className="name">{t(g.zh, g.en)}</span>
      {off && <small>{t(`需 ${needText(g.id)} 人`, `${needText(g.id)} players`)}</small>}
      {count[g.id] > 0 && <i>{count[g.id]}</i>}
    </button>
  )
  const sheet = byId(open)
  // a category tab also walks your character there; All goes back to the fountain plaza, the ranking stays put
  const pick = (c) => {
    haptic(10); setTab(c.id); setAtEnd(false)
    const to = c.id === 'all' ? ZONES[0] : ZONES.find((z) => z.games === c.games)
    if (to) { sfx.chime(4); send({ type: 'teleport', zone: to.id }) }
  }

  // the chosen game and the one thing to do about it
  const game = byId(pub.game) || all[0]
  const [lo, hi] = rangeOf(game.id) || [1, 99]
  const counts = MINI[game.id]?.counts
  const needSeat = game.id === 'poker' && mine?.seat == null
  const short = pub.players.length < lo || (counts && !counts.includes(pub.players.length) && pub.players.length < hi)
  const action = needSeat ? { label: t('入座', 'Sit down'), go: () => setDrawer('host') }
    : !me.isHost ? { label: t('规则', 'Rules'), go: () => setOpen(game.id) }
      : pub.canStart ? { label: t('开始 ▶', 'Start ▶'), go: () => send({ type: 'hostRules' }) }
        : short && pub.botSupport === 'full' ? { label: t('＋电脑', '+ Bots'), go: () => send({ type: 'hostFillBots' }) }
          : { label: t('设置', 'Set up'), go: () => setDrawer('host') }

  return (
    <>
      <div className="plobby">
        <header className="pl-head">
          <button className="pl-me" onClick={() => dispatchEvent(new Event('ph:profile'))}>
            <span className="pl-badge">{me.isHost && <span className="pl-crown" aria-label={t('房主', 'Host')}><UiIcon name="crown" size={1.4} /></span>}<Avatar a={mine?.avatar} size={42} /></span>
            <b>{mine?.name}</b>
          </button>
          <LangToggle />
          <button className="pl-all" onClick={() => setDrawer('all')}>{t('全部游戏', 'All games')}</button>
        </header>

        <section className="pl-scroll">
          <Corner at="tl" /><Corner at="tr" /><Corner at="bl" /><Corner at="br" />
          <nav className="pl-tabs" aria-label={t('游戏分类', 'Categories')}>
            {[{ id: 'all', art: 'home', short: '全部', shortEn: 'All' }, ...CATEGORIES, { id: 'top', art: 'trophy', short: '排行', shortEn: 'Top' }].map((c) => (
              <button key={c.id} className={tab === c.id ? 'on' : ''} aria-pressed={tab === c.id} onClick={() => pick(c)}><UiIcon name={c.art || c.id} size={2.4} />{t(c.short, c.shortEn)}</button>
            ))}
          </nav>
          <div className="pl-shelfwrap">
            <div className="pl-shelf" key={tab === 'all' ? zone?.id || 'all' : tab} onScroll={(e) => { const el = e.currentTarget; setAtEnd(el.scrollTop + el.clientHeight >= el.scrollHeight - 8) }}>
              {tab === 'top' ? <>
                {!ranked.length && <p className="pl-empty">{t('还没有记录，开一局就有排行了', 'No games played yet. Finish one and the ranking starts.')}</p>}
                {ranked.map((r, i) => { const g = byId(r.id); return <button key={r.id} className="pl-rank" onClick={() => look(g)}><b>{['🥇', '🥈', '🥉'][i] || i + 1}</b><GameIcon id={g.id} icon={g.icon} size={1.5} /><span>{t(g.zh, g.en)}</span><small>{t(`${r.p} 人次 · ${r.n} 局`, `${r.p} players · ${r.n} rounds`)}</small></button> })}
              </> : <>
                {shelves.map((games, i) => (
                  <Fragment key={i}>
                    {i > 0 && games.some((g) => fitsCount(g.id, n)) && <h4>{t('其他游戏', 'More games')}</h4>}
                    {games.filter((g) => fitsCount(g.id, n)).map((g) => card(g, (i === 0 && zone?.color) || '#e9c98f'))}
                  </Fragment>
                ))}
                {away.length > 0 && <h4>{t(`人数不合适（现在 ${n} 人）`, `Not for ${n} players`)}</h4>}
                {away.map((g) => card(g, '#cfc6b4', true))}
              </>}
            </div>
            {!atEnd && <span className="pl-fade" aria-hidden>⌄</span>}
          </div>
        </section>

        <div className="pl-now">
          <button className="info" onClick={() => look(game)}>
            <GameIcon id={game.id} icon={game.icon} size={2} />
            <span><b>{t(game.zh, game.en)}</b><small>{t(`${pub.players.length} 人已加入 · 需 ${counts ? counts.join('/') : `${lo}–${hi}`}`, `${pub.players.length} joined · ${counts ? counts.join('/') : `${lo}–${hi}`}`)}</small></span>
          </button>
          {me.isHost && <button className="host" onClick={() => setDrawer('host')} aria-label={t('房主控制', 'Host controls')}><UiIcon name="crown" size={2.2} />{t('控制', 'Host')}</button>}
          <button className="go" onClick={action.go}>{action.label}</button>
        </div>

        <LobbyPad send={send} call={call} />
      </div>

      {drawer && (
        <div className="pl-drawer">
          <div className="bar"><b className="cute">{drawer === 'all' ? t('全部游戏', 'All games') : me.isHost ? <><UiIcon name="crown" /> {t('房主控制', 'Host controls')}</> : t('本局', 'This game')}</b><button onClick={() => setDrawer(null)} aria-label="close">✕</button></div>
          <div className="flex-1 min-h-0 flex flex-col overflow-auto">{children(drawer === 'host')}</div>
        </div>
      )}
      {sheet && <GameSheet game={sheet} onClose={() => setOpen(null)}>
        {me.isHost
          ? pub.game === sheet.id
            ? <button onClick={() => { setOpen(null); setDrawer('host') }} className="btn bg-emerald-500 !py-3"><UiIcon name="crown" /> {t('房主控制', 'Host controls')}</button>
            : <button onClick={() => choose(sheet.id)} className="btn bg-emerald-500 !py-3"><UiIcon name="crown" /> {t('选这个游戏', 'Choose this game')}</button>
          : <button onClick={() => want(sheet.id)} className={`btn !py-3 ${pub.votes?.[me.pid] === sheet.id ? 'bg-white/20' : 'bg-amber-400'}`}>{pub.votes?.[me.pid] === sheet.id ? t('取消想玩', 'Remove my wish') : `🙋 ${t('我想玩这个', 'I want to play this')}`}</button>}
      </GameSheet>}
    </>
  )
}
