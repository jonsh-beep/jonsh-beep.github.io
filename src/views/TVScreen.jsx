import { useEffect, useRef, useState } from 'react'
import NeonBackdrop from '../components/ui/NeonBackdrop'
import { Avatar } from '../components/art/Avatars'
import { Card, handName, edgeText } from '../components'
import UCTV from './UCTV'
import TRTV from './TRTV'
import { MINI, allGames } from '../mini/registry'
import { miniSound, countdownTick } from '../mini/sound'
import { RulesTV } from './LobbyTV'
import { setLang as setUiLang } from '../i18n'
import { sfx } from '../sfx'
import { setLang as setVoiceLang, say, cancelAll, followLang } from '../utils/voiceModerator'
import Subtitle from '../components/ui/Subtitle'
import { setBgm, bgmFor } from '../utils/bgmManager'
import MapStage from '../mini/MapStage.jsx'
import { GameIcon } from '../components/art/Art'
import { narrate as courtLine } from '../mini/court/index.jsx'
import { narrate as haremLine } from '../mini/harem/index.jsx'
import { MAX_SEATS } from '../poker/engine'
import { CX, CY, seatXY, cardsXY, betXY } from '../poker/layout'

// The big screen, drawn from the shared state alone: the TV, a second TV and a phone watching all use it.
// The hook below is its narration, sound effects and music.
// who to congratulate: the game's own winner when it names one, otherwise everyone on the top score
// the poker engine records what a player did in Chinese
const ACTION_EN = { 弃牌: 'Fold', 过牌: 'Check', 跟注: 'Call', 全下: 'All in' }
const actionEn = (a) => ACTION_EN[a] ?? a.replace('加注', 'Raise')
export function winnerNames(v) {
  const sc = v.mg.scores || v.mg.nw, order = v.mg.order || []
  // a team game names a team number: congratulate everyone on it
  const given = typeof v.mg.winner === 'number' && v.mg.team ? order.filter((p) => v.mg.team[p] === v.mg.winner) : [v.mg.winner].flat()
  const named = given.filter((p) => v.players.some((q) => q.id === p))
  const best = sc ? Math.max(...order.map((p) => sc[p])) : null
  const top = named.length ? named : sc ? order.filter((p) => sc[p] === best) : []
  return top.map((id) => v.players.find((p) => p.id === id)?.name).filter(Boolean).join('、') || null
}
export function useTVShow(v, lang) {
  const [, tick] = useState(0)
  useEffect(() => { const i = setInterval(() => tick((x) => x + 1), 500); return () => clearInterval(i) }, [])
  // ---- global voice announcer (generic moments; Werewolf narrates itself) ----
  useEffect(() => { setVoiceLang(lang) }, [lang])
  useEffect(() => { if (v.hostLang) { followLang(v.hostLang); setUiLang(v.hostLang) } }, [v.hostLang])
  const gName = (allGames().find((x) => x.id === v.game) || {})[lang === 'en' ? 'en' : 'zh']
  useEffect(() => {
    if (v.stage === 'game' && v.game !== 'werewolf') say(`${gName}，开始！`, `${gName} — let's play!`, { priority: 2 })
    if (v.stage === 'lobby') cancelAll()
  }, [v.stage, v.game]) // eslint-disable-line
  const mgPhase = v.mg?.phase, ucPhase = v.uc?.phase, mgWinner = v.mg?.winner
  useEffect(() => {
    if (v.stage !== 'game' || !v.mg || v.game === 'werewolf') return
    if (mgPhase === 'over') {
      const nm = winnerNames(v)
      const side = v.game === 'avalon' ? (v.mg.winner === 'good' ? ['好人阵营获胜！', 'Good wins!'] : ['坏人阵营获胜！', 'Evil wins!'])
        : v.game === 'court' ? (v.mg.winner === 'court' ? ['朝廷胜！', 'The court wins!'] : ['内奸胜！', 'The traitor wins!'])
        : v.game === 'harem' && nm ? (v.mg.rank[v.mg.winner] === 8 ? [`${nm}成为太后！`, `${nm} is now the Empress Dowager!`] : [`${nm}胜出！`, `${nm} wins!`]) : null
      say(side ? side[0] : nm ? `游戏结束，恭喜${nm}获胜！` : '游戏结束！', side ? side[1] : nm ? `Game over! Congratulations, ${nm}!` : 'Game over!', { priority: 4 })
    }
    if (v.game === 'avalon' && mgPhase === 'questresult') {
      const q = [...(v.mg.quests || [])].reverse().find((x) => x.result)
      if (q) say(q.result === 'success' ? '任务成功！' : `任务失败！有${q.fails}张破坏牌。`, q.result === 'success' ? 'The quest succeeds!' : `The quest fails! ${q.fails} sabotage.`, { priority: 3 })
    }
    if (v.game === 'avalon' && mgPhase === 'vote') say('请全员对队伍投票。', 'Everyone, vote on the team.', { priority: 2 })
    const line = v.game === 'court' ? courtLine(v.mg) : v.game === 'harem' ? haremLine(v.mg, Object.fromEntries(v.players.map((p) => [p.id, p]))) : null
    if (line) say(line[0], line[1], { priority: 3 })
  }, [mgPhase]) // eslint-disable-line
  const bn = v.mg?.banner?.n
  useEffect(() => { if (v.game === 'monopoly' && v.mg?.banner?.text) {
    const who = (s) => String(s).replace(/\{([^}]+)\}/g, (_, id) => v.players.find((p) => p.id === id)?.name || '')
    say(who(v.mg.banner.text), who(v.mg.banner.en || v.mg.banner.text), { priority: 1 })
  } }, [bn]) // eslint-disable-line
  useEffect(() => { if (v.game === 'undercover' && ucPhase === 'vote') say('发言结束，开始投票！', 'Discussion over — time to vote!', { priority: 2 }) }, [ucPhase]) // eslint-disable-line
  const [eggs, setEggs] = useState([])
  const lastEgg = useRef(v.fx?.n ?? 0)
  useEffect(() => {
    if (v.fx && v.fx.n !== lastEgg.current) {
      lastEgg.current = v.fx.n
      const e = { ...v.fx, k: v.fx.n }
      setEggs((x) => [...x, e])
      setTimeout(() => setEggs((x) => x.filter((y) => y.k !== e.k)), 3600)
    }
  }, [v.fx])
  // ---- sound effects driven by state changes (TV only) ----
  const prev = useRef(null)
  useEffect(() => {
    const p = prev.current
    prev.current = v
    if (!p || v.stage !== 'game') return
    if (v.game === 'undercover') {
      const a = p.uc, b = v.uc
      if (a && b) {
        if (b.voted.length > a.voted.length) sfx.vote()
        if (b.phase === 'speak' && a.speaker !== b.speaker) sfx.turn()
        if (a.phase !== b.phase) {
          if (b.phase === 'result' || b.phase === 'guess') sfx.boom()
          if (b.phase === 'over') setTimeout(() => sfx.win(), 400)
          if (b.phase === 'speak' && a.phase === 'reveal') sfx.turn()
        }
      }
      return
    }
    if (MINI[v.game]) { if (!MINI[v.game].ownSound) miniSound(p.game === v.game ? p.mg : null, v.mg, sfx); return }
    if (v.game !== 'poker') return
    const old = Object.fromEntries(p.players.map((x) => [x.id, x]))
    let acted = false
    v.players.forEach((x) => {
      const a = x.lastAction
      if (a && a !== old[x.id]?.lastAction) {
        acted = true
        if (a.startsWith('加注')) sfx.raise()
        else if (a === '全下') sfx.allin()
        else if (a === '弃牌') sfx.fold()
        else if (a === '过牌') sfx.check()
        else if (a === '跟注') sfx.call()
      }
    })
    if (v.phase === 'cut' && p.phase !== 'cut') sfx.shuffle()
    else if (p.phase === 'cut' && v.phase !== 'cut') sfx.deal(4)
    else if (v.board.length > p.board.length && v.board.length > 0) sfx.deal(v.board.length - p.board.length)
    if (!p.results && v.results) setTimeout(() => sfx.win(), 500)
    if (v.fx && v.fx.n !== p.fx?.n) sfx.egg()
    if (!acted && v.toAct && v.toAct !== p.toAct && !v.results) sfx.turn()
  }, [v])
  useEffect(() => { // background music while a game is on
    setBgm(bgmFor(v.game, v.stage === 'game' ? 'game' : 'lobby', v.mg))
  }, [v.stage, v.game, v.mg?.empress])
  useEffect(() => { // last-5-seconds ticking for any timed mini-game phase
    if (!MINI[v.game] || !v.mg) return
    const i = setInterval(() => countdownTick(v.mg, sfx), 1000)
    return () => clearInterval(i)
  }, [v.game, v.mg && v.mg.deadline])
  return eggs
}

