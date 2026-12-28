import { useEffect, useRef, useState } from 'react'
import { Client, loadProfile, saveProfile, clearProfile } from '../net/client'
import { Card, LangToggle, GameRules, RulesOverlay, MeChip, handName, edgeText } from '../components'
import { GamePicker, UCLobby, UCGame } from './UCPhone'
import { GameBrowser, GameSheet } from './GamePicker'
import { TRLobby, TRGame } from './TRPhone'
import MiniLobby, { MiniGame } from './MiniLobby'
import PhoneLobby from './PhoneLobby'
import { sfx } from '../utils/soundEngine'
import { speak, unlockVoice, cancelAll } from '../utils/voiceModerator'
import TvNotice from './TvNotice'
import CutDeck from './CutDeck'
import { PhoneBigScreen } from './WatchTV'
import PhoneDock, { usePhoneMusic, chip, chipStyle } from '../components/ui/PhoneDock'
import VoiceButton from '../components/ui/VoiceButton'
import { VoiceCall } from '../net/voice'
import { setCallDuck } from '../utils/bgmManager'
import { MINI, allGames } from '../mini/registry'
import { useT } from '../i18n'
import { Avatar, AVATAR_KEYS, CHARS } from '../components/art/Avatars'
import { Btn3D } from '../components/ui/Tactile'
import NeonBackdrop from '../components/ui/NeonBackdrop'
import { UiIcon } from '../components/art/Art'
import { fx } from '../components/ui/ParticleOverlay'

const AVATARS = AVATAR_KEYS
// errors come as "中文 / English": an English screen shows the second half
const englishSide = (s) => String(s).match(/^[^/]*[\u3400-\u9fff][^/]*\/\s*([^\u3400-\u9fff]+)$/)?.[1] ?? s

