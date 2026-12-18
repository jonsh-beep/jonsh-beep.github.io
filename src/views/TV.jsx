import { useEffect, useMemo, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Host } from '../net/host'
import { Card, LangToggle, GameRules, handName } from '../components'
import UCTV from './UCTV'
import TRTV from './TRTV'
import { MINI, allGames } from '../mini/registry'
import { miniSound, countdownTick } from '../mini/sound'
import { moodFor } from '../mini/mood'
import { useT } from '../i18n'
import { sfx, bgm, unlock, soundOn, isMuted, setMuted } from '../sfx'

export default function TV() {
  const host = useMemo(() => new Host(), [])
  const [v, setV] = useState(host.publicView())
  const { t, lang } = useT()
  useEffect(() => { setV(host.publicView()); return host.subscribe(setV) }, [host])
  useEffect(() => () => host.destroy(), [host])
  const [, tick] = useState(0)
  useEffect(() => { const i = setInterval(() => tick((x) => x + 1), 500); return () => clearInterval(i) }, [])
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
    if (MINI[v.game]) { miniSound(p.game === v.game ? p.mg : null, v.mg, sfx); return }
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
    if (v.stage === 'game') { const m = moodFor(v.game, v.mg); bgm.set(m.mood, m.tempo) } else bgm.stop()
  }, [v.stage, v.game, v.mg && v.mg.phase, v.mg && v.mg.speed, v.mg && v.mg.health <= 3, v.mg && v.mg.health <= 6])
  useEffect(() => () => bgm.stop(), [])
  useEffect(() => { // last-5-seconds ticking for any timed mini-game phase
    if (!MINI[v.game] || !v.mg) return
    const i = setInterval(() => countdownTick(v.mg, sfx), 1000)
    return () => clearInterval(i)
  }, [v.game, v.mg && v.mg.deadline])
  useEffect(() => {
    const u = () => unlock()
    addEventListener('pointerdown', u); addEventListener('keydown', u); addEventListener('touchstart', u)
    return () => { removeEventListener('pointerdown', u); removeEventListener('keydown', u); removeEventListener('touchstart', u) }
  }, [])
  const url = `${location.origin}${location.pathname}#/play?room=${v.room}`
  const byId = Object.fromEntries(v.players.map((p) => [p.id, p]))
  const name = (id) => byId[id]?.name || '?'

  const header = (
    <div className="absolute top-3 left-4 right-4 flex justify-between items-center z-10">
      <div className="font-black text-xl">{(allGames().find((x) => x.id === v.game) || allGames()[0]).icon} <span className="cute text-amber-300 text-3xl">小银</span> <span className="cute">{(() => { const g = allGames().find((x) => x.id === v.game) || allGames()[0]; return t(g.zh, g.en) })()}</span> <span className="opacity-60 text-base ml-2">{v.room}{v.game === 'poker' && <> · {t('盲注', 'Blinds')} {v.sb}/{v.bb}</>}</span></div>
      <div className="flex gap-2 items-center">
        {v.status !== 'ready' && <span className="text-amber-300 text-sm">{t('连接中…', 'Connecting…')} {v.status.startsWith('error') && v.status}</span>}
        <button onClick={() => confirm(t('重置房间？所有人需要重新加入。', 'Reset room? Everyone must rejoin.')) && host.resetRoom()} className="px-3 py-1 rounded-full bg-white/10 text-sm">{t('重置', 'Reset')}</button>
        <button onClick={() => { if (!soundOn()) unlock(); else setMuted(!isMuted()) }} className={`px-3 py-1 rounded-full text-sm ${soundOn() && !isMuted() ? 'bg-white/10' : 'bg-amber-400 text-[#35165f] font-black'}`}>{!soundOn() ? t('🔊 点击开启声音', '🔊 Tap to enable sound') : isMuted() ? '🔇' : '🔊'}</button>
        <LangToggle />
      </div>
    </div>
  )

  if (v.stage === 'lobby') return (
    <div className="h-full p-8 pt-16 flex gap-10 items-center">
      {header}
      <div className="flex flex-col items-center gap-4 w-[34%]">
        <div className="bg-white p-4 rounded-[2rem] border-8 border-pink-300 floaty"><QRCodeSVG value={url} size={300} /></div>
        <div className="text-7xl cute tracking-[0.3em] text-amber-300 drop-shadow-lg">{v.room}</div>
        <div className="opacity-70 text-center">{t('用手机扫码加入（建议同一个 Wi‑Fi）', 'Scan with your phone to join (same Wi‑Fi works best)')}</div>
      </div>
      <div className="flex-1">
        <h2 className="text-3xl font-black mb-4">{t('玩家', 'Players')} ({v.players.length})</h2>
        <div className="grid grid-cols-3 gap-4">
          {v.players.map((p) => (
            <div key={p.id} className={`p-4 bg-white/10 flex items-center gap-3 pop ${p.connected ? '' : 'opacity-40'}`}>
              <span className="text-5xl">{p.avatar}</span>
              <div>
                <div className="text-xl font-bold">{p.name} {p.id === v.hostId && '👑'}</div>
                <div className="opacity-70">{v.game !== 'poker' ? (p.connected ? t('在线', 'Online') : t('离线', 'Offline')) : p.seat !== null ? `${t('座位', 'Seat')} ${p.seat + 1} · ${p.stack}` : t('还没入座', 'Not seated')}</div>
              </div>
            </div>
          ))}
          {!v.players.length && <div className="opacity-50 text-xl">🐣 {t('等小伙伴们扫码啦…', 'Waiting for friends to scan…')}</div>}
        </div>
        <div className="mt-6 opacity-70 text-lg">{MINI[v.game] ? t(MINI[v.game].icon + ' 本局游戏：' + MINI[v.game].zh + '。房主在手机上设置并开始。', MINI[v.game].icon + ' Game: ' + MINI[v.game].en + '. The host sets up and starts from their phone.') : v.game === 'territory' ? t('🗺️ 本局游戏：领地争夺战。房主在手机上设置并开始。', '🗺️ Game: Territory. The host sets up and starts from their phone.') : v.game === 'undercover' ? t('🕵️ 本局游戏：谁是卧底。房主在手机上设置并开始。', '🕵️ Game: Undercover. The host sets up and starts from their phone.') : t('🃏 本局游戏：德州扑克。房主在手机上设置盲注并开始。', "🃏 Game: Texas Hold'em. The host sets blinds and starts from their phone.")}</div>
      </div>
    </div>
  )

  if (v.stage === 'rules') return (
    <div className="h-full p-10 pt-16 flex gap-10">
      {header}
      <div className="flex-1"><h2 className="text-4xl font-black mb-5">📖 {t('游戏规则', 'How to Play')}</h2><GameRules game={v.game} big /></div>
      <div className="w-72">
        <h3 className="text-2xl font-bold mb-3">{t('准备状态', 'Ready')}</h3>
        {v.players.filter((p) => v.game !== 'poker' || p.seat !== null).map((p) => (
          <div key={p.id} className="flex items-center gap-2 text-xl mb-2"><span className="text-3xl">{p.avatar}</span>{p.name}<span className="ml-auto">{v.ready.includes(p.id) ? '✅' : '⏳'}</span></div>
        ))}
      </div>
    </div>
  )

  if (MINI[v.game] && v.mg) { const G = MINI[v.game]; return <Stage>{header}<G.TV v={v} t={t} name={name} /></Stage> }
  if (v.game === 'territory' && v.tr) return <Stage>{header}<TRTV v={v} t={t} name={name} /></Stage>
  if (v.game === 'undercover' && v.uc) return <Stage>{header}<UCTV v={v} t={t} name={name} /></Stage>
  return <Stage>{header}<Table v={v} t={t} lang={lang} name={name} eggs={eggs} /></Stage>
}