export function TVHeader({ v, t, children, banner }) {
  const g = allGames().find((x) => x.id === v.game) || allGames()[0]
  return (
    <div className="absolute top-3 left-4 right-4 flex justify-between items-center z-10">
      <div className="font-black text-xl shrink-0 whitespace-nowrap"><GameIcon id={v.game} icon={g.icon} size={1.8} /> <span className="cute text-amber-300 text-3xl">小银</span> <span className="cute">{t(g.zh, g.en)}</span> <span className="opacity-60 text-base ml-2">{v.room}{v.game === 'poker' && <> · {t('盲注', 'Blinds')} {v.sb}/{v.bb}</>}</span></div>
      <Subtitle />
      <div className="flex gap-2 items-center shrink-0">
        {v.skip && <span className="rounded-full px-3 py-1 font-black whitespace-nowrap" style={{ background: '#faf6ec', color: '#24292e', border: '3px solid #24292e', textShadow: 'none' }}>✓ {t('准备好', 'Ready')} {v.skip.on.length}/{v.skip.ids.length}</span>}
        {children}
      </div>
      {banner}
    </div>
  )
}

export default function TVScreen({ v, t, lang, header, lobby, eggs }) {
  const byId = Object.fromEntries(v.players.map((p) => [p.id, p]))
  const name = (id) => byId[id]?.name || '?'
  if (v.stage === 'lobby') return <Stage>{lobby}</Stage>

  if (v.stage === 'rules') return <Stage><RulesTV v={v} t={t} header={header} /></Stage>

  if (MINI[v.game] && v.mg) { const G = MINI[v.game]; const bgf = gameBg(v.game, v.mg); return <Stage bg>{bgf && <MapStage src={bgf} />}{header}<G.TV v={v} t={t} name={name} /></Stage> }
  if (v.game === 'territory' && v.tr) return <Stage bg>{header}<TRTV v={v} t={t} name={name} /></Stage>
  if (v.game === 'undercover' && v.uc) return <Stage bg><MapStage src="undercover-bg.jpg" />{header}<UCTV v={v} t={t} name={name} /></Stage>
  return <Stage bg>{header}<Table v={v} t={t} lang={lang} name={name} eggs={eggs} /></Stage>
}