export default function Play({ room }) {
  const { t, lang } = useT()
  const [profile, setProfile] = useState(loadProfile())
  const [d, setD] = useState({ conn: 'connecting', pub: null, me: null, error: null })
  const client = useRef(null)
  const voiceRef = useRef(null)
  const [voiceState, setVoiceState] = useState({ on: false, muted: false, listenOnly: false })
  const [big, setBig] = useState(false) // watching the big screen on this phone
  const bigRef = useRef(false); bigRef.current = big
  const [editing, setEditing] = useState(false)
  const [rules, setRules] = useState(false)
  useEffect(() => { const f = () => setEditing(true); addEventListener('ph:profile', f); return () => removeEventListener('ph:profile', f) }, [])
  const rename = (n, a) => { const next = saveProfile(n, a); setProfile(next); client.current?.updateProfile(next); setEditing(false) }
  const logout = () => {
    client.current?.logout()
    setTimeout(() => { clearProfile(); setEditing(false); setD({ conn: 'connecting', pub: null, me: null, error: null }); setProfile(null) }, 300) // let the message flush first
  }
  useEffect(() => {
    if (!profile || !room) return
    const c = new Client(room, profile, setD, (l) => { if (!bigRef.current) speak(l.text, { lang: l.lang, priority: l.priority }) }) // the big screen speaks for itself
    client.current = c
    const call = new VoiceCall(c, (s) => { setVoiceState(s); setCallDuck(s.on) })
    voiceRef.current = call
    c.onCall = (x) => call.answer(x)
    c.onOpen = () => call.reconnected()
    return () => { call.leave(); c.destroy() }
  }, [profile?.pid, room]) // eslint-disable-line -- renames are sent over the same connection
  const send = (m) => client.current?.send(m)
  // this phone speaks the TV's narration (for a silent TV); must start from a tap so the browser allows speech
  const [narrate, setNarrateState] = useState(false)
  const setNarrate = (on) => {
    setNarrateState(on); client.current?.setNarrate(on)
    if (on) { unlockVoice(); speak(t('解说开启', 'Narration on'), { priority: 2 }) } else cancelAll()
  }
  useEffect(() => () => cancelAll(), [])
  usePhoneMusic(d.pub?.game, d.pub?.stage)
  useEffect(() => { if (d.conn === 'kicked') voiceRef.current?.leave() }, [d.conn]) // removed players leave the call too
  useEffect(() => { if (d.pub && d.me) voiceRef.current?.sync(d.pub.voice || {}, d.me.pid) }, [d.pub, d.me])
  // the TV follows the host's language (nobody touches the TV)
  const amHost = d.me?.isHost, online = d.conn === 'online'
  useEffect(() => { if (amHost && online) client.current?.send({ type: 'hostLang', lang }) }, [amHost, online, lang])

  if (!room) return <div className="p-8 text-center text-xl">{t('缺少房间码，请重新扫码。', 'Missing room code – scan the QR again.')}</div>
  if (!profile) return <Join key="new" onDone={(n, a) => setProfile(saveProfile(n, a))} />
  if (d.conn === 'kicked') return <div className="p-8 text-center text-xl">{d.why === 'seat' ? t('这个座位属于另一台手机。', 'This seat belongs to another phone.') : t('你已被房主移出房间。', 'You were removed by the host.')}</div>
  const { pub, me } = d
  if (editing && pub?.stage !== 'game') return <Join key="edit" initial={profile} onDone={rename} onCancel={() => setEditing(false)} onLogout={logout} />
  return (
    <div className="phone-theme h-full flex flex-col" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <NeonBackdrop count={4} light />
      <div className="pt-content">
      {d.conn !== 'online' && <div className="bg-amber-500 text-black text-center font-bold py-1 text-sm">{t('重新连接电视中…', 'Reconnecting to TV…')}</div>}
      {d.error && <div className="bg-rose-600 text-center font-bold py-1 text-sm">{lang === 'en' ? englishSide(d.error) : d.error}</div>}
      <PhoneDock t={t} narrate={narrate} setNarrate={setNarrate}>
        {pub && me && <VoiceButton t={t} pub={pub} me={me} state={voiceState} voice={() => voiceRef.current} />}
        {pub && me && !(pub.stage === 'game' && MINI[pub.game]?.tvOnly) && <button onClick={() => { unlockVoice(); setBig(true) }} className={chip} style={chipStyle}><UiIcon name="screen" size={1.5} /> {t('大屏', 'Big screen')}</button>}
        {pub?.stage === 'game' && me && !(MINI[pub.game]?.rulesInGame && me.mg) && <button onClick={() => setRules(true)} className={chip} style={chipStyle}><UiIcon name="book" size={1.5} /> {t('规则', 'Rules')}</button>}
      </PhoneDock>
      {big && pub && <PhoneBigScreen pub={pub} client={client.current} t={t} onClose={() => setBig(false)} />}
      {rules && pub?.stage === 'game' && <GameSheet game={allGames().find((g) => g.id === pub.game)} onClose={() => setRules(false)} />}
      {pub && me && <TvNotice pub={pub} me={me} t={t} narrate={narrate} setNarrate={setNarrate} act={(a) => send({ type: 'hostTv', act: a })} />}
      {!pub || !me ? <div className="flex-1 flex flex-col items-center justify-center gap-4 text-xl"><span className="opacity-70">{t('连接中…', 'Connecting…')}</span><MeChip p={profile} />
          {d.tries >= 2 && <p className="text-base text-center px-8 opacity-90">{d.why === 'room' ? t(`找不到房间 ${room}。请确认电视已打开，房间码没有输错。`, `No room ${room}. Check the TV is on and the code is right.`) : t('这个网络挡住了连接。换个 Wi-Fi 或手机流量试试。', 'This network is blocking the link. Try another Wi-Fi or mobile data.')}</p>}
        </div>
        : pub.stage === 'lobby' ? <PhoneLobby pub={pub} me={me} send={send} call={{ on: voiceState.on, join: () => voiceRef.current?.join() }}>{(panel) => { const L = pub.game === 'undercover' ? UCLobby : pub.game === 'territory' ? TRLobby : MINI[pub.game] ? MiniLobby : Lobby; return <L pub={pub} me={me} send={send} panel={panel} /> }}</PhoneLobby>
        : pub.stage === 'rules' ? <Rules pub={pub} me={me} send={send} />
        : pub.game === 'undercover' ? <UCGame pub={pub} me={me} send={send} /> : pub.game === 'territory' ? <TRGame pub={pub} me={me} send={send} /> : MINI[pub.game] ? <MiniGame pub={pub} me={me} send={send} /> : <Game pub={pub} me={me} send={send} />}
      </div>
    </div>
  )
}