// ---- fixed 1280x720 stage, scaled to fit any TV so nothing ever overlaps ----
function Stage({ children }) {
  const [s, setS] = useState(1)
  useEffect(() => {
    const f = () => setS(Math.min(document.documentElement.clientWidth / 1280, document.documentElement.clientHeight / 720))
    f(); addEventListener('resize', f)
    return () => removeEventListener('resize', f)
  }, [])
  return (
    <div className="fixed inset-0 overflow-hidden">
      <div style={{ position: 'absolute', left: '50%', top: '50%', width: 1280, height: 720, transform: `translate(-50%, -50%) scale(${s})` }}>{children}</div>
    </div>
  )
}

const CX = 450, CY = 370, RX = 380, RY = 235
const seatXY = (s) => {
  const a = (90 + s * 40) * (Math.PI / 180)
  return { x: CX + RX * Math.cos(a), y: CY + RY * Math.sin(a) }
}
const towardCenter = (pt, f) => ({ x: pt.x + (CX - pt.x) * f, y: pt.y + (CY - pt.y) * f })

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
      <div className="flex items-end gap-1 h-12">
        {chipColumns(amount).map((col, i) => (
          <div key={i} className="relative w-9" style={{ height: 8 + col.n * 6 }}>
            {Array.from({ length: col.n }, (_, j) => (
              <div key={j} className="absolute left-0 w-9 h-3 rounded-[50%] border-2 border-dashed border-white/80" style={{ bottom: j * 6, background: col.c, boxShadow: '0 2px 0 rgba(0,0,0,.35)' }} />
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
  const inHandPhase = v.phase !== 'waiting' && v.phase !== 'showdown'
  return (
    <>
      {/* pro stadium table */}
      <div className="absolute felt" style={{ left: CX - 380, top: CY - 190, width: 760, height: 380, borderRadius: 190, border: '12px solid #fff3c9' }} />
      <div className="absolute" style={{ left: CX - 340, top: CY - 150, width: 680, height: 300, borderRadius: 150, border: '3px dashed rgba(255,255,255,.35)' }} />
      <div className="absolute text-center" style={{ left: CX - 200, top: CY - 135, width: 400 }}>
        <div className="inline-flex items-center gap-2 bg-black/25 rounded-full px-5 py-1 cute text-2xl">{t('底池', 'Pot')} <span className="text-amber-300">{v.pot}</span></div>
      </div>
      <div className="absolute flex gap-2" style={{ left: CX - 190, top: CY - 55, width: 380, justifyContent: 'center' }}>
        {Array.from({ length: 5 }, (_, i) => v.board[i] ? <Card key={v.board[i]} c={v.board[i]} /> : <div key={i} className="w-16 h-24 rounded-xl border-2 border-dashed border-white/25" />)}
      </div>
      <div className="absolute text-center" style={{ left: CX - 260, top: CY + 62, width: 520 }}>
        {v.phase === 'cut' && <div className="cute text-2xl text-amber-200 pop">✂️ {t('切牌中！手机上任何人都可以切', 'Cut the deck on any phone!')} ({cutLeft}s)</div>}
        {v.phase === 'waiting' && <div className="cute text-xl opacity-90">{t('等待房主发牌', 'Waiting for host to deal')}</div>}
        {res && (
          <div className="pop inline-block bg-black/45 rounded-3xl px-6 py-1 mt-1">
            {res.pots.map((p, i) => (
              <div key={i} className="cute text-2xl text-amber-300">
                {i > 0 ? t('边池', 'Side') + ' ' : ''}🏆 {p.winners.map(name).join(' & ')} +{p.winners.length > 1 ? p.share : p.amount}
                {p.winners.length > 1 && <span className="text-emerald-300 ml-2">{t('平分', 'split')}</span>}
                {p.hand !== null && <span className="text-base text-white ml-2">{handName(lang, p.hand)}</span>}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* empty seats */}
      {Array.from({ length: 9 }, (_, i) => !v.seats[i] && (
        <div key={i} className="absolute -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full border-2 border-dashed border-white/25 text-white/40 flex items-center justify-center cute" style={{ left: seatXY(i).x, top: seatXY(i).y }}>{i + 1}</div>
      ))}

      {/* bets on the table */}
      {seated.map((p) => p.bet > 0 && (
        <div key={p.id + 'b' + p.bet} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: towardCenter(pos[p.id], 0.5).x, top: towardCenter(pos[p.id], 0.5).y }}>
          <Chips amount={p.bet} />
        </div>
      ))}

      {/* seats */}
      {seated.map((p) => {
        const turn = v.toAct === p.id
        const c = { x: pos[p.id].x + (pos[p.id].x > CX ? -88 : 88), y: pos[p.id].y - 4 }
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
                {p.avatar}
                {v.dealer === p.seat && <span className="absolute -top-1 -right-2 w-6 h-6 rounded-full bg-white text-black text-xs font-black flex items-center justify-center border-2 border-amber-400">D</span>}
                {inHandPhase && v.sbId === p.id && <span className="absolute -bottom-1 -left-3 px-1 rounded-full bg-sky-600 text-[#35165f] text-[10px] font-black">SB</span>}
                {inHandPhase && v.bbId === p.id && <span className="absolute -bottom-1 -left-3 px-1 rounded-full bg-rose-600 text-[#35165f] text-[10px] font-black">BB</span>}
                {eggs.filter((e) => e.to === p.id).map((e) => <Splat key={e.k} />)}
              </div>
              <div className="-mt-2 rounded-2xl px-3 text-center w-full border-2 border-white/50 relative z-[1]" style={{ background: '#3a2380' }}>
                <div className="font-extrabold text-sm truncate leading-5">{p.name}</div>
                <div className="font-black text-base leading-5 text-amber-200">💰{p.stack}{p.allIn && ' 🔥'}</div>
              </div>
              {p.lastAction && <div className="mt-1 text-xs bg-white/90 text-[#35165f] rounded-full px-2 font-black">{p.lastAction}</div>}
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
      <div className="absolute rounded-[2rem] p-4" style={{ left: 930, top: 64, width: 335, bottom: 20, background: 'rgba(255,255,255,.16)', border: '2px solid rgba(255,255,255,.2)' }}>
        <h3 className="text-2xl mb-2">📒 {t('战绩账本', 'Night Ledger')}</h3>
        <div className="grid text-sm opacity-70 pb-1" style={{ gridTemplateColumns: '1fr 52px 56px 62px' }}><span>{t('玩家', 'Player')}</span><span className="text-right">{t('买入', 'In')}</span><span className="text-right">{t('筹码', 'Chips')}</span><span className="text-right">{t('盈亏', 'Net')}</span></div>
        {[...seated].map((p) => ({ p, net: p.stack + (inHandPhase ? p.total : 0) - p.buyIn })).sort((a, b) => b.net - a.net).map(({ p, net }, i) => (
          <div key={p.id} className="grid items-center border-t border-white/15 py-1.5 text-lg" style={{ gridTemplateColumns: '1fr 52px 56px 62px' }}>
            <span className="truncate font-extrabold">{i === 0 && net > 0 ? '👑' : p.avatar} {p.name}</span>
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