// painted TV backdrops (public/assets) per game
export const GAME_BG = { bianjing: 'bianjing-bg.jpg', harem: 'harem-bg.jpg', court: 'court-bg.jpg', crew: 'crew-bg.jpg', siege: 'siege-bg.jpg', beacon: 'beacon-bg.jpg', watch: 'watch-bg.jpg', bazaar: 'bazaar-bg.jpg', lanterntown: 'lanterntown-bg.jpg', glasswindow: 'glasswindow-bg.jpg', island: 'island-bg.jpg', land: 'land-bg.jpg', rummy: 'rummy-bg.jpg', ludo: 'ludo-bg.jpg', market: 'machikoro-bg.jpg', architects: 'architects-bg.jpg', smallworld: 'smallworld-bg.jpg', dimsum: 'dimsum-bg.jpg', letter: 'letter-bg.jpg', gems: 'gems-bg.jpg', mine: 'mine-bg.jpg', sky: 'sky-bg.jpg', gate: 'gate-bg.jpg', tiles: 'tiles-bg.jpg', coup: 'coup-bg.jpg', stock: 'stock-bg.jpg', bomb: 'bomb-bg.jpg', liars: 'liars-bg.jpg', mirror: 'mirror-bg.jpg', fakeartist: 'fakeartist-bg.jpg', quicktap: 'quicktap-bg.jpg', ducks: 'duck-pond.jpg', battleship: 'battleship-sea.jpg', ninja: 'ninja-bg.jpg', dixit: 'dixit-bg.jpg', cabo: 'cabo-bg.jpg', wonders: 'wonders-bg.jpg', everdell: 'everdell-bg.jpg', istanbul: 'istanbul-bg.jpg', kitten: 'kitten-bg.jpg', mahjong: 'mahjong-bg.jpg', guessnum: 'guessnum-bg.jpg', chaos: 'chaos-bridge.jpg', incan: 'incan-temple.jpg', cashguns: 'cashguns-hideout.jpg', trivia: 'bluff-library.jpg', justone: 'justone-teahouse.jpg', likely: 'festival-stage.jpg', quiplash: 'festival-stage.jpg', wits: 'wits-market.jpg', idiom: 'idiom-scroll.jpg', telephone: 'idiom-scroll.jpg', werewolf: (u) => (u.phase === 'night' ? 'werewolf-night.jpg' : 'werewolf-day.jpg'), avalon: 'avalon-board.jpg', camel: 'camel-track.jpg', auction: 'auction-hall.jpg', take5: 'take5-board.jpg', codenames: 'codenames-table.jpg', wavelength: 'wavelength-stage.jpg' }
export function gameBg(g, u) { const b = GAME_BG[g]; return typeof b === 'function' ? b(u) : b }