function Join({ onDone, initial = null, onCancel, onLogout }) {
  const { t, lang } = useT()
  const [name, setName] = useState(initial?.name || '')
  const [av, setAv] = useState(initial?.avatar && AVATARS.includes(initial.avatar) ? initial.avatar : AVATARS[0])
  return (
    <div className="h-full p-5 flex flex-col gap-3 relative overflow-y-auto">
      <NeonBackdrop count={7} />
      <div className="relative z-[1] flex justify-between items-center"><h1 className="text-4xl neon-text text-amber-300">🎉 小银</h1><LangToggle /></div>
      <div className="relative z-[1] flex justify-center"><div key={av} className="join-pop"><Avatar a={av} size={94} /></div></div>
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={10} placeholder={t('你的名字', 'Your name')} className="relative z-[1] rounded-2xl bg-white/10 px-4 py-3 text-2xl text-center" />
      <div className="relative z-[1] text-center cute text-lg" style={{ color: '#fdeec4' }}>{CHARS.find((c) => c[3] === av)?.[lang === 'zh' ? 1 : 2]}</div>
      <div className="relative z-[1] grid grid-cols-4 min-[360px]:grid-cols-5 gap-1.5">
        {CHARS.map(([k, zh, en, a]) => <button key={k} onClick={() => { setAv(a); sfx.chime(CHARS.findIndex((c) => c[3] === a)) }} className="rounded-2xl py-1.5 flex flex-col items-center transition" style={{ background: a === av ? '#faf6ec' : 'rgba(250,246,236,.16)', border: `3px solid ${a === av ? '#24292e' : 'transparent'}`, transform: a === av ? 'scale(1.08)' : 'none', boxShadow: a === av ? '0 4px 0 rgba(0,0,0,.35)' : 'none' }}><Avatar a={a} size={50} /><span className="w-full text-center text-[11px] leading-tight font-black" style={{ color: a === av ? '#24292e' : '#fff' }}>{lang === 'zh' ? zh : en.replace('Silver-Haired ', '').split(' ').slice(-2).join(' ')}</span></button>)}
      </div>
      {!initial && <div className="relative z-[1]"><GameBrowser /></div>}
      <div className="sticky bottom-0 z-[2] mt-auto shrink-0 flex flex-col rounded-2xl" style={{ background: '#2a5955' }}><Btn3D tone="emerald" disabled={!name.trim()} onClick={() => onDone(name.trim(), av)} className="text-xl">{initial ? t('保存', 'Save') : t('加入游戏', 'Join')} {initial ? '✅' : '🚀'}</Btn3D></div>
      {initial && <div className="relative z-[1] flex gap-2">
        <button onClick={onCancel} className="btn bg-white/20 flex-1 !py-2">{t('取消', 'Cancel')}</button>
        <button onClick={() => confirm(t('退出后会离开房间，确定吗？', 'Log out and leave the room?')) && onLogout()} className="btn bg-rose-600 flex-1 !py-2">🚪 {t('退出登录', 'Log out')}</button>
      </div>}
    </div>
  )
}