// ---- fixed 1280x720 stage, scaled to fit any TV so nothing ever overlaps ----
function Stage({ children, bg }) {
  const [s, setS] = useState(1)
  const box = useRef(null)
  useEffect(() => {
    const f = () => { const el = box.current; if (el?.offsetWidth) setS(Math.min(el.offsetWidth / 1280, el.offsetHeight / 720)) }
    f(); addEventListener('resize', f)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(f) : null
    ro?.observe(box.current)
    return () => { removeEventListener('resize', f); ro?.disconnect() }
  }, [])
  return (
    <div ref={box} className="absolute inset-0 overflow-hidden">
      {bg && <NeonBackdrop count={9} />}
      <div className="tv-stage" style={{ position: 'absolute', left: '50%', top: '50%', width: 1280, height: 720, transform: `translate(-50%, -50%) scale(${s})` }}>{children}</div>
    </div>
  )
}

const DENOMS = [[500, '#8b5cf6'], [100, '#3b3b4f'], [25, '#35c58f'], [5, '#ff6b9d'], [1, '#ffffff']]
function chipColumns(amount) {
  const cols = []
  let a = amount
  for (const [d, c] of DENOMS) {
    const n = Math.floor(a / d)
    a -= n * d
    if (n > 0) cols.push({ c, n: Math.min(n, 6) })
  }
  return cols.slice(0, 3)
}
function Chips({ amount, label = true }) {
  if (!amount) return null
  return (
    <div className="flex flex-col items-center pop">
      {/* drawn at three quarters so ten bets fit round the table; the number stays full size */}
      <div className="flex items-end gap-1 h-9">
        {chipColumns(amount).map((col, i) => (
          <div key={i} className="relative w-7" style={{ height: 6 + col.n * 4.5 }}>
            {Array.from({ length: col.n }, (_, j) => (
              <div key={j} className="absolute left-0 w-7 h-2.5 rounded-[50%] border-2 border-dashed border-white/80" style={{ bottom: j * 4.5, background: col.c, boxShadow: '0 2px 0 rgba(0,0,0,.35)' }} />
            ))}
          </div>
        ))}
      </div>
      {label && <div className="mt-1 text-sm font-black bg-[#3a2380] border-2 border-white/50 rounded-full px-2 leading-5">{amount}</div>}
    </div>
  )
}

function Table({ v, t, lang, name, eggs }) {
  const res = v.results
  const cutLeft = v.phase === 'cut' && v.cutDeadline ? Math.max(0, Math.ceil((v.cutDeadline - Date.now()) / 1000)) : 0
  const seated = v.players.filter((p) => p.seat !== null)
  const pos = Object.fromEntries(seated.map((p) => [p.id, seatXY(p.seat)]))
  const pots = res ? res.pots.filter((p) => !p.refund) : []
  const tight = pots.length > 2 // many side pots: two small columns, above the bottom seats
  const inHandPhase = v.phase !== 'waiting' && v.phase !== 'showdown'
  const host = seated.find((p) => p.seat === v.dealer) // the dealer (庄家) of the current hand
  return (
    <>
      {/* pro stadium table */}
      <div className="absolute" style={{ left: CX - 410, top: CY - 232, width: 820, height: 460, borderRadius: 28, border: '4px solid #24292e', overflow: 'hidden', backgroundImage: `url(${import.meta.env.BASE_URL}assets/poker-table.jpg)`, backgroundSize: '934px auto', backgroundPosition: '-44px -35px' }} />
      <div className="absolute text-center" style={{ left: CX - 200, top: CY - 135, width: 400 }}>
        <div className="inline-flex items-center gap-2 bg-black/25 rounded-full px-5 py-1 cute text-2xl">{t('底池', 'Pot')} <span className="text-amber-300">{v.pot}</span></div>
      </div>
      {host && (
        <div className="absolute flex justify-center" style={{ left: CX - 200, top: CY - 96, width: 400 }}>
          <div key={host.id} className="pop inline-flex items-center gap-1.5 rounded-full px-4 py-0.5 cute text-xl" style={{ background: '#ffd166', color: '#24292e', border: '2px solid #24292e', textShadow: 'none' }}>
            {t('本局庄家', 'Dealer this hand')} <Avatar a={host.avatar} size="1.3em" /> {host.name}
          </div>
        </div>
      )}
      <div className="absolute flex gap-2" style={{ left: CX - 190, top: CY - 55, width: 380, justifyContent: 'center' }}>
        {Array.from({ length: 5 }, (_, i) => v.board[i] ? <Card key={v.board[i]} c={v.board[i]} /> : <div key={i} className="w-16 h-24 rounded-xl border-2 border-dashed border-white/25" />)}
      </div>
      <div className="absolute text-center" style={{ left: CX - 260, top: CY + 62, width: 520 }}>
        {v.phase === 'cut' && <div className="cute text-xl whitespace-nowrap text-amber-200 pop">✂️ {t('切牌中！手机上任何人都可以切', 'Cut the deck on any phone!')} ({cutLeft}s)</div>}
        {v.phase === 'waiting' && <div className="cute text-xl opacity-90">{t('等待房主发牌', 'Waiting for host to deal')}</div>}
        {res && (
          <div className={`pop bg-black/45 py-1 mt-1 ${tight ? 'grid grid-cols-2 gap-x-3 rounded-2xl px-3' : 'inline-block rounded-3xl px-6'}`}>
            {pots.map((p, i) => (
              <div key={i} className={`cute text-amber-300 ${tight ? 'text-sm truncate' : 'text-2xl'}`}>
                {i > 0 ? t('边池', 'Side') + ' ' : ''}🏆 {p.winners.length > 4 ? t(`${p.winners.length} 人`, `${p.winners.length} players`) : p.winners.map(name).join(' & ')} +{p.winners.length > 1 ? p.share : p.amount}
                {p.winners.length > 1 && <span className="text-emerald-300 ml-2">{t('平分', 'split')}</span>}
                {p.hand !== null && <span className={`text-white ml-2 ${tight ? 'text-xs' : 'text-base'}`}>{handName(lang, p.hand)}{p.edge && !tight ? ` · ${edgeText(lang, p.edge)}` : ''}</span>}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* empty seats */}
      {Array.from({ length: MAX_SEATS }, (_, i) => !v.seats[i] && (
        <div key={i} className="absolute -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full border-2 border-dashed border-white/25 text-white/40 flex items-center justify-center cute" style={{ left: seatXY(i).x, top: seatXY(i).y }}>{i + 1}</div>
      ))}

      {/* bets on the table */}
      {seated.map((p) => p.bet > 0 && (
        <div key={p.id + 'b' + p.bet} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: betXY(p.seat).x, top: betXY(p.seat).y }}>
          <Chips amount={p.bet} />
        </div>
      ))}

      {/* seats */}
      {seated.map((p) => {
        const turn = v.toAct === p.id
        const c = cardsXY(p.seat)
        const dim = p.folded || !p.connected ? 'opacity-50' : ''
        return (
          <div key={p.id}>
            {(p.hole || (p.hasCards && !p.folded)) && (
              <div className="absolute -translate-x-1/2 -translate-y-1/2 flex gap-1 -rotate-6" style={{ left: c.x, top: c.y }}>
                {p.hole ? p.hole.map((cd) => <Card key={cd} c={cd} small />) : <><Card back small /><Card back small /></>}
              </div>
            )}
            <div className={`absolute -translate-x-1/2 -translate-y-1/2 w-32 flex flex-col items-center ${dim}`} style={{ left: pos[p.id].x, top: pos[p.id].y }}>
              <div className={`relative w-16 h-16 rounded-full flex items-center justify-center text-4xl border-4 ${turn ? 'bob border-amber-300 bg-amber-200' : 'border-[#fff3c9] bg-[#7d5bd6]'}`} style={turn ? { boxShadow: '0 0 0 6px rgba(255,209,102,.5), 0 0 30px #ffd166' } : { boxShadow: '0 4px 0 rgba(0,0,0,.25)' }}>
                <Avatar a={p.avatar} size="1.3em" />
                {v.dealer === p.seat && <span className="absolute -top-2 -right-3 w-9 h-9 rounded-full font-black text-lg flex items-center justify-center" style={{ background: '#ffd166', color: '#24292e', border: '3px solid #24292e', textShadow: 'none' }}>{t('庄', 'D')}</span>}
                {inHandPhase && v.sbId === p.id && <span className="absolute -bottom-1 -left-3 px-1 rounded-full bg-sky-600 text-[#35165f] text-[10px] font-black">SB</span>}
                {inHandPhase && v.bbId === p.id && <span className="absolute -bottom-1 -left-3 px-1 rounded-full bg-rose-600 text-[#35165f] text-[10px] font-black">BB</span>}
                {eggs.filter((e) => e.to === p.id).map((e) => <Splat key={e.k} />)}
              </div>
              <div className="-mt-2 rounded-2xl px-3 text-center w-full border-2 border-white/50 relative z-[1]" style={{ background: '#3a2380' }}>
                <div className="font-extrabold text-sm truncate leading-5">{p.name}</div>
                <div className="font-black text-base leading-5 text-amber-200">💰{p.stack}{p.allIn && ' 🔥'}</div>
              </div>
              {p.lastAction && <div className="mt-1 text-xs bg-white/90 text-[#35165f] rounded-full px-2 font-black">{t(p.lastAction, actionEn(p.lastAction))}</div>}
            </div>
          </div>
        )
      })}

      {/* flying eggs */}
      {eggs.map((e) => pos[e.from] && pos[e.to] && (
        <div key={e.k} className="absolute text-4xl z-20 pointer-events-none egg-fly" style={{ left: pos[e.from].x - 18, top: pos[e.from].y - 18, '--dx': pos[e.to].x - pos[e.from].x + 'px', '--dy': pos[e.to].y - pos[e.from].y + 'px' }}>🥚</div>
      ))}
      {eggs.length > 0 && <div className="absolute left-1/2 -translate-x-1/2 bottom-3 cute text-xl text-amber-200 z-20">{eggs.slice(-1).map((e) => <span key={e.k} className="pop">🥚 {name(e.from)} → {name(e.to)}</span>)}</div>}

      {/* ledger: whole list, big */}
      <div className="tvpanel absolute p-4" style={{ left: 930, top: 64, width: 335, bottom: 20, }}>
        <h3 className="text-2xl mb-2">📒 {t('战绩账本', 'Night Ledger')}</h3>
        <div className="grid text-sm opacity-70 pb-1" style={{ gridTemplateColumns: '1fr 52px 56px 62px' }}><span>{t('玩家', 'Player')}</span><span className="text-right">{t('买入', 'In')}</span><span className="text-right">{t('筹码', 'Chips')}</span><span className="text-right">{t('盈亏', 'Net')}</span></div>
        {[...seated].map((p) => ({ p, net: p.stack + (inHandPhase ? p.total : 0) - p.buyIn })).sort((a, b) => b.net - a.net).map(({ p, net }, i) => (
          <div key={p.id} className="grid items-center border-t border-white/15 py-1.5 text-lg" style={{ gridTemplateColumns: '1fr 52px 56px 62px' }}>
            <span className="truncate font-extrabold">{i === 0 && net > 0 ? '👑' : <Avatar a={p.avatar} size="1.3em" />} {p.name}</span>
            <span className="text-right">{p.buyIn}</span>
            <span className="text-right font-black text-amber-200">{p.stack}</span>
            <span className={`text-right font-black ${net >= 0 ? 'text-emerald-300' : 'text-rose-400'}`}>{net >= 0 ? '+' : ''}{net}</span>
          </div>
        ))}
        <div className="absolute bottom-3 left-4 opacity-60 text-sm">{t('第', 'Hand #')}{v.handNo}{t('手', '')}</div>
      </div>
    </>
  )
}

function Splat() {
  return (
    <div className="absolute inset-0 flex items-center justify-center pointer-events-none splat">
      <div className="absolute w-24 h-20 rounded-[45%] bg-yellow-200/95 -rotate-12" style={{ boxShadow: 'inset -6px -6px 0 #ffe27a' }} />
      <div className="absolute w-10 h-10 rounded-full bg-amber-400 translate-x-1" />
      <div className="absolute text-3xl -top-6">💥</div>
    </div>
  )
}