export function Lobby({ pub, me, send, panel = false }) {
  const { t } = useT()
  const mine = pub.players.find((p) => p.id === me.pid)
  const [seat, setSeat] = useState(null)
  const [buy, setBuy] = useState(pub.bb * 100)
  const [sb, setSb] = useState(pub.sb)
  const [bb, setBb] = useState(pub.bb)
  const [drawer, setDrawer] = useState(panel)
  const seated = mine?.seat != null
  return (
    <div className="flex-1 flex flex-col p-4 gap-3 overflow-auto">
      <div className="flex justify-between items-center">
        <MeChip p={mine} host={me.isHost} /><LangToggle />
      </div>
      {!panel && <GamePicker pub={pub} me={me} send={send} />}
      {!seated ? (
        <>
          <div className="font-bold">{t('选择座位（顺时针编号）', 'Pick a seat (numbered clockwise)')}</div>
          <div className="grid grid-cols-5 gap-2">
            {pub.seats.map((id, i) => {
              const taken = !!id
              const who = taken && pub.players.find((p) => p.id === id)
              return <button key={i} disabled={taken} onClick={() => setSeat(i)} className={`rounded-2xl py-3 text-lg font-bold whitespace-nowrap ${seat === i ? 'bg-amber-400 text-black' : 'bg-white/10'} disabled:opacity-40`}>{i + 1}{who ? <> <Avatar a={who.avatar} size="1.3em" /></> : ''}</button>
            })}
          </div>
          <div className="font-bold mt-2">{t('买入筹码', 'Buy-in chips')}（{t('盲注', 'blinds')} {pub.sb}/{pub.bb}）</div>
          <input type="number" inputMode="numeric" value={buy} onChange={(e) => setBuy(e.target.value)} className="rounded-2xl bg-white/10 px-4 py-3 text-2xl" />
          <div className="flex gap-2">{[50, 100, 200, 500].map((m) => <button key={m} onClick={() => setBuy(pub.bb * m)} className="flex-1 rounded-xl bg-white/10 py-2">{pub.bb * m}</button>)}</div>
          <button disabled={seat === null || !(Number(buy) >= pub.bb)} onClick={() => send({ type: 'sit', seat, buyIn: Number(buy) })} className="btn bg-emerald-500">{t('入座', 'Sit down')}</button>
        </>
      ) : (
        <div className="rounded-2xl bg-white/10 p-4 text-center">
          <div className="text-xl">{t('已入座', 'Seated')} #{mine.seat + 1}</div>
          <div className="text-4xl font-black text-amber-300">{mine.stack}</div>
          <div className="opacity-70 mt-1">{t('等待房主开始…', 'Waiting for the host…')}</div>
        </div>
      )}
      <div className="flex flex-wrap gap-2 text-sm">{pub.players.map((p) => <span key={p.id} className="flex items-center gap-1 rounded-full bg-white/15 pl-1 pr-3 py-0.5"><Avatar a={p.avatar} size={26} />{p.name}</span>)}</div>
      {me.isHost && (
        <div className="mt-auto">
          {!panel && <button onClick={() => setDrawer(!drawer)} className="btn bg-indigo-600 w-full"><UiIcon name="crown" /> {t('房主控制', 'Host Controls')} {drawer ? '▾' : '▴'}</button>}
          {drawer && (
            <div className="rounded-2xl bg-white/10 p-3 mt-2 flex flex-col gap-2">
              <div className="flex gap-2 items-center">
                <label className="flex-1">{t('小盲', 'Small')}<input type="number" value={sb} onChange={(e) => setSb(e.target.value)} className="w-full rounded-xl bg-black/30 px-3 py-2 text-xl" /></label>
                <label className="flex-1">{t('大盲', 'Big')}<input type="number" value={bb} onChange={(e) => setBb(e.target.value)} className="w-full rounded-xl bg-black/30 px-3 py-2 text-xl" /></label>
                <button onClick={() => send({ type: 'hostSettings', sb: Number(sb), bb: Number(bb) })} className="btn bg-white/20 mt-5 !py-2">OK</button>
              </div>
              <div className="font-bold mt-1">{t('踢出玩家', 'Kick players')}</div>
              {pub.players.filter((p) => p.id !== me.pid).map((p) => (
                <div key={p.id} className="flex items-center gap-2"><span><Avatar a={p.avatar} size="1.3em" /> {p.name} {!p.connected && '📴'}</span><button disabled={!p.connected} onClick={() => send({ type: 'hostTransfer', pid: p.id })} className="ml-auto px-3 py-1 rounded-lg bg-amber-400 text-[#35165f] font-black text-sm disabled:opacity-40">{t('设为房主', 'Make host')}</button><button onClick={() => send({ type: 'hostKick', pid: p.id })} className="px-3 py-1 rounded-lg bg-rose-600 text-sm">{t('踢出', 'Kick')}</button></div>
              ))}
              <button disabled={!pub.canStart} onClick={() => send({ type: 'hostRules' })} className="btn bg-emerald-500">{t('下一步：规则', 'Next: Rules')}</button>
              {!pub.canStart && <div className="text-sm opacity-70">{t('至少需要 2 位已入座且有筹码的玩家', 'Need at least 2 seated players with chips')}</div>}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// the mode choices of the game being read about, so the host can still change their mind here
function modeControls(pub, send, t) {
  const G = MINI[pub.game]
  if (G?.Settings) return <G.Settings settings={pub.mgSettings} set={(s) => send({ type: 'hostMgSettings', settings: s })} />
  const pick = (on) => `flex-1 rounded-xl py-2 font-black ${on ? 'bg-amber-400 text-[#35165f]' : 'bg-white/15'}`
  if (pub.game === 'undercover' && pub.ucSettings) {
    const s = pub.ucSettings, set = (v) => send({ type: 'hostUcSettings', spies: s.spies, white: s.white, ...v })
    return <>
      <div className="font-bold">{t('卧底人数', 'Undercovers')}</div>
      <div className="flex gap-2">{[1, 2, 3].map((n) => <button key={n} onClick={() => set({ spies: n })} className={pick(s.spies === n)}>{n}</button>)}</div>
      <button onClick={() => set({ white: !s.white })} className={pick(s.white)}>⬜ {t('白板', 'Mr. White')}: {s.white ? t('开', 'On') : t('关', 'Off')}</button>
    </>
  }
  if (pub.game === 'territory' && pub.trSettings) return <>
    <div className="font-bold">{t('轮数', 'Rounds')}</div>
    <div className="flex gap-2">{[6, 7, 8].map((n) => <button key={n} onClick={() => send({ type: 'hostTrSettings', rounds: n })} className={pick(pub.trSettings.rounds === n)}>{n}</button>)}</div>
  </>
  return null
}

export function Rules({ pub, me, send }) {
  const { t } = useT()
  const ready = pub.ready.includes(me.pid)
  const [ctl, setCtl] = useState(false)
  const controls = me.isHost ? modeControls(pub, send, t) : null
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="flex-1 min-h-0 flex flex-col p-4 pb-2 gap-3 overflow-auto">
        {/* Start is easy to tap by mistake: the host can step straight back */}
        {me.isHost && <button onClick={() => send({ type: 'hostLobby' })} className="btn bg-white/20 self-start shrink-0 !py-2 !text-base">← {t('返回大厅', 'Back to lobby')}</button>}
        <div className="flex justify-between items-center gap-2"><span className="ribbon"><span className="cute text-2xl"><UiIcon name="book" size={1.3} /> {t('游戏规则', 'How to Play')}</span></span><MeChip p={pub.players.find((p) => p.id === me.pid)} /></div>
        <div className="neon-card rules-card p-4 !rounded-3xl"><GameRules game={pub.game} /></div>
        {me.isHost && pub.botSupport === 'full' && (() => { const min = MINI[pub.game]?.min ?? 2; const max = MINI[pub.game]?.max ?? 8; return (
          <div className="flex gap-2 flex-wrap text-sm">
            <button disabled={pub.players.length >= max} onClick={() => send({ type: 'hostAddBot' })} className="btn bg-sky-500 flex-1">＋ {t('添加电脑', 'Add Bot')}</button>
            <button disabled={!pub.botCount} onClick={() => send({ type: 'hostRemoveBots' })} className="btn bg-rose-400 flex-1">－ {t('移除电脑', 'Remove Bots')}</button>
            {pub.players.length < min && <button onClick={() => send({ type: 'hostFillBots' })} className="btn bg-amber-400 w-full">⚡ {t('一键补齐人数', 'Auto-fill to minimum')}</button>}
          </div>) })()}
      </div>
      {/* host control and Start stay in reach however long the rules are */}
      <div className="shrink-0 flex flex-col gap-2 px-4 pt-2 pb-3">
        {ctl && controls && <div className="rounded-3xl p-3 flex flex-col gap-2 overflow-auto text-white" style={{ background: '#1d4d52', maxHeight: '45vh' }}>{controls}</div>}
        <div className="flex gap-2 items-stretch">
          {controls && <button onClick={() => setCtl(!ctl)} aria-expanded={ctl} className="btn bg-indigo-600 shrink-0 !px-3 !text-base"><UiIcon name="crown" /> {t('房主控制', 'Host')} {ctl ? '▾' : '▴'}</button>}
          {me.isHost
            ? <Btn3D tone="emerald" onClick={() => { send({ type: 'hostStart' }); fx.burst('confetti', { y: 0.8 }) }} className="flex-1 text-xl">{t('开始游戏', 'Start Game')} ({pub.ready.length}/{pub.players.filter((p) => pub.game !== 'poker' || p.seat !== null).length} {t('已准备', 'ready')})</Btn3D>
            : <Btn3D tone="emerald" disabled={ready} onClick={() => send({ type: 'ready' })} className="flex-1 text-xl">{ready ? t('已准备 ✓', 'Ready ✓') : t('准备好了 👍', "I'm Ready 👍")}</Btn3D>}
        </div>
      </div>
    </div>
  )
}

function Game({ pub, me, send }) {
  const { t, lang } = useT()
  const mine = pub.players.find((p) => p.id === me.pid)
  const [peek, setPeek] = useState(false)
  const [showRules, setShowRules] = useState(false)
  const L = me.legal
  const [raise, setRaise] = useState(0)
  const [rb, setRb] = useState(pub.bb * 100)
  useEffect(() => { if (L) setRaise(L.minTo) }, [L?.minTo, pub.handNo, pub.phase])
  const turn = pub.toAct === me.pid
  const [hit, setHit] = useState(false)
  const lastFx = useRef(pub.fx?.n ?? 0)
  useEffect(() => {
    if (pub.fx && pub.fx.n !== lastFx.current) {
      lastFx.current = pub.fx.n
      if (pub.fx.to === me.pid) { setHit(true); navigator.vibrate?.([80, 40, 80]); setTimeout(() => setHit(false), 2200) }
    }
  }, [pub.fx])
  const [cool, setCool] = useState(0)
  useEffect(() => { if (cool <= 0) return; const i = setTimeout(() => setCool(cool - 1), 1000); return () => clearTimeout(i) }, [cool])
  const throwEgg = () => { send({ type: 'egg' }); setCool(3) }
  const res = pub.results
  const iWon = res?.pots.some((p) => !p.refund && p.winners.includes(me.pid))
  const peekProps = {
    onPointerDown: () => setPeek(true), onPointerUp: () => setPeek(false), onPointerLeave: () => setPeek(false), onPointerCancel: () => setPeek(false),
    onContextMenu: (e) => e.preventDefault(),
  }
  const raiseBtn = (label, to) => L && <button onClick={() => setRaise(Math.max(L.minTo, Math.min(L.maxTo, Math.round(to))))} className="flex-1 rounded-xl bg-white/10 py-2 text-sm">{label}</button>
  return (
    <div className="flex-1 flex flex-col p-3 gap-3 overflow-auto relative">
      <button onClick={() => setShowRules(true)} className="absolute top-2 right-2 w-9 h-9 rounded-full bg-white/15 font-black z-10">?</button>
      {showRules && <RulesOverlay game="poker" onClose={() => setShowRules(false)} />}
      <div className="flex items-center gap-3">
        <span className="text-5xl bob"><Avatar a={mine?.avatar} size="1.3em" /></span>
        <div><div className="font-bold">{mine?.name}</div><div className="text-3xl font-black text-amber-300 leading-none">💰{mine?.stack}</div></div>
        <div className="ml-auto mr-10 text-right text-sm opacity-80">{t('底池', 'Pot')} {pub.pot}<br />{t('需跟', 'To call')} {L ? L.toCall : '-'}</div>
      </div>
      {mine && pub.phase !== 'waiting' && pub.phase !== 'showdown' && mine.inHand && (
        <div className="rounded-3xl bg-white/10 px-3 py-2 flex items-center gap-2 flex-wrap">
          {pub.dealer === mine.seat && <span className="px-3 py-1 rounded-full bg-white text-[#35165f] font-black">🔘 {t('庄家 (D)', 'Dealer (D)')}</span>}
          {pub.sbId === mine.id && <span className="px-3 py-1 rounded-full bg-sky-600 text-[#35165f] font-black">{t('小盲 SB', 'Small Blind')} {pub.sb}</span>}
          {pub.bbId === mine.id && <span className="px-3 py-1 rounded-full bg-rose-600 text-[#35165f] font-black">{t('大盲 BB', 'Big Blind')} {pub.bb}</span>}
          {pub.dealer !== mine.seat && pub.sbId !== mine.id && pub.bbId !== mine.id && <span className="opacity-70 text-sm">{t('普通位置', 'Regular seat')}</span>}
          <div className="ml-auto text-right text-sm leading-tight">
            <div>{t('本轮已下注', 'This round')} <b className="text-amber-300 text-base">{mine.bet}</b></div>
            <div className="opacity-80">{t('本手共投入', 'In this hand')} <b>{mine.total}</b></div>
          </div>
        </div>
      )}
      <div className="flex gap-1 justify-center">{pub.board.map((c) => <Card key={c} c={c} small />)}</div>

      {/* no cards yet while the deck is being cut: the room goes to the deck */}
      {pub.phase !== 'cut' && <button {...peekProps} className="rounded-[2rem] bg-white/15 border-4 border-dashed border-white/40 py-4 flex flex-col items-center gap-2 touch-none">
        <div className="flex gap-3">
          {me.hole.length ? me.hole.map((c, i) => <Card key={c + i} c={c} back={!peek} />) : <div className="h-24 flex items-center opacity-50">{t('本手无牌', 'No cards this hand')}</div>}
        </div>
        <div className="text-sm opacity-70">{t('按住看牌', 'Hold to Peek')}</div>
      </button>}

      {pub.phase === 'cut' && (
        <div className="rounded-2xl bg-white/10 p-3 flex flex-col gap-2">
          <div className="font-bold">{t('切牌：手指在牌上滑动选位置', 'Cut the deck: slide your finger down the cards')}</div>
          <CutDeck key={pub.handNo} onCut={(index) => send({ type: 'cut', index })} />
          {me.isHost && <button onClick={() => send({ type: 'hostDealNow' })} className="rounded-xl bg-white/15 py-2">{t('不切，直接发牌', 'Skip cut, deal now')}</button>}
        </div>
      )}

      {turn && L && (
        <div className="rounded-3xl bg-amber-400/20 border-4 border-amber-400 p-3 flex flex-col gap-2 pop">
          <div className="font-black text-amber-300">{t('轮到你啦！✨', 'Your turn! ✨')}</div>
          <div className="grid grid-cols-3 gap-2">
            <button onClick={() => send({ type: 'act', action: 'fold' })} className="btn bg-rose-600">{t('弃牌', 'Fold')}</button>
            {L.canCheck ? <button onClick={() => send({ type: 'act', action: 'check' })} className="btn bg-sky-600">{t('过牌', 'Check')}</button>
              : <button onClick={() => send({ type: 'act', action: 'call' })} className="btn bg-sky-600">{t('跟注', 'Call')} {L.toCall}</button>}
            {L.canAllIn && <button onClick={() => send({ type: 'act', action: 'allin' })} className="btn bg-purple-600">{t('全下', 'All-in')}</button>}
          </div>
          {L.canRaise && (
            <>
              <input type="range" min={L.minTo} max={L.maxTo} value={raise} onChange={(e) => setRaise(Number(e.target.value))} />
              <div className="flex gap-2">{raiseBtn('Min', L.minTo)}{raiseBtn('½ ' + t('池', 'Pot'), pub.currentBet + L.pot / 2)}{raiseBtn(t('满池', 'Pot'), pub.currentBet + L.pot)}</div>
              <button onClick={() => send({ type: 'act', action: 'raise', amount: raise })} className="btn bg-emerald-500">{t('加注到', 'Raise to')} {raise}</button>
            </>
          )}
        </div>
      )}
      {!turn && pub.toAct && (
        <div className="flex flex-col gap-2">
          <div className="text-center opacity-80">{t('等待', 'Waiting for')} {pub.players.find((p) => p.id === pub.toAct)?.name}…</div>
          <button disabled={cool > 0} onClick={throwEgg} className="btn bg-amber-400 text-xl">🥚 {t('丢鸡蛋！', 'Throw an egg!')}{cool > 0 && ` (${cool})`}</button>
        </div>
      )}
      {hit && <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-yellow-200/90 text-[#35165f] shake pointer-events-none"><div className="text-8xl">🍳</div><div className="cute text-3xl mt-2">{t('你被砸鸡蛋啦！快点出牌～', 'Egged! Hurry up!')}</div></div>}

      {pub.phase === 'showdown' && res && (
        <div className="rounded-2xl bg-white/10 p-3 text-center">
          <div className="text-2xl font-black">{iWon ? '🏆 ' + t('你赢啦！🎉', 'You won! 🎉') : t('本手结束', 'Hand over')}</div>
          {res.pots.filter((p) => !p.refund).map((p, i) => <div key={i} className="text-sm opacity-80">{p.winners.map((id) => pub.players.find((x) => x.id === id)?.name).join(' & ')} +{p.winners.length > 1 ? p.share : p.amount}{p.hand !== null ? ' · ' + handName(lang, p.hand) : ''}{p.edge ? ' · ' + edgeText(lang, p.edge) : ''}</div>)}
        </div>
      )}
      {me.canRebuy && (
        <div className="rounded-2xl bg-rose-500/20 border border-rose-400 p-3 flex flex-col gap-2">
          <div className="font-bold">💸 {t('你的筹码用完了 — 补充筹码', 'Out of chips – Rebuy')}</div>
          <input type="number" inputMode="numeric" value={rb} onChange={(e) => setRb(e.target.value)} className="rounded-xl bg-black/30 px-3 py-2 text-xl" />
          <button disabled={!(Number(rb) >= pub.bb)} onClick={() => send({ type: 'rebuy', amount: Number(rb) })} className="btn bg-rose-500">{t('补充筹码', 'Rebuy')}</button>
        </div>
      )}
      {me.isHost && (pub.phase === 'showdown' || pub.phase === 'waiting') && (
        <div className="mt-auto flex flex-col gap-2">
          <button disabled={!pub.canStart} onClick={() => send({ type: 'hostNext' })} className="btn bg-emerald-500">{t('下一手 / 发牌', 'Deal next hand')}</button>
          <button onClick={() => send({ type: 'hostLobby' })} className="rounded-xl bg-white/10 py-2 text-sm">{t('回到大厅（踢人 / 改盲注）', 'Back to lobby (kick / blinds)')}</button>
        </div>
      )}
    </div>
  )
}
